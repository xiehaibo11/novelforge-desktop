//! 系统外壳：主窗口什么时候亮出来、关窗只隐藏、点程序坞图标再显示、页面跳转白名单、
//! 页面进程崩溃后重载、本地视频素材的读取范围。菜单在 `menu`，退出前的确认在 `quit`。

mod menu;
mod quit;

use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use tauri::plugin::{Builder as PluginBuilder, TauriPlugin};
use tauri::{AppHandle, Manager, RunEvent, Url, Webview, WebviewWindow, WindowEvent, Wry};

use crate::env::HostPaths;
use crate::smoke;

const MAIN_WINDOW: &str = "main";
/// 本地素材协议（asset:）只放行书稿目录下的这个文件夹
const MEDIA_DIR: &str = "video-studio";
/// 页面一直没报首屏时最多等这么久就把窗口亮出来：崩掉的页面不能留下一个看不见的应用
const SHOW_FALLBACK: Duration = Duration::from_secs(5);
/// 页面进程在这段时间内连崩两次就不再重载，防止死循环
const CRASH_RELOAD_GAP: Duration = Duration::from_secs(10);

pub struct ShellState {
    shown: AtomicBool,
    asking_quit: AtomicBool,
    zoom_percent: AtomicU32,
    last_crash_reload: Mutex<Option<Instant>>,
}

/// 主窗口只许停在应用自己的页面上：正式包是 tauri://localhost，开发时是 Vite 的地址
fn is_app_url(url: &Url, dev_url: Option<&Url>) -> bool {
    if url.as_str() == "about:blank" {
        return true;
    }
    match dev_url {
        Some(dev) => url.origin() == dev.origin(),
        None => url.scheme() == "tauri" && url.host_str() == Some("localhost"),
    }
}

/// 只管主窗口；阅读器、作家后台等窗口各有各的白名单
fn navigation_guard(dev_url: Option<Url>) -> TauriPlugin<Wry> {
    PluginBuilder::new("shell-guard")
        .on_navigation(move |webview, url| {
            let allowed = webview.label() != MAIN_WINDOW || is_app_url(url, dev_url.as_ref());
            if !allowed {
                // 只记协议和主机，不记完整地址
                let host = url.host_str().unwrap_or_default();
                log::warn!("拦下主窗口的页面跳转：{}://{host}", url.scheme());
            }
            allowed
        })
        .build()
}

/// 显示并聚焦主窗口
fn reveal_main(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        return;
    };
    let _ = window.unminimize();
    if let Err(err) = window.show().and_then(|()| window.set_focus()) {
        log::warn!("主窗口显示失败：{err}");
    }
}

/// 第一次把主窗口亮出来。冒烟检查时永不显示：它不该弹到作者面前抢焦点
fn show_first(app: &AppHandle) {
    let state = app.state::<ShellState>();
    if !smoke::is_enabled() && !state.shown.swap(true, Ordering::SeqCst) {
        reveal_main(app);
    }
}

/// 关窗只隐藏不销毁：写作任务、存盘队列和章节锁都活在这个窗口的页面里
fn hide_main(window: &WebviewWindow) {
    if !window.is_fullscreen().unwrap_or(false) {
        let _ = window.hide();
        return;
    }
    // 全屏时直接隐藏会留下一整屏黑：先退出全屏，等动画结束再隐藏
    let window = window.clone();
    std::thread::spawn(move || {
        let _ = window.set_fullscreen(false);
        for _ in 0..30 {
            if !window.is_fullscreen().unwrap_or(false) {
                break;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        let _ = window.hide();
    });
}

/// 启动时调用一次，排在其他模块之后：要用到 env 放进状态里的书稿目录
pub fn setup(app: &AppHandle) -> tauri::Result<()> {
    app.manage(ShellState {
        shown: AtomicBool::new(false),
        asking_quit: AtomicBool::new(false),
        zoom_percent: AtomicU32::new(100),
        last_crash_reload: Mutex::new(None),
    });
    let media_root = app.state::<HostPaths>().data_dir.join(MEDIA_DIR);
    app.asset_protocol_scope()
        .allow_directory(media_root, true)?;
    let dev_url = app
        .config()
        .build
        .dev_url
        .clone()
        .filter(|_| tauri::is_dev());
    app.plugin(navigation_guard(dev_url))?;
    menu::install(app)?;
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let target = window.clone();
        window.on_window_event(move |event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                hide_main(&target);
            }
        });
    }
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(SHOW_FALLBACK);
        show_first(&app);
    });
    Ok(())
}

/// 页面画出第一屏（或启动失败、把原因写到窗口里）之后调用
#[tauri::command]
pub fn app_ready(app: AppHandle) {
    show_first(&app);
}

/// 点程序坞图标：主窗口被关（隐藏）了就再亮出来
pub fn on_run_event(app: &AppHandle, event: RunEvent) {
    if let RunEvent::Reopen { .. } = event {
        let hidden = app
            .get_webview_window(MAIN_WINDOW)
            .is_some_and(|window| !window.is_visible().unwrap_or(true));
        if hidden && !smoke::is_enabled() {
            app.state::<ShellState>()
                .shown
                .store(true, Ordering::SeqCst);
            reveal_main(app);
        }
    }
}

/// 页面进程崩溃（内存、显卡等）后自动重载，免得整窗空白
pub fn on_web_process_gone(webview: &Webview) {
    if webview.label() != MAIN_WINDOW || smoke::is_enabled() {
        return;
    }
    let state = webview.state::<ShellState>();
    let mut last = state
        .last_crash_reload
        .lock()
        .unwrap_or_else(PoisonError::into_inner);
    if last.is_some_and(|at| at.elapsed() < CRASH_RELOAD_GAP) {
        return;
    }
    *last = Some(Instant::now());
    log::error!("页面进程退出，正在重新加载");
    let _ = webview.reload();
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(text: &str) -> Url {
        Url::parse(text).unwrap()
    }

    #[test]
    fn packaged_app_stays_on_its_own_page() {
        assert!(is_app_url(&url("tauri://localhost/"), None));
        assert!(is_app_url(
            &url("tauri://localhost/index.html#/writer"),
            None
        ));
        assert!(is_app_url(&url("about:blank"), None));
        assert!(!is_app_url(&url("https://fanqienovel.com/"), None));
        assert!(!is_app_url(&url("tauri://evil.example/"), None));
        assert!(!is_app_url(&url("file:///etc/hosts"), None));
        assert!(!is_app_url(&url("http://localhost:5173/"), None));
        assert!(!is_app_url(&url("data:text/html,<p>x</p>"), None));
    }

    #[test]
    fn dev_build_stays_on_the_dev_server() {
        let dev = url("http://localhost:5173");
        assert!(is_app_url(&url("http://localhost:5173/?demo"), Some(&dev)));
        assert!(!is_app_url(&url("http://localhost:5174/"), Some(&dev)));
        assert!(!is_app_url(&url("https://localhost:5173/"), Some(&dev)));
        assert!(!is_app_url(&url("tauri://localhost/"), Some(&dev)));
    }
}
