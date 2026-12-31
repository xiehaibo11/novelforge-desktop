//! 运行外部程序（大模型命令行、ffmpeg、say）：流式回传输出，超时与中止时杀掉整个进程组。

mod cancel;
mod runner;
#[cfg(test)]
mod tests;
mod utf8;

use std::path::{Path, PathBuf};

use tauri::ipc::Channel;

pub(crate) use cancel::Cancels;
pub use runner::{ProcessEvent, RunSpec};

use crate::error::{CmdError, CmdResult};

/// 界面层只能让我们运行这些程序
const ALLOWED_PROGRAMS: [&str; 8] = [
    "claude", "codex", "agy", "gemini", "ffmpeg", "ffprobe", "say", "which",
];

/// 程序所在目录也要认得：否则在任何可写的位置放一个叫 claude 的文件就能被运行。
/// 认得的目录 = 命令行工具的常见安装位置 + 本应用自己的 PATH。
fn trusted_dirs() -> Vec<PathBuf> {
    let mut dirs: Vec<PathBuf> = [
        "/opt/homebrew/bin",
        "/opt/homebrew/sbin",
        "/usr/local/bin",
        "/usr/bin",
        "/bin",
    ]
    .iter()
    .map(PathBuf::from)
    .collect();
    if let Some(home) = std::env::var_os("HOME").map(PathBuf::from) {
        for rel in [".local/bin", ".npm-global/bin", ".volta/bin", ".asdf/shims"] {
            dirs.push(home.join(rel));
        }
    }
    if let Some(path) = std::env::var_os("PATH") {
        dirs.extend(std::env::split_paths(&path));
    }
    dirs
}

pub(crate) fn check_program(program: &str) -> CmdResult<()> {
    let path = Path::new(program);
    let name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or_default();
    let in_trusted_dir = path
        .parent()
        .is_some_and(|dir| trusted_dirs().iter().any(|trusted| trusted == dir));
    if path.is_absolute() && ALLOWED_PROGRAMS.contains(&name) && in_trusted_dir {
        Ok(())
    } else {
        Err(CmdError::scope(format!("不允许运行该程序：{program}")))
    }
}

/// 输出和退出结果都走 `on_event`（保证先后顺序），命令本身只回报「启动不了」或「已中止」
#[tauri::command]
pub async fn process_run(
    id: String,
    spec: RunSpec,
    on_event: Channel<ProcessEvent>,
) -> CmdResult<()> {
    check_program(&spec.program)?;
    runner::global()
        .run(&id, spec, move |event| {
            // 窗口已关时送不出去，无人可报
            let _ = on_event.send(event);
        })
        .await
}

/// 只对保持标准输入打开的进程有效；进程已结束时什么也不做
#[tauri::command]
pub async fn process_write_stdin(id: String, text: String) -> CmdResult<()> {
    runner::global().write_stdin(&id, &text).await
}

#[tauri::command]
pub fn process_kill(id: String) {
    runner::global().cancel(&id);
}

/// 应用退出时杀掉还在跑的子进程。用 atexit 是因为 macOS 按 Cmd+Q 时由系统直接调 exit()
pub fn install_exit_guard() {
    extern "C" fn kill_all_at_exit() {
        runner::global().kill_all();
    }
    // SAFETY: 回调只发信号，不碰已析构的状态
    unsafe {
        libc::atexit(kill_all_at_exit);
    }
}
