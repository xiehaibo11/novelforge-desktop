//! 会话里的 cookie：判断登录、带登录态抓目录、退出登录都靠它。cookie 的值绝不进日志。

use serde::Serialize;
use tauri::webview::Cookie;
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use super::{Sites, failed, policy, profile_id};
use crate::error::{CmdError, CmdResult};

#[derive(Serialize)]
pub struct CookieInfo {
    name: String,
    value: String,
    domain: String,
}

/// 同一会话里随便一个窗口都能读写它的 cookie；一个都没开时，用一个看不见的空白窗口顶上。
/// shortcut: 这个空白窗口建了就留着（每个会话一个），省得登录轮询时反复建；嫌占内存再改成用完即关
async fn profile_window(app: &AppHandle, profile: &str) -> CmdResult<WebviewWindow> {
    let id = profile_id(profile)?;
    let sites = app.state::<Sites>();
    let _one_at_a_time = sites.helper.lock().await;
    let label = format!("session-{profile}");
    for candidate in sites.label_of_profile(profile).iter().chain([&label]) {
        if let Some(window) = app.get_webview_window(candidate) {
            return Ok(window);
        }
    }
    let blank = Url::parse("about:blank").map_err(|err| CmdError::new("EIO", err.to_string()))?;
    WebviewWindowBuilder::new(app, &label, WebviewUrl::External(blank))
        .visible(false)
        .focused(false)
        .profile_identifier(id)
        .on_navigation(|url| url.scheme() == "about")
        .build()
        .map_err(failed)
}

/// 系统的 cookie 库刚启动时偶尔迟迟不回话，而底层只等一秒就报超时：多问两次
fn read_cookies(window: &WebviewWindow) -> CmdResult<Vec<Cookie<'static>>> {
    let mut last = window.cookies();
    for _ in 0..2 {
        if last.is_ok() {
            break;
        }
        last = window.cookies();
    }
    last.map_err(failed)
}

/// 删掉域名被选中的 cookie，回没删掉的条数（应当是 0）。
/// cookie 库读域名时会去掉开头的点，分不出原来有没有，所以两种写法各删一次：写两个点，去掉一个正好剩一个。
fn delete_cookies(window: &WebviewWindow, wanted: impl Fn(&str) -> bool) -> CmdResult<usize> {
    for cookie in read_cookies(window)? {
        let host = cookie.domain().unwrap_or_default().to_string();
        if !wanted(&host) {
            continue;
        }
        for domain in [host.clone(), format!("..{host}")] {
            let mut variant = cookie.clone();
            variant.set_domain(domain);
            window.delete_cookie(variant).map_err(failed)?;
        }
    }
    let left = read_cookies(window)?;
    let is_wanted = |cookie: &&Cookie<'static>| wanted(cookie.domain().unwrap_or_default());
    Ok(left.iter().filter(is_wanted).count())
}

/// 会话里的 cookie：给了网址就只回该随它发出的那些，不给就全回
#[tauri::command]
pub async fn window_cookies(
    app: AppHandle,
    profile: String,
    url: Option<String>,
) -> CmdResult<Vec<CookieInfo>> {
    let url = match url {
        Some(raw) => Some(Url::parse(&raw).map_err(|_| CmdError::new("EINVAL", "网址格式不对"))?),
        None => None,
    };
    let cookies = read_cookies(&profile_window(&app, &profile).await?)?;
    let wanted = cookies.into_iter().filter(|cookie| {
        url.as_ref().is_none_or(|url| {
            policy::cookie_applies(
                cookie.domain().unwrap_or_default(),
                cookie.path().unwrap_or_default(),
                cookie.secure().unwrap_or(false),
                url,
            )
        })
    });
    Ok(wanted
        .map(|cookie| CookieInfo {
            name: cookie.name().to_string(),
            value: cookie.value().to_string(),
            domain: cookie.domain().unwrap_or_default().to_string(),
        })
        .collect())
}

/// 只删这些域名（含子域名）下的 cookie，回没删掉的条数：退出一个平台不能连累同会话的其他平台
#[tauri::command]
pub async fn window_delete_cookies(
    app: AppHandle,
    profile: String,
    domains: Vec<String>,
) -> CmdResult<usize> {
    let window = profile_window(&app, &profile).await?;
    delete_cookies(&window, |host| {
        domains.iter().any(|d| policy::domain_matches(host, d))
    })
}

/// 清空整个会话的 cookie、本地存储和缓存，回没删掉的 cookie 条数
#[tauri::command]
pub async fn window_clear_profile(app: AppHandle, profile: String) -> CmdResult<usize> {
    let window = profile_window(&app, &profile).await?;
    // 系统的整体清除是异步的，先把 cookie 逐条删掉：回去时登录态已经确实没了
    let left = delete_cookies(&window, |_| true)?;
    window.clear_all_browsing_data().map_err(failed)?;
    Ok(left)
}
