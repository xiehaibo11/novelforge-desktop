//! 退出前先问页面有没有没保存的修改：有就弹确认框，作者选了「直接退出」才退。

use std::sync::atomic::Ordering;
use std::sync::mpsc;
use std::time::Duration;

use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::{
    DialogExt, MessageDialogButtons, MessageDialogKind, MessageDialogResult,
};

use super::{MAIN_WINDOW, ShellState, reveal_main};
use crate::smoke;

/// 写作页在有未保存修改或 AI 正在写时会拦下 beforeunload：这里派发一次同样的事件来问它
const ASK_PAGE: &str = "(() => { try { return window.dispatchEvent(new Event('beforeunload', { cancelable: true })) ? 'clean' : 'dirty'; } catch (_) { return 'clean'; } })()";
/// 页面卡死或已经崩掉时，不能让应用退不出去
const ASK_TIMEOUT: Duration = Duration::from_secs(2);
const STAY: &str = "返回";
const LEAVE: &str = "直接退出";

/// 页面的回答是 JSON，字符串两头带引号
fn is_dirty_reply(reply: &str) -> bool {
    reply.trim().trim_matches('"') == "dirty"
}

/// 菜单「退出」和 Cmd+Q 走这里。冒烟检查时立刻退出
pub fn request_quit(app: &AppHandle) {
    let Some(window) = app
        .get_webview_window(MAIN_WINDOW)
        .filter(|_| !smoke::is_enabled())
    else {
        app.exit(0);
        return;
    };
    // 确认框还开着时又按了一次退出：不重复问
    if app
        .state::<ShellState>()
        .asking_quit
        .swap(true, Ordering::SeqCst)
    {
        return;
    }
    let (reply_tx, reply_rx) = mpsc::channel();
    let asked = window.eval_with_callback(ASK_PAGE, move |reply| {
        let _ = reply_tx.send(reply);
    });
    if asked.is_err() {
        app.exit(0);
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        let dirty = reply_rx
            .recv_timeout(ASK_TIMEOUT)
            .is_ok_and(|reply| is_dirty_reply(&reply));
        if !dirty {
            app.exit(0);
            return;
        }
        reveal_main(&app);
        let asker = app.clone();
        app.dialog()
            .message("现在退出，没保存的修改和正在写的这一章会丢失。可以先返回，点「停止」或「保存本章」。")
            .title("有未保存的修改，或 AI 还在写作")
            .kind(MessageDialogKind::Warning)
            .buttons(MessageDialogButtons::OkCancelCustom(
                STAY.into(),
                LEAVE.into(),
            ))
            .parent(&window)
            .show_with_result(move |answer| {
                // 只有明确点了「直接退出」才退；别的结果一律当作留下
                if matches!(&answer, MessageDialogResult::Custom(label) if label == LEAVE) {
                    asker.exit(0);
                } else {
                    asker
                        .state::<ShellState>()
                        .asking_quit
                        .store(false, Ordering::SeqCst);
                }
            });
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_an_explicit_dirty_answer_asks_the_author() {
        assert!(is_dirty_reply("\"dirty\""));
        assert!(is_dirty_reply("dirty"));
        assert!(!is_dirty_reply("\"clean\""));
        // 页面没回话（空串、null）当作没有未保存内容，照常退出
        assert!(!is_dirty_reply(""));
        assert!(!is_dirty_reply("null"));
    }
}
