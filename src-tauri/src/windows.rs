//! 独立窗口：番茄阅读器、作家后台和发布页各开一个窗口，登录态按会话分开存。
//! 这里只给通用能力；哪个平台放行哪些域名、怎样算已登录，由界面层的 TypeScript 决定。
//! 远程页面调不到任何命令：授权文件只列了 main 窗口，脚本结果也不走 IPC（见 `script.rs`）。

pub mod cookies;
mod policy;
mod script;

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::Deserialize;
use serde_json::Value;
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::webview::{NewWindowResponse, PageLoadEvent};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tokio::sync::watch;

use crate::error::{CmdError, CmdResult};
use crate::smoke;

struct Site {
    profile: String,
    /// 每次打开都可能换平台，所以放行名单是可变的；跳转时读的永远是最新的
    allowed: Mutex<Vec<String>>,
    /// 页面第一次真正开始加载之前，系统内核会把脚本悄悄排队、不给回执，所以要等它
    committed: watch::Sender<bool>,
}

#[derive(Default)]
pub struct Sites {
    open: Mutex<HashMap<String, Arc<Site>>>,
    /// 取 cookie 用的隐藏窗口同一时间只建一个
    pub(super) helper: tokio::sync::Mutex<()>,
}

impl Sites {
    fn get(&self, label: &str) -> Option<Arc<Site>> {
        self.open.lock().ok()?.get(label).cloned()
    }

