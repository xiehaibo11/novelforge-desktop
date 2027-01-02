//! 冒烟检查：带 `NOVELFORGE_SMOKE_TEST=1` 启动时，界面把每条 Rust 通路走一遍再回报，
//! 这里打印 `[SMOKE_OK]` 或 `[SMOKE_FAIL]` 并以 0 或 1 退出。平时这两个命令什么都不做。

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

/// 正文在「夜」字中间切成两块发出：界面收到的必须还是完整的汉字
const STREAM_HEAD: &str = "data: 夜雨敲窗，她说“你来了”。";
const SPLIT_AT: usize = 7;
/// 第二块凑到约 18 KB：通道里的大消息走另一条内部通路，也要验到
const PADDING_CHARS: usize = 6000;

fn stream_text() -> String {
    format!("{STREAM_HEAD}{}\n\n", "字".repeat(PADDING_CHARS))
}
const DEADLINE: Duration = Duration::from_secs(90);

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SmokeInfo {
    desktop_only: bool,
    stream_url: String,
    stream_text: String,
}

pub struct SmokeState(Option<SmokeInfo>);

pub fn is_enabled() -> bool {
    std::env::var("NOVELFORGE_SMOKE_TEST").as_deref() == Ok("1")
}

pub fn setup(app: &AppHandle) -> std::io::Result<()> {
    if !is_enabled() {
        app.manage(SmokeState(None));
        return Ok(());
    }
    let listener = TcpListener::bind("127.0.0.1:0")?;
    let port = listener.local_addr()?.port();
    std::thread::spawn(move || serve(listener));
    std::thread::spawn(|| {
        std::thread::sleep(DEADLINE);
        println!("[SMOKE_FAIL] 超时：界面在 90 秒内没有回报");
        std::process::exit(1);
    });
    app.manage(SmokeState(Some(SmokeInfo {
        desktop_only: std::env::var("NOVELFORGE_DESKTOP_SMOKE").as_deref() == Ok("1"),
        stream_url: format!("http://127.0.0.1:{port}/stream"),
        stream_text: stream_text(),
    })));
    Ok(())
}

/// 发往「名单外」的请求数。同一个服务用 localhost 这个名字访问就算名单外：
/// 拦截生效时请求根本发不出来，这个数不会涨；拦不住时也只连到本机，不碰外网。
static OUTSIDE_HITS: AtomicUsize = AtomicUsize::new(0);

fn header<'a>(request: &'a str, wanted: &str) -> Option<&'a str> {
    request.lines().find_map(|line| {
        let (name, value) = line.split_once(':')?;
        name.eq_ignore_ascii_case(wanted).then(|| value.trim())
    })
}

