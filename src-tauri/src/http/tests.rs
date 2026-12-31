use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::mpsc;
use std::time::{Duration, Instant};

use base64::Engine;
use tokio::sync::Notify;

use super::{BodyEvent, HttpRequest, build, is_loopback, pump, send};

/// 起一个只接待一次请求的本机服务：把收到的请求原文交回来，然后由 `respond` 决定怎么回
fn serve(
    respond: impl FnOnce(&mut TcpStream) + Send + 'static,
) -> (String, mpsc::Receiver<String>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let url = format!("http://{}/path", listener.local_addr().unwrap());
    let (seen, received) = mpsc::channel();
    std::thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        let mut raw = Vec::new();
        let mut buffer = [0u8; 4096];
        // 读到请求头结束，并且请求体长度够了为止
        loop {
            let read = stream.read(&mut buffer).unwrap_or(0);
            raw.extend_from_slice(&buffer[..read]);
            let text = String::from_utf8_lossy(&raw).into_owned();
            let Some(head_end) = text.find("\r\n\r\n") else {
                continue;
            };
            let wanted = text[..head_end]
                .lines()
                .find_map(|line| {
                    line.to_ascii_lowercase()
                        .strip_prefix("content-length: ")
                        .map(|v| v.trim().parse::<usize>().unwrap())
                })
                .unwrap_or(0);
            if read == 0 || raw.len() >= head_end + 4 + wanted {
                let _ = seen.send(text);
                break;
            }
        }
        respond(&mut stream);
    });
    (url, received)
}

fn get(url: &str) -> HttpRequest {
    HttpRequest {
        url: url.into(),
        method: "GET".into(),
        ..HttpRequest::default()
    }
}

fn chunk(text: &str) -> Vec<u8> {
    format!("{:x}\r\n{text}\r\n", text.len()).into_bytes()
}

const CHUNKED_HEAD: &[u8] =
    b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nTransfer-Encoding: chunked\r\n\r\n";

#[tokio::test]
async fn chunked_body_arrives_piece_by_piece() {
    let (url, _) = serve(|stream| {
        stream.write_all(CHUNKED_HEAD).unwrap();
        stream.write_all(&chunk("data: 第一段\n\n")).unwrap();
        stream.flush().unwrap();
        std::thread::sleep(Duration::from_millis(400));
        stream.write_all(&chunk("data: 第二段\n\n")).unwrap();
        stream.write_all(b"0\r\n\r\n").unwrap();
    });
    let never = Notify::new();
    let (head, response) = send(get(&url), &never).await.unwrap();
    assert_eq!(head.status, 200);
    assert!(
        head.headers
            .contains(&("content-type".into(), "text/event-stream".into()))
    );

    let mut events = Vec::new();
    pump(response, &never, |event| {
        events.push((Instant::now(), event))
    })
    .await;
    let body: Vec<u8> = events
        .iter()
        .filter_map(|(_, event)| match event {
            BodyEvent::Chunk(bytes) => Some(bytes.clone()),
            _ => None,
        })
        .flatten()
        .collect();
    assert_eq!(
        String::from_utf8(body).unwrap(),
        "data: 第一段\n\ndata: 第二段\n\n"
    );
    assert_eq!(events.last().unwrap().1, BodyEvent::End);
    // 第一段没有等第二段：两段之间隔着服务端那 400 毫秒
    assert!(events[1].0.duration_since(events[0].0) > Duration::from_millis(250));
}

#[tokio::test]
async fn abort_mid_stream_stops_promptly_without_an_end() {
    let (url, _) = serve(|stream| {
        stream.write_all(CHUNKED_HEAD).unwrap();
        stream.write_all(&chunk("data: 开头\n\n")).unwrap();
        stream.flush().unwrap();
        std::thread::sleep(Duration::from_secs(30));
    });
    let cancelled = Notify::new();
    let (_, response) = send(get(&url), &cancelled).await.unwrap();
    let mut events = Vec::new();
    let mut aborted_at = None;
    pump(response, &cancelled, |event| {
        // 收到第一块就中止，像作者点了「停止」
        cancelled.notify_one();
        aborted_at = Some(Instant::now());
        events.push(event);
    })
    .await;
    assert!(aborted_at.unwrap().elapsed() < Duration::from_millis(300));
    assert_eq!(events, vec![BodyEvent::Chunk("data: 开头\n\n".into())]);
}

