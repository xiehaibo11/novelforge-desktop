//! 启动子进程、回传输出、处理超时与中止。

use std::collections::HashMap;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::{Arc, LazyLock, Mutex};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWriteExt};
use tokio::process::{ChildStdin, Command};
use tokio::sync::Notify;

use super::cancel::Cancels;
use super::utf8::Utf8Carry;
use crate::error::{CmdError, CmdResult};

/// 超时后先 SIGTERM，过这么久还没结束就 SIGKILL，并且不再等管道关闭
const TIMEOUT_GRACE: Duration = Duration::from_secs(2);
/// 作者点了停止：先 SIGTERM，给这么久收尾
const ABORT_GRACE: Duration = Duration::from_millis(800);

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunSpec {
    pub program: String,
    #[serde(default)]
    pub args: Vec<String>,
    /// 叠加在本应用自身的环境变量之上
    #[serde(default)]
    pub env: HashMap<String, String>,
    /// 叠加之后再删掉
    #[serde(default)]
    pub strip_env: Vec<String>,
    pub cwd: Option<String>,
    /// 写入后关闭标准输入
    pub stdin: Option<String>,
    /// 没有 stdin 时也不关，留给 write_stdin 自动应答
    #[serde(default)]
    pub keep_stdin_open: bool,
    pub timeout_ms: u64,
}

/// 按发生顺序经同一条通道送给界面层；`Exit` 一定是最后一条
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ProcessEvent {
    Stdout {
        text: String,
    },
    Stderr {
        text: String,
    },
    /// 被信号杀掉时 code 为空
    Exit {
        code: Option<i32>,
        timed_out: bool,
    },
}

type Emit = Arc<dyn Fn(ProcessEvent) + Send + Sync>;
type SharedStdin = Arc<tokio::sync::Mutex<Option<ChildStdin>>>;

struct Live {
    pgid: i32,
    stdin: SharedStdin,
}

#[derive(Default)]
struct Inner {
    cancels: Cancels,
    live: Mutex<HashMap<String, Live>>,
}

#[derive(Clone, Default)]
pub struct Processes(Arc<Inner>);

pub fn global() -> &'static Processes {
    static GLOBAL: LazyLock<Processes> = LazyLock::new(Processes::default);
    &GLOBAL
}

enum Outcome {
    Finished(Option<i32>),
    TimedOut,
    Cancelled,
}

impl Processes {
    pub fn cancel(&self, id: &str) {
        self.0.cancels.cancel(id);
    }

    pub async fn write_stdin(&self, id: &str, text: &str) -> CmdResult<()> {
        let stdin = self
            .0
            .live
            .lock()
            .unwrap()
            .get(id)
            .map(|live| live.stdin.clone());
        if let Some(stdin) = stdin
            && let Some(pipe) = stdin.lock().await.as_mut()
        {
            pipe.write_all(text.as_bytes()).await?;
            pipe.flush().await?;
        }
        Ok(())
    }

    /// 应用退出时调用：不留孤儿进程
    pub fn kill_all(&self) {
        // 退出时别的线程可能正握着锁，拿不到就算了，不能卡住退出
        if let Ok(live) = self.0.live.try_lock() {
            for entry in live.values() {
                signal_group(entry.pgid, libc::SIGKILL);
            }
        }
    }

    /// 退出码非零照常返回 `Ok`，结果在 `Exit` 事件里；启动不了或被中止才是 `Err`
    pub async fn run(
        &self,
        id: &str,
        spec: RunSpec,
        emit: impl Fn(ProcessEvent) + Send + Sync + 'static,
    ) -> CmdResult<()> {
        let Some(cancelled) = self.0.cancels.register(id) else {
            return Err(CmdError::aborted());
        };
        let result = self
            .run_registered(id, spec, Arc::new(emit), &cancelled)
            .await;
        self.0.cancels.finish(id);
        result
    }

