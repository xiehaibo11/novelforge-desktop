//! 替界面层发 HTTP 请求：走系统代理（回环地址除外），响应体分块流式回传。

#[cfg(test)]
mod tests;

use std::net::IpAddr;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use base64::Engine;
use reqwest::header::{HeaderName, HeaderValue};
use serde::{Deserialize, Serialize};
use tauri::ipc::{Channel, InvokeResponseBody};
use tokio::sync::Notify;

use crate::error::{CmdError, CmdResult};
use crate::process::Cancels;

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpRequest {
    pub url: String,
    pub method: String,
    /// 原样发出，包括浏览器不让脚本设置的 User-Agent、Cookie、Referer
    #[serde(default)]
    pub headers: Vec<(String, String)>,
    pub body_text: Option<String>,
    /// 表单、图片等二进制请求体
    pub body_base64: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpHead {
    pub status: u16,
    pub status_text: String,
    pub headers: Vec<(String, String)>,
}

#[derive(Debug, PartialEq)]
pub enum BodyEvent {
    Chunk(Vec<u8>),
    End,
    Error(String),
}

/// 系统代理只在创建客户端时读一次：正常写作期间保留两分钟以复用连接池，一旦连不上立即清空以便中途切代理后秒级生效
const PROXY_REFRESH: Duration = Duration::from_secs(120);

static PROXIED_CLIENT: Mutex<Option<(Instant, reqwest::Client)>> = Mutex::new(None);

/// 不设总超时：调用方用中止信号自己计时（大模型一次回复可能要几分钟）
fn proxied_client() -> reqwest::Client {
    let mut cached = PROXIED_CLIENT.lock().unwrap();
    match cached.as_ref() {
        Some((built, client)) if built.elapsed() < PROXY_REFRESH => client.clone(),
        _ => cached
            .insert((Instant::now(), reqwest::Client::new()))
            .1
            .clone(),
    }
}

fn invalidate_proxied_client() {
    if let Ok(mut cached) = PROXIED_CLIENT.lock() {
        *cached = None;
    }
}

static DIRECT: LazyLock<reqwest::Client> = LazyLock::new(|| {
    reqwest::Client::builder()
        .no_proxy()
        .build()
        .expect("创建直连客户端失败")
});

static CANCELS: LazyLock<Cancels> = LazyLock::new(Cancels::default);

/// 本机服务（ComfyUI）不能绕去系统代理
fn is_loopback(url: &reqwest::Url) -> bool {
    let host = url.host_str().unwrap_or_default().trim_matches(['[', ']']);
    host.eq_ignore_ascii_case("localhost")
        || host.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback())
}

fn invalid(what: &str, detail: impl std::fmt::Display) -> CmdError {
    CmdError::new("EINVAL", format!("{what}无效：{detail}"))
}

fn build(request: HttpRequest) -> CmdResult<(reqwest::Client, reqwest::Request)> {
    let url = reqwest::Url::parse(&request.url).map_err(|err| invalid("网址", err))?;
    if !matches!(url.scheme(), "http" | "https") {
        return Err(CmdError::scope(format!(
            "只能请求 http/https 地址：{}",
            url.scheme()
        )));
    }
    let method = reqwest::Method::from_bytes(request.method.as_bytes())
        .map_err(|err| invalid("请求方法", err))?;
    let client = if is_loopback(&url) {
        DIRECT.clone()
    } else {
        proxied_client()
    };
    let mut builder = client.request(method, url);
    for (name, value) in &request.headers {
        let name = HeaderName::from_bytes(name.as_bytes()).map_err(|err| invalid("请求头", err))?;
        let value =
            HeaderValue::from_bytes(value.as_bytes()).map_err(|err| invalid("请求头", err))?;
        builder = builder.header(name, value);
    }
    if let Some(text) = request.body_text {
        builder = builder.body(text);
    } else if let Some(encoded) = request.body_base64 {
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(encoded)
            .map_err(|err| invalid("请求体", err))?;
        builder = builder.body(bytes);
    }
    Ok((client, builder.build().map_err(|err| invalid("请求", err))?))
}

