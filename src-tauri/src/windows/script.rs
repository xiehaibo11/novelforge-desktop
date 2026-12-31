//! 在独立窗口的页面里跑一段脚本并拿回结果。
//! 远程页面没有任何 IPC，所以分两步：先让脚本把结果存在页面的一个变量里，再隔一会儿来取。
//! 页面中途跳走，变量跟着旧页面一起消失，取的时候发现没了，就按「被跳转冲掉」报错，不会一直等。

use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant};

use serde_json::Value;
use tauri::{AppHandle, Manager, WebviewWindow};
use tokio::sync::oneshot;

use crate::error::{CmdError, CmdResult};

const POLL_EVERY: Duration = Duration::from_millis(80);
/// 单次取结果最多等这么久：窗口被关掉时回调可能永远不来，得回头看一眼窗口还在不在
const EVAL_WAIT: Duration = Duration::from_secs(2);

static NEXT_KEY: AtomicU64 = AtomicU64::new(1);

pub fn closed() -> CmdError {
    CmdError::new("ECLOSED", "窗口已关闭")
}

fn timed_out() -> CmdError {
    CmdError::new("ETIMEDOUT", "页面太久没有反应")
}

/// 启动脚本。`script` 必须是一个表达式（可以是立即执行的 async 函数），同步抛错和 Promise 失败都记下来。
pub fn kick_script(key: &str, script: &str) -> String {
    let body = script
        .trim()
        .trim_end_matches(|c: char| c == ';' || c.is_whitespace());
    format!(
        "(function(){{var k={key:?};var fail=function(e){{window[k]={{ok:false,e:String((e&&e.message)||e)}}}};\
         window[k]={{p:1}};try{{Promise.resolve((\n{body}\n)).then(function(v){{window[k]={{ok:true,v:v}}}},fail)}}catch(e){{fail(e)}}\
         return \"started\"}})()"
    )
}

/// 取结果，只读不删：回的一律是字符串，系统内核转不了的值（如 NaN）不会经过它
pub fn poll_script(key: &str) -> String {
    format!(
        "(function(){{var s=window[{key:?}];if(!s)return \"null\";if(s.p)return \"{{\\\"p\\\":1}}\";\
         try{{return JSON.stringify(s)}}catch(e){{return JSON.stringify({{ok:false,e:\"脚本的返回值转不成 JSON\"}})}}}})()"
    )
}

#[derive(Debug, PartialEq)]
pub enum Poll {
    /// 变量不在了：页面已经换了
    Gone,
    Pending,
    Done(Value),
    Failed(String),
}

/// 回调给的是「JSON 编码过的字符串」，里面才是结果。读不懂（比如页面正在切换时的空串）回 None，下一轮再取。
pub fn parse_poll(raw: &str) -> Option<Poll> {
    let text: String = serde_json::from_str(raw).ok()?;
    match serde_json::from_str::<Value>(&text).ok()? {
        Value::Null => Some(Poll::Gone),
        Value::Object(mut map) => Some(if map.contains_key("p") {
            Poll::Pending
        } else if map.get("ok") == Some(&Value::Bool(true)) {
            Poll::Done(map.remove("v").unwrap_or(Value::Null))
        } else {
            let message = map.get("e").and_then(Value::as_str);
            Poll::Failed(message.unwrap_or("页面脚本出错").to_string())
        }),
        _ => None,
    }
}

async fn eval_once(window: &WebviewWindow, js: String, wait: Duration) -> CmdResult<String> {
    let (tx, rx) = oneshot::channel::<String>();
    let tx = Mutex::new(Some(tx));
    window
        .eval_with_callback(js, move |raw| {
            if let Some(tx) = tx.lock().ok().and_then(|mut slot| slot.take()) {
                let _ = tx.send(raw);
            }
        })
        .map_err(|_| closed())?;
    match tokio::time::timeout(wait, rx).await {
        Ok(Ok(raw)) => Ok(raw),
        Ok(Err(_)) => Err(closed()),
        Err(_) => Err(timed_out()),
    }
}

