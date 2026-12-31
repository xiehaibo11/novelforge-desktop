use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use super::check_program;
use super::runner::{ProcessEvent, Processes, RunSpec};
use crate::error::CmdResult;

type Events = Arc<Mutex<Vec<ProcessEvent>>>;

fn spec(script: &str, timeout_ms: u64) -> RunSpec {
    RunSpec {
        program: "/bin/sh".into(),
        args: vec!["-c".into(), script.into()],
        timeout_ms,
        ..RunSpec::default()
    }
}

async fn run(registry: &Processes, id: &str, spec: RunSpec) -> (CmdResult<()>, Vec<ProcessEvent>) {
    let events = Events::default();
    let sink = events.clone();
    let result = registry
        .run(id, spec, move |event| sink.lock().unwrap().push(event))
        .await;
    let collected = events.lock().unwrap().clone();
    (result, collected)
}

fn stdout(events: &[ProcessEvent]) -> String {
    events
        .iter()
        .filter_map(|event| match event {
            ProcessEvent::Stdout { text } => Some(text.as_str()),
            _ => None,
        })
        .collect()
}

fn alive(pid: i32) -> bool {
    // SAFETY: 信号 0 只探测进程在不在
    unsafe { libc::kill(pid, 0) == 0 }
}

#[tokio::test]
async fn reports_output_and_nonzero_exit_as_a_normal_result() {
    let (result, events) = run(
        &Processes::default(),
        "a",
        spec("printf hi; printf oops >&2; exit 3", 5000),
    )
    .await;
    assert!(result.is_ok());
    assert_eq!(stdout(&events), "hi");
    assert!(events.contains(&ProcessEvent::Stderr {
        text: "oops".into()
    }));
    assert_eq!(
        events.last(),
        Some(&ProcessEvent::Exit {
            code: Some(3),
            timed_out: false
        })
    );
}

#[tokio::test]
async fn stdin_is_written_then_closed() {
    let mut cat = spec("cat", 5000);
    cat.stdin = Some("第一章\n".into());
    let (_, events) = run(&Processes::default(), "a", cat).await;
    assert_eq!(stdout(&events), "第一章\n");
    assert_eq!(
        events.last(),
        Some(&ProcessEvent::Exit {
            code: Some(0),
            timed_out: false
        })
    );
}

#[tokio::test]
async fn env_is_added_then_stripped() {
    let mut show = spec("printf '%s|%s' \"$NF_KEEP\" \"$NF_DROP\"", 5000);
    show.env = [
        ("NF_KEEP".to_string(), "留".to_string()),
        ("NF_DROP".to_string(), "x".to_string()),
    ]
    .into();
    show.strip_env = vec!["NF_DROP".into()];
    let (_, events) = run(&Processes::default(), "a", show).await;
    assert_eq!(stdout(&events), "留|");
}

#[tokio::test]
async fn child_ignoring_sigterm_is_killed_and_reported_timed_out() {
    let started = Instant::now();
    let (result, events) = run(
        &Processes::default(),
        "a",
        spec("trap '' TERM; echo $$; sleep 30", 200),
    )
    .await;
    assert!(result.is_ok());
    assert!(
        started.elapsed() < Duration::from_secs(3),
        "用了 {:?}",
        started.elapsed()
    );
    assert_eq!(
        events.last(),
        Some(&ProcessEvent::Exit {
            code: None,
            timed_out: true
        })
    );
    let pid: i32 = stdout(&events).trim().parse().unwrap();
    tokio::time::sleep(Duration::from_millis(200)).await;
    assert!(!alive(pid));
}

#[tokio::test]
async fn child_exiting_on_sigterm_keeps_its_own_exit_code() {
    let (_, events) = run(
        &Processes::default(),
        "a",
        spec("trap 'exit 7' TERM; sleep 30 & wait", 200),
    )
    .await;
    assert_eq!(
        events.last(),
        Some(&ProcessEvent::Exit {
            code: Some(7),
            timed_out: true
        })
    );
}