#[tokio::test]
async fn abort_before_the_head_arrives_is_reported_as_aborted() {
    let (url, _) = serve(|_stream| std::thread::sleep(Duration::from_secs(30)));
    let cancelled = Notify::new();
    let started = Instant::now();
    let (result, ()) = tokio::join!(send(get(&url), &cancelled), async {
        tokio::time::sleep(Duration::from_millis(150)).await;
        cancelled.notify_one();
    });
    assert_eq!(result.unwrap_err().code, "ABORTED");
    assert!(started.elapsed() < Duration::from_millis(600));
}

#[tokio::test]
async fn error_status_with_body_is_a_normal_response() {
    let (url, _) = serve(|stream| {
        stream
            .write_all(
                "HTTP/1.1 500 Internal Server Error\r\nContent-Length: 15\r\n\r\n额度已用完"
                    .as_bytes(),
            )
            .unwrap();
    });
    let never = Notify::new();
    let (head, response) = send(get(&url), &never).await.unwrap();
    assert_eq!(
        (head.status, head.status_text.as_str()),
        (500, "Internal Server Error")
    );
    let mut events = Vec::new();
    pump(response, &never, |event| events.push(event)).await;
    assert_eq!(
        events,
        vec![BodyEvent::Chunk("额度已用完".into()), BodyEvent::End]
    );
}

#[tokio::test]
async fn forbidden_browser_headers_and_bodies_reach_the_server() {
    let (url, received) = serve(|stream| {
        stream
            .write_all(b"HTTP/1.1 204 No Content\r\n\r\n")
            .unwrap()
    });
    let request = HttpRequest {
        url,
        method: "POST".into(),
        headers: vec![
            ("User-Agent".into(), "NovelForge-Test/1.0".into()),
            ("Cookie".into(), "sid=abc".into()),
            ("Referer".into(), "https://fanqienovel.com/".into()),
        ],
        body_text: Some("{\"书名\":\"武堂\"}".into()),
        ..HttpRequest::default()
    };
    let (head, _) = send(request, &Notify::new()).await.unwrap();
    assert_eq!(head.status, 204);
    let seen = received.recv_timeout(Duration::from_secs(2)).unwrap();
    assert!(seen.starts_with("POST /path HTTP/1.1\r\n"));
    let lower = seen.to_ascii_lowercase();
    assert!(lower.contains("user-agent: novelforge-test/1.0\r\n"));
    assert!(lower.contains("cookie: sid=abc\r\n"));
    assert!(lower.contains("referer: https://fanqienovel.com/\r\n"));
    assert!(seen.ends_with("{\"书名\":\"武堂\"}"));
}

#[tokio::test]
async fn binary_body_is_decoded_from_base64() {
    let (url, received) = serve(|stream| {
        stream
            .write_all(b"HTTP/1.1 204 No Content\r\n\r\n")
            .unwrap()
    });
    let request = HttpRequest {
        url,
        method: "PUT".into(),
        body_base64: Some(base64::engine::general_purpose::STANDARD.encode(b"--boundary\r\nPNG")),
        ..HttpRequest::default()
    };
    send(request, &Notify::new()).await.unwrap();
    assert!(
        received
            .recv_timeout(Duration::from_secs(2))
            .unwrap()
            .ends_with("--boundary\r\nPNG")
    );
}

#[tokio::test]
async fn refused_connection_names_the_cause() {
    let port = TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap()
        .port();
    let err = send(get(&format!("http://127.0.0.1:{port}/")), &Notify::new())
        .await
        .unwrap_err();
    assert_eq!(err.code, "ENETWORK");
    assert!(
        err.message.to_lowercase().contains("refused"),
        "{}",
        err.message
    );
}

#[test]
fn only_http_and_https_are_allowed() {
    assert_eq!(build(get("file:///etc/passwd")).unwrap_err().code, "ESCOPE");
    assert_eq!(build(get("不是网址")).unwrap_err().code, "EINVAL");
    assert!(build(get("https://example.com/")).is_ok());
}

#[test]
fn loopback_hosts_skip_the_proxy() {
    let loopback = |url: &str| is_loopback(&reqwest::Url::parse(url).unwrap());
    assert!(loopback("http://localhost:8188/"));
    assert!(loopback("http://127.0.0.1:8188/"));
    assert!(loopback("http://[::1]:8188/"));
    assert!(!loopback("https://api.example.com/"));
    assert!(!loopback("http://192.168.1.5:8188/"));
}