    /// 这个会话下开着的窗口，任意一个
    pub(super) fn label_of_profile(&self, profile: &str) -> Option<String> {
        let open = self.open.lock().ok()?;
        let found = open.iter().find(|(_, site)| site.profile == profile);
        found.map(|(label, _)| label.clone())
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenSpec {
    label: String,
    profile: String,
    url: String,
    allowed_hosts: Vec<String>,
    title: String,
    width: f64,
    height: f64,
    user_agent: Option<String>,
    /// 页面想开新窗口时，允许的网址改在本窗口打开；否则一律不理
    #[serde(default)]
    follow_popups: bool,
}

pub(super) fn failed(err: tauri::Error) -> CmdError {
    CmdError::new("EIO", err.to_string())
}

fn checked_label(label: &str) -> CmdResult<&str> {
    if policy::label_ok(label) {
        Ok(label)
    } else {
        Err(CmdError::scope("窗口名不在允许范围内"))
    }
}

fn checked_url(raw: &str, allowed: &[String]) -> CmdResult<Url> {
    Url::parse(raw)
        .ok()
        .filter(|url| policy::url_allowed(url, allowed, smoke::is_enabled()))
        .ok_or_else(|| CmdError::scope("这个网址不在允许打开的官方域名里"))
}

pub(super) fn profile_id(profile: &str) -> CmdResult<[u8; 16]> {
    policy::profile_id(profile, smoke::is_enabled())
        .ok_or_else(|| CmdError::scope("未知的登录会话"))
}

pub fn setup(app: &AppHandle) {
    app.manage(Sites::default());
}

async fn wait_gone(app: &AppHandle, label: &str) {
    for _ in 0..40 {
        if app.get_webview_window(label).is_none() {
            return;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
}

fn build_site(app: &AppHandle, spec: &OpenSpec, url: Url) -> CmdResult<()> {
    let hidden = smoke::is_enabled();
    let site = Arc::new(Site {
        profile: spec.profile.clone(),
        allowed: Mutex::new(spec.allowed_hosts.clone()),
        committed: watch::Sender::new(false),
    });
    let (for_nav, for_popup, for_load) = (site.clone(), site.clone(), site.clone());
    let (popup_app, popup_label, follow) = (app.clone(), spec.label.clone(), spec.follow_popups);
    let allows = move |site: &Site, url: &Url| {
        let list = site.allowed.lock().map(|l| l.clone()).unwrap_or_default();
        policy::url_allowed(url, &list, hidden)
    };
    let allows_popup = allows;

    let mut builder = WebviewWindowBuilder::new(app, &spec.label, WebviewUrl::External(url))
        .title(&spec.title)
        .inner_size(spec.width, spec.height)
        .center()
        .visible(!hidden)
        .focused(!hidden)
        .profile_identifier(profile_id(&spec.profile)?)
        // 窗口被挡住时页面计时器也要照常走，否则发到一半会卡住
        .background_throttling(BackgroundThrottlingPolicy::Disabled)
        .on_navigation(move |url| {
            let ok = allows(&for_nav, url);
            if !ok {
                log::warn!(
                    "blocked site navigation: scheme={} host={}",
                    url.scheme(),
                    url.host_str().unwrap_or("-")
                );
            }
            ok
        })
        .on_new_window(move |url, _features| {
            if follow
                && url.scheme() != "about"
                && allows_popup(&for_popup, &url)
                && let Some(window) = popup_app.get_webview_window(&popup_label)
            {
                // 此刻还在系统内核的回调里，换到外面再跳转
                tauri::async_runtime::spawn(async move {
                    let _ = window.navigate(url);
                });
            } else if follow && url.scheme() != "about" {
                log::warn!(
                    "blocked site popup: scheme={} host={}",
                    url.scheme(),
                    url.host_str().unwrap_or("-")
                );
            }
            NewWindowResponse::Deny
        })
        .on_page_load(move |_window, payload| {
            if matches!(payload.event(), PageLoadEvent::Started) {
                for_load.committed.send_replace(true);
            }
        });
    if let Some(agent) = &spec.user_agent {
        builder = builder.user_agent(agent);
    }

    // 先登记再建窗口：页面一开始加载就要能查到
    let sites = app.state::<Sites>();
    if let Ok(mut open) = sites.open.lock() {
        open.insert(spec.label.clone(), site.clone());
    }
    let window = builder.build().map_err(|err| {
        if let Ok(mut open) = sites.open.lock()
            && open.get(&spec.label).is_some_and(|now| Arc::ptr_eq(now, &site))
        {
            open.remove(&spec.label);
        }
        failed(err)
    })?;
    let (app, label) = (app.clone(), spec.label.clone());
    window.on_window_event(move |event| {
        // 同名的新窗口可能已经登记了，只摘掉自己这一条
        if matches!(event, WindowEvent::Destroyed)
            && let Ok(mut open) = app.state::<Sites>().open.lock()
            && open.get(&label).is_some_and(|now| Arc::ptr_eq(now, &site))
        {
            open.remove(&label);
        }
    });
    Ok(())
}

/// 打开一个独立窗口；同名窗口已开着就换名单、跳到新网址并提到最前
#[tauri::command]
pub async fn window_open(app: AppHandle, spec: OpenSpec) -> CmdResult<()> {
    checked_label(&spec.label)?;
    profile_id(&spec.profile)?;
    let url = checked_url(&spec.url, &spec.allowed_hosts)?;
    let existing = app
        .get_webview_window(&spec.label)
        .zip(app.state::<Sites>().get(&spec.label))
        .filter(|(_, site)| site.profile == spec.profile);
    let Some((window, site)) = existing else {
        if let Some(stale) = app.get_webview_window(&spec.label) {
            let _ = stale.destroy();
            wait_gone(&app, &spec.label).await;
        }
        return build_site(&app, &spec, url);
    };
    if let Ok(mut allowed) = site.allowed.lock() {
        *allowed = spec.allowed_hosts.clone();
    }
    window.navigate(url).map_err(failed)?;
    let _ = window.set_title(&spec.title);
    if !smoke::is_enabled() {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
    Ok(())
}

/// 在已经开着的窗口里跳转，不抢焦点；窗口被作者关了就报 ECLOSED，不会重新开一个
#[tauri::command]
pub async fn window_navigate(app: AppHandle, label: String, url: String) -> CmdResult<()> {
    let window = app.get_webview_window(checked_label(&label)?);
    let site = app.state::<Sites>().get(&label);
    let (window, site) = window.zip(site).ok_or_else(script::closed)?;
    let allowed = site.allowed.lock().map(|l| l.clone()).unwrap_or_default();
    window
        .navigate(checked_url(&url, &allowed)?)
        .map_err(failed)
}

#[tauri::command]
pub async fn window_url(app: AppHandle, label: String) -> CmdResult<Option<String>> {
    let window = app.get_webview_window(checked_label(&label)?);
    Ok(window.and_then(|w| w.url().ok()).map(String::from))
}

#[tauri::command]
pub async fn window_reload(app: AppHandle, label: String) -> CmdResult<()> {
    match app.get_webview_window(checked_label(&label)?) {
        Some(window) => window.reload().map_err(failed),
        None => Err(script::closed()),
    }
}

/// 关掉窗口并等它真的消失，这样紧接着重开同名窗口不会撞上
#[tauri::command]
pub async fn window_close(app: AppHandle, label: String) -> CmdResult<()> {
    if let Some(window) = app.get_webview_window(checked_label(&label)?) {
        window.destroy().map_err(failed)?;
        wait_gone(&app, &label).await;
    }
    Ok(())
}

#[tauri::command]
pub async fn window_set_title(app: AppHandle, label: String, title: String) -> CmdResult<()> {
    match app.get_webview_window(checked_label(&label)?) {
        Some(window) => window.set_title(&title).map_err(failed),
        None => Ok(()),
    }
}

/// 在页面里跑一段脚本（一个表达式，可以是 async），拿回它的 JSON 结果。
/// 失败的 code：ECLOSED 窗口没了、ESCRIPT 脚本出错、ENAVIGATED 被跳转冲掉、ETIMEDOUT 超时。
#[tauri::command]
pub async fn window_run(
    app: AppHandle,
    label: String,
    script: String,
    timeout_ms: u64,
) -> CmdResult<Value> {
    let deadline = Instant::now() + Duration::from_millis(timeout_ms);
    let site = app.state::<Sites>().get(checked_label(&label)?);
    let mut committed = site.ok_or_else(script::closed)?.committed.subscribe();
    let wait = deadline.saturating_duration_since(Instant::now());
    let opened = tokio::time::timeout(wait, committed.wait_for(|ready| *ready)).await;
    match opened.map(|seen| seen.is_ok()) {
        Ok(true) => {}
        Ok(false) => return Err(script::closed()),
        Err(_) => return Err(CmdError::new("ETIMEDOUT", "页面一直没有打开")),
    }
    script::run(&app, &label, &script, deadline).await
}