/// 独立窗口检查用的地址，其余的不归这里管：
/// `/page` 一张会写 cookie 的网页（脚本写一条，响应头写一条脚本读不到的）；`/cookie` 把收到的 Cookie 请求头回出来；
/// `/away` 重定向到名单外；`/outside-hits` 回上面那个计数；地址里带 slow 的晚 0.4 秒再回。
fn page_reply(request: &str) -> Option<String> {
    let path = request.split_whitespace().nth(1)?;
    let host = header(request, "host").unwrap_or_default();
    if host.starts_with("localhost") {
        OUTSIDE_HITS.fetch_add(1, Ordering::Relaxed);
    }
    if path.contains("slow") {
        // 晚一点再回：留出空当，检查「跳转途中又被页面自己带去别处」
        std::thread::sleep(Duration::from_millis(400));
    }
    let (kind, extra, body) = if path.starts_with("/page") {
        let html = "<!doctype html><meta charset=\"utf-8\"><title>冒烟页</title><body>冒烟页<script>\
            document.cookie='nf_page='+(new URLSearchParams(location.search).get('v')||'0')+'; path=/'\
            </script></body>";
        let cookie = "Set-Cookie: nf_http=only; HttpOnly; Path=/\r\n";
        ("text/html; charset=utf-8", cookie, html.to_string())
    } else if path.starts_with("/cookie") {
        let sent = header(request, "cookie").unwrap_or_default();
        ("text/plain; charset=utf-8", "", sent.to_string())
    } else if path.starts_with("/outside-hits") {
        let hits = OUTSIDE_HITS.load(Ordering::Relaxed).to_string();
        ("text/plain; charset=utf-8", "", hits)
    } else if path.starts_with("/away") {
        let outside = host.replace("127.0.0.1", "localhost");
        return Some(format!(
            "HTTP/1.1 302 Found\r\nLocation: http://{outside}/page\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
        ));
    } else {
        return None;
    };
    Some(format!(
        "HTTP/1.1 200 OK\r\nContent-Type: {kind}\r\n{extra}Content-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    ))
}

fn serve(listener: TcpListener) {
    // 一条连接一个线程：浏览器内核会预先多开一条连接又迟迟不发请求，排队处理的话后面的请求全被它堵住
    for stream in listener.incoming().flatten() {
        std::thread::spawn(move || answer(stream));
    }
}

fn answer(mut stream: TcpStream) {
    let mut request = [0u8; 4096];
    // 读掉请求头再回，否则对端可能收到连接重置
    let read = stream.read(&mut request).unwrap_or(0);
    if let Some(reply) = page_reply(&String::from_utf8_lossy(&request[..read])) {
        let _ = stream.write_all(reply.as_bytes());
        return;
    }
    let text = stream_text();
    let bytes = text.as_bytes();
    let _ = stream.write_all(
        b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n",
    );
    for part in [&bytes[..SPLIT_AT], &bytes[SPLIT_AT..]] {
        let _ = write!(stream, "{:x}\r\n", part.len());
        let _ = stream.write_all(part);
        let _ = stream.write_all(b"\r\n");
        let _ = stream.flush();
        std::thread::sleep(Duration::from_millis(200));
    }
    let _ = stream.write_all(b"0\r\n\r\n");
}

#[tauri::command]
pub fn smoke_info(state: State<'_, SmokeState>) -> Option<SmokeInfo> {
    state.0.clone()
}

#[tauri::command]
pub fn smoke_report(app: AppHandle, state: State<'_, SmokeState>, ok: bool, detail: String) {
    if state.0.is_none() {
        return;
    }
    if ok {
        println!("[SMOKE_OK] {detail}");
    } else {
        println!("[SMOKE_FAIL] {detail}");
    }
    app.exit(if ok { 0 } else { 1 });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serves_the_page_and_echoes_cookies_but_leaves_the_stream_alone() {
        let page = page_reply("GET /page?v=7 HTTP/1.1\r\nHost: x\r\n\r\n").unwrap();
        assert!(page.contains("Set-Cookie: nf_http=only; HttpOnly"));
        assert!(page.ends_with("</script></body>"));
        let echo = page_reply("GET /cookie HTTP/1.1\r\ncookie: a=1; b=2\r\n\r\n").unwrap();
        assert!(echo.ends_with("Content-Length: 8\r\nConnection: close\r\n\r\na=1; b=2"));
        assert!(page_reply("GET /stream HTTP/1.1\r\n\r\n").is_none());
        assert!(page_reply("").is_none());
    }

    #[test]
    fn counts_only_requests_that_left_the_allowed_host() {
        let away = page_reply("GET /away HTTP/1.1\r\nHost: 127.0.0.1:81\r\n\r\n").unwrap();
        assert!(away.contains("302 Found\r\nLocation: http://localhost:81/page\r\n"));
        let hits =
            || page_reply("GET /outside-hits HTTP/1.1\r\nHost: 127.0.0.1:81\r\n\r\n").unwrap();
        let before = hits();
        assert!(before.ends_with("\r\n\r\n0"));
        page_reply("GET /page HTTP/1.1\r\nhost: localhost:81\r\n\r\n").unwrap();
        assert!(hits().ends_with("\r\n\r\n1"));
    }

    #[test]
    fn split_point_is_inside_a_character() {
        assert!(!stream_text().is_char_boundary(SPLIT_AT));
    }
}