#[tokio::test]
async fn character_split_across_two_writes_arrives_whole() {
    // 「中」= E4 B8 AD，前两个字节和第三个字节分两次写出
    let (_, events) = run(
        &Processes::default(),
        "a",
        spec("printf '\\344\\270'; sleep 0.3; printf '\\255'", 5000),
    )
    .await;
    assert_eq!(stdout(&events), "中");
    assert!(!format!("{events:?}").contains('\u{FFFD}'));
}

#[tokio::test]
async fn cancel_rejects_at_once_and_leaves_no_process_behind() {
    let registry = Processes::default();
    let events = Events::default();
    let sink = events.clone();
    let runner = registry.clone();
    let task = tokio::spawn(async move {
        runner
            .run(
                "a",
                spec("trap '' TERM; echo $$; sleep 30", 60_000),
                move |event| sink.lock().unwrap().push(event),
            )
            .await
    });
    tokio::time::sleep(Duration::from_millis(300)).await;
    let started = Instant::now();
    registry.cancel("a");
    let result = task.await.unwrap();
    assert_eq!(result.unwrap_err().code, "ABORTED");
    assert!(started.elapsed() < Duration::from_millis(300));
    let pid: i32 = stdout(&events.lock().unwrap()).trim().parse().unwrap();
    // 它不理 SIGTERM，800 毫秒后被强杀
    tokio::time::sleep(Duration::from_millis(1200)).await;
    assert!(!alive(pid));
}

#[tokio::test]
async fn cancel_arriving_before_the_run_prevents_the_spawn() {
    let marker = tempfile::tempdir().unwrap().path().join("ran");
    let registry = Processes::default();
    registry.cancel("a");
    let (result, events) = run(
        &registry,
        "a",
        spec(&format!("touch '{}'", marker.display()), 5000),
    )
    .await;
    assert_eq!(result.unwrap_err().code, "ABORTED");
    assert!(events.is_empty());
    assert!(!marker.exists());
}

#[tokio::test]
async fn auto_reply_reaches_a_child_whose_stdin_stays_open() {
    let registry = Processes::default();
    let mut ask = spec(
        "printf 'continue? '; read answer; printf \"got:$answer\"",
        5000,
    );
    ask.keep_stdin_open = true;
    let events = Events::default();
    let sink = events.clone();
    let runner = registry.clone();
    let task = tokio::spawn(async move {
        runner
            .run("a", ask, move |event| sink.lock().unwrap().push(event))
            .await
    });
    tokio::time::sleep(Duration::from_millis(300)).await;
    registry.write_stdin("a", "y\n").await.unwrap();
    task.await.unwrap().unwrap();
    assert_eq!(stdout(&events.lock().unwrap()), "continue? got:y");
    // 进程结束后再写不算错
    registry.write_stdin("a", "y\n").await.unwrap();
}

#[tokio::test]
async fn missing_program_is_enoent() {
    let missing = RunSpec {
        program: "/nonexistent/claude".into(),
        timeout_ms: 1000,
        ..RunSpec::default()
    };
    let (result, _) = run(&Processes::default(), "a", missing).await;
    assert_eq!(result.unwrap_err().code, "ENOENT");
}

#[test]
fn only_allowlisted_absolute_programs_may_run() {
    assert!(check_program("/opt/homebrew/bin/claude").is_ok());
    assert!(check_program("/usr/bin/say").is_ok());
    assert_eq!(check_program("/bin/sh").unwrap_err().code, "ESCOPE");
    assert_eq!(check_program("claude").unwrap_err().code, "ESCOPE");
    assert_eq!(check_program("/tmp/claude/rm").unwrap_err().code, "ESCOPE");
    // 名字对、目录不认得的也不跑
    assert_eq!(check_program("/tmp/x/claude").unwrap_err().code, "ESCOPE");
}
