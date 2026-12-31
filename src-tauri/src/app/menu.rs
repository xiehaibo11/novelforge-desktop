//! 应用菜单：和旧版同样的五组菜单与快捷键，文字全部用中文。

use std::sync::atomic::Ordering;

use tauri::menu::{
    AboutMetadata, MenuBuilder, MenuEvent, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder,
};
use tauri::{AppHandle, Manager};

use super::{MAIN_WINDOW, ShellState, quit};

const QUIT: &str = "quit";
const ZOOM_RESET: &str = "zoom-reset";
const ZOOM_IN: &str = "zoom-in";
const ZOOM_OUT: &str = "zoom-out";
const ZOOM_STEP: u32 = 10;
const ZOOM_MIN: u32 = 50;
const ZOOM_MAX: u32 = 300;

/// 点了缩放菜单之后的百分比；不是缩放菜单返回 None
fn next_zoom(current: u32, id: &str) -> Option<u32> {
    match id {
        ZOOM_RESET => Some(100),
        ZOOM_IN => Some((current + ZOOM_STEP).min(ZOOM_MAX)),
        ZOOM_OUT => Some(current.saturating_sub(ZOOM_STEP).max(ZOOM_MIN)),
        _ => None,
    }
}

fn on_menu_event(app: &AppHandle, event: MenuEvent) {
    let id = event.id().as_ref();
    if id == QUIT {
        quit::request_quit(app);
        return;
    }
    let state = app.state::<ShellState>();
    let Some(percent) = next_zoom(state.zoom_percent.load(Ordering::SeqCst), id) else {
        return;
    };
    state.zoom_percent.store(percent, Ordering::SeqCst);
    // shortcut: 只缩放主窗口，也不记到下次启动；要记住就把百分比存进设置
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let _ = window.set_zoom(f64::from(percent) / 100.0);
    }
}

pub fn install(app: &AppHandle) -> tauri::Result<()> {
    let package = app.package_info();
    let name = package.name.as_str();
    let item = |id: &str, text: &str, keys: &str| {
        MenuItemBuilder::with_id(id, text)
            .accelerator(keys)
            .build(app)
    };
    let about = AboutMetadata {
        name: Some(name.to_string()),
        version: Some(package.version.to_string()),
        ..Default::default()
    };
    let app_menu = SubmenuBuilder::new(app, name)
        .about_with_text(format!("关于{name}"), Some(about))
        .separator()
        .services_with_text("服务")
        .separator()
        .hide_with_text(format!("隐藏{name}"))
        .hide_others_with_text("隐藏其他")
        .show_all_with_text("全部显示")
        .separator()
        // 不用系统自带的「退出」：它直接结束进程，来不及问有没有没保存的稿子
        .item(&item(QUIT, &format!("退出{name}"), "CmdOrCtrl+Q")?)
        .build()?;
    let file = SubmenuBuilder::new(app, "文件")
        .close_window_with_text("关闭窗口")
        .build()?;
    let edit = SubmenuBuilder::new(app, "编辑")
        .undo_with_text("撤销")
        .redo_with_text("重做")
        .separator()
        .cut_with_text("剪切")
        .copy_with_text("拷贝")
        .paste_with_text("粘贴")
        .item(&PredefinedMenuItem::paste_and_match_style(
            app,
            Some("粘贴并匹配样式"),
        )?)
        .item(&PredefinedMenuItem::delete(app, Some("删除"))?)
        .select_all_with_text("全选")
        .build()?;
    // 系统自带的缩放项要网页控件自己实现，WKWebView 没有实现：改用自定义项
    let view = SubmenuBuilder::new(app, "视图")
        .item(&item(ZOOM_RESET, "实际大小", "CmdOrCtrl+0")?)
        .item(&item(ZOOM_IN, "放大", "CmdOrCtrl+=")?)
        .item(&item(ZOOM_OUT, "缩小", "CmdOrCtrl+-")?)
        .separator()
        .fullscreen_with_text("切换全屏")
        .build()?;
    let window = SubmenuBuilder::new(app, "窗口")
        .minimize_with_text("最小化")
        .maximize_with_text("缩放")
        .separator()
        .bring_all_to_front_with_text("前置全部窗口")
        .build()?;
    let menu = MenuBuilder::new(app)
        .items(&[&app_menu, &file, &edit, &view, &window])
        .build()?;
    app.set_menu(menu)?;
    app.on_menu_event(on_menu_event);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn zoom_steps_and_stops_at_the_limits() {
        assert_eq!(next_zoom(100, ZOOM_IN), Some(110));
        assert_eq!(next_zoom(100, ZOOM_OUT), Some(90));
        assert_eq!(next_zoom(170, ZOOM_RESET), Some(100));
        assert_eq!(next_zoom(ZOOM_MAX, ZOOM_IN), Some(ZOOM_MAX));
        assert_eq!(next_zoom(ZOOM_MIN, ZOOM_OUT), Some(ZOOM_MIN));
        assert_eq!(next_zoom(100, QUIT), None);
    }
}