    async fn run_registered(
        &self,
        id: &str,
        spec: RunSpec,
        emit: Emit,
        cancelled: &Notify,
    ) -> CmdResult<()> {
        let mut command = Command::new(&spec.program);
        command
            .args(&spec.args)
            .envs(&spec.env)
            .current_dir(
                spec.cwd
                    .map(PathBuf::from)
                    .unwrap_or_else(std::env::temp_dir),
            )
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            // 自成一个进程组：命令行工具会再起帮手进程，要连它们一起杀，否则管道一直不关
            .process_group(0)
            .kill_on_drop(true);
        for key in &spec.strip_env {
            command.env_remove(key);
        }
        let mut child = command.spawn()?;
        let pgid = child.id().map_or(0, |pid| pid as i32);

        let pipe = child.stdin.take();
        let stdin = SharedStdin::default();
        match spec.stdin {
            // 另起任务写：对方不读时不能把读输出的这边一起堵住；对方提前退出造成的写入失败不用管
            Some(text) => {
                if let Some(mut pipe) = pipe {
                    tokio::spawn(async move {
                        let _ = pipe.write_all(text.as_bytes()).await;
                        let _ = pipe.shutdown().await;
                    });
                }
            }
            None if spec.keep_stdin_open => *stdin.lock().await = pipe,
            None => drop(pipe),
        }
        self.0
            .live
            .lock()
            .unwrap()
            .insert(id.to_string(), Live { pgid, stdin });
        let registry = self.clone();
        let key = id.to_string();
        let forget = move || {
            registry.0.live.lock().unwrap().remove(&key);
        };

        let (stdout, stderr) = (child.stdout.take(), child.stderr.take());
        let (out_emit, err_emit) = (emit.clone(), emit.clone());
        // 进程退出并且两条管道都读完才算结束，这样输出是完整的
        let mut finished = tokio::spawn(async move {
            let (status, (), ()) = tokio::join!(
                child.wait(),
                pump(stdout, out_emit, |text| ProcessEvent::Stdout { text }),
                pump(stderr, err_emit, |text| ProcessEvent::Stderr { text }),
            );
            status.ok().and_then(|status| status.code())
        });
        let stop_reading = finished.abort_handle();

        let outcome = tokio::select! {
            code = &mut finished => Outcome::Finished(code.ok().flatten()),
            _ = tokio::time::sleep(Duration::from_millis(spec.timeout_ms)) => Outcome::TimedOut,
            _ = cancelled.notified() => Outcome::Cancelled,
        };
        match outcome {
            Outcome::Finished(code) => {
                forget();
                emit(ProcessEvent::Exit {
                    code,
                    timed_out: false,
                });
                Ok(())
            }
            Outcome::TimedOut => {
                signal_group(pgid, libc::SIGTERM);
                let code = match tokio::time::timeout(TIMEOUT_GRACE, &mut finished).await {
                    Ok(code) => code.ok().flatten(),
                    Err(_) => {
                        signal_group(pgid, libc::SIGKILL);
                        stop_reading.abort();
                        None
                    }
                };
                forget();
                emit(ProcessEvent::Exit {
                    code,
                    timed_out: true,
                });
                Ok(())
            }
            Outcome::Cancelled => {
                signal_group(pgid, libc::SIGTERM);
                // 不等它收尾，立刻回报；到点还没结束再强杀
                tokio::spawn(async move {
                    if tokio::time::timeout(ABORT_GRACE, finished).await.is_err() {
                        signal_group(pgid, libc::SIGKILL);
                        stop_reading.abort();
                    }
                    forget();
                });
                Err(CmdError::aborted())
            }
        }
    }
}

async fn pump<R: AsyncRead + Unpin>(
    reader: Option<R>,
    emit: Emit,
    wrap: fn(String) -> ProcessEvent,
) {
    let Some(mut reader) = reader else { return };
    let mut carry = Utf8Carry::default();
    let mut buffer = [0u8; 8192];
    while let Ok(read) = reader.read(&mut buffer).await {
        if read == 0 {
            break;
        }
        let text = carry.push(&buffer[..read]);
        if !text.is_empty() {
            emit(wrap(text));
        }
    }
    let rest = carry.finish();
    if !rest.is_empty() {
        emit(wrap(rest));
    }
}

fn signal_group(pgid: i32, signal: i32) {
    // 0 会打到本应用自己这一组，1 是 launchd：都绝不能发
    if pgid > 1 {
        // SAFETY: killpg 只是发信号；进程组已经不在时返回 ESRCH，忽略即可
        unsafe {
            libc::killpg(pgid, signal);
        }
    }
}