/// reqwest 的报错只说「error sending request」，真正的原因（连接被拒、证书、代理）在 source 链里
fn network_error(err: reqwest::Error) -> CmdError {
    let mut message = err.to_string();
    let mut source = std::error::Error::source(&err);
    while let Some(cause) = source {
        message.push_str(&format!("：{cause}"));
        source = cause.source();
    }
    CmdError::new("ENETWORK", format!("网络请求失败：{message}"))
}

/// 发出请求，等到响应头。期间被中止就返回 ABORTED，请求随之取消
pub async fn send(
    request: HttpRequest,
    cancelled: &Notify,
) -> CmdResult<(HttpHead, reqwest::Response)> {
    let (client, request) = build(request)?;
    let response = tokio::select! {
        result = client.execute(request) => match result {
            Ok(resp) => resp,
            Err(err) => {
                invalidate_proxied_client();
                return Err(network_error(err));
            }
        },
        _ = cancelled.notified() => return Err(CmdError::aborted()),
    };
    let head = HttpHead {
        status: response.status().as_u16(),
        status_text: response
            .status()
            .canonical_reason()
            .unwrap_or_default()
            .to_string(),
        // 响应头按 Latin-1 逐字节转成字符：界面层的 Headers 只收这种
        headers: response
            .headers()
            .iter()
            .map(|(name, value)| {
                (
                    name.to_string(),
                    value.as_bytes().iter().map(|&byte| byte as char).collect(),
                )
            })
            .collect(),
    };
    Ok((head, response))
}

/// 把响应体一块块交出去。被中止时直接停：界面层已经自己把流结束了
pub async fn pump(
    mut response: reqwest::Response,
    cancelled: &Notify,
    mut emit: impl FnMut(BodyEvent),
) {
    loop {
        tokio::select! {
            chunk = response.chunk() => match chunk {
                Ok(Some(bytes)) if bytes.is_empty() => {}
                Ok(Some(bytes)) => emit(BodyEvent::Chunk(bytes.to_vec())),
                Ok(None) => return emit(BodyEvent::End),
                Err(err) => return emit(BodyEvent::Error(network_error(err).message)),
            },
            _ = cancelled.notified() => return,
        }
    }
}

fn to_ipc(event: BodyEvent) -> InvokeResponseBody {
    match event {
        // Raw 在界面层收到的是 ArrayBuffer，不经 JSON
        BodyEvent::Chunk(bytes) => InvokeResponseBody::Raw(bytes),
        BodyEvent::End => InvokeResponseBody::Json(r#"{"type":"end"}"#.into()),
        BodyEvent::Error(message) => InvokeResponseBody::Json(
            serde_json::json!({ "type": "error", "message": message }).to_string(),
        ),
    }
}

/// 响应头一到就返回；响应体随后经 `on_body` 送达，以 end 或 error 收尾
#[tauri::command]
pub async fn http_fetch(
    id: String,
    request: HttpRequest,
    on_body: Channel<InvokeResponseBody>,
) -> CmdResult<HttpHead> {
    let Some(cancelled) = CANCELS.register(&id) else {
        return Err(CmdError::aborted());
    };
    match send(request, &cancelled).await {
        Ok((head, response)) => {
            tokio::spawn(async move {
                pump(response, &cancelled, |event| {
                    // 窗口已关时送不出去，无人可报
                    let _ = on_body.send(to_ipc(event));
                })
                .await;
                CANCELS.finish(&id);
            });
            Ok(head)
        }
        Err(err) => {
            CANCELS.finish(&id);
            Err(err)
        }
    }
}

#[tauri::command]
pub fn http_abort(id: String) {
    CANCELS.cancel(&id);
}