pub async fn run(
    app: &AppHandle,
    label: &str,
    script: &str,
    deadline: Instant,
) -> CmdResult<Value> {
    let find = || app.get_webview_window(label).ok_or_else(closed);
    let left = || deadline.saturating_duration_since(Instant::now());
    let key = format!("__nf_run_{}", NEXT_KEY.fetch_add(1, Ordering::Relaxed));

    match eval_once(&find()?, kick_script(&key, script), left().min(EVAL_WAIT)).await {
        Ok(raw) if raw.is_empty() => {
            return Err(CmdError::new(
                "ESCRIPT",
                "脚本没能在页面里运行：语法有误，或页面正在跳转",
            ));
        }
        Err(err) if err.code == "ECLOSED" => return Err(err),
        // 没等到回执不代表没开始跑，接着取结果
        _ => {}
    }
    loop {
        if left().is_zero() {
            return Err(timed_out());
        }
        let window = find()?;
        let outcome = match eval_once(&window, poll_script(&key), left().min(EVAL_WAIT)).await {
            Ok(raw) => parse_poll(&raw),
            Err(err) if err.code == "ECLOSED" => return Err(err),
            Err(_) => None,
        };
        match outcome {
            Some(Poll::Gone) => {
                return Err(CmdError::new("ENAVIGATED", "页面中途跳转，脚本被冲掉了"));
            }
            Some(Poll::Done(value)) => {
                let _ = window.eval(format!("delete window[{key:?}]"));
                return Ok(value);
            }
            Some(Poll::Failed(message)) => {
                let _ = window.eval(format!("delete window[{key:?}]"));
                return Err(CmdError::new("ESCRIPT", message));
            }
            Some(Poll::Pending) | None => tokio::time::sleep(POLL_EVERY).await,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn kick_wraps_the_script_as_one_expression() {
        let js = kick_script("__nf_run_7", "  (async () => 1)() ;\n");
        // 脚本单独占一行：末尾的 // 注释不会吃掉后面的括号；多余的分号要去掉，否则不是表达式
        assert!(js.contains("Promise.resolve((\n(async () => 1)()\n))"));
        assert!(js.starts_with("(function(){var k=\"__nf_run_7\";"));
        assert!(js.contains("window[k]={p:1};try{"));
        assert!(js.contains("window[k]={ok:true,v:v}"));
        assert!(js.contains("catch(e){fail(e)}"));
        assert!(js.ends_with("return \"started\"})()"));
    }

    #[test]
    fn poll_only_reads_and_always_returns_a_string() {
        let js = poll_script("__nf_run_7");
        assert!(js.contains("var s=window[\"__nf_run_7\"];if(!s)return \"null\";"));
        assert!(js.contains("if(s.p)return \"{\\\"p\\\":1}\";"));
        assert!(js.contains("return JSON.stringify(s)"));
        assert!(!js.contains("delete"));
    }

    /// 系统内核把页面返回的字符串再编码一层，这里照样包一层
    fn from_page(text: &str) -> String {
        serde_json::to_string(text).unwrap()
    }

    #[test]
    fn reads_each_poll_answer() {
        assert_eq!(parse_poll(&from_page("null")), Some(Poll::Gone));
        assert_eq!(parse_poll(&from_page("{\"p\":1}")), Some(Poll::Pending));
        assert_eq!(
            parse_poll(&from_page("{\"ok\":true,\"v\":{\"名\":\"第1章\"}}")),
            Some(Poll::Done(serde_json::json!({ "名": "第1章" })))
        );
        // 返回 undefined 的脚本：JSON 里没有 v
        assert_eq!(
            parse_poll(&from_page("{\"ok\":true}")),
            Some(Poll::Done(Value::Null))
        );
        assert_eq!(
            parse_poll(&from_page("{\"ok\":false,\"e\":\"没找到按钮\"}")),
            Some(Poll::Failed("没找到按钮".to_string()))
        );
    }

    #[test]
    fn unreadable_answers_mean_ask_again() {
        // 页面正在切换时回调给空串
        assert_eq!(parse_poll(""), None);
        assert_eq!(parse_poll("42"), None);
        assert_eq!(parse_poll(&from_page("不是 JSON")), None);
        assert_eq!(parse_poll(&from_page("[1]")), None);
    }
}
