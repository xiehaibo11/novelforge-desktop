//! 文件命令。每条命令先过范围检查（见 scope.rs），磁盘读写放到阻塞线程池，不占异步运行时的核心线程。

pub(crate) mod book_counts;
mod ops;
pub(crate) mod scope;

use std::path::Path;
use std::sync::Arc;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use tauri::State;
use tauri::http::HeaderMap;
use tauri::ipc::{InvokeBody, Request, Response};

use crate::error::{CmdError, CmdResult};
use ops::FileStat;
pub use scope::{Access, FsScope, resolve};

type Scope<'a> = State<'a, Arc<FsScope>>;

const PATH_HEADER: &str = "x-nf-path";
const ATOMIC_HEADER: &str = "x-nf-atomic";

async fn with_scope<T, F>(scope: Scope<'_>, job: F) -> CmdResult<T>
where
    T: Send + 'static,
    F: FnOnce(&FsScope) -> CmdResult<T> + Send + 'static,
{
    let scope = Arc::clone(scope.inner());
    tauri::async_runtime::spawn_blocking(move || job(&scope))
        .await
        .map_err(|err| CmdError::new("EIO", format!("文件任务中断：{err}")))?
}

/// 请求头只能放 ASCII，界面层把路径按 UTF-8 转成 base64 放进来
fn header_path(headers: &HeaderMap) -> CmdResult<String> {
    let bad = || CmdError::new("EIO", "写入请求缺少有效的路径");
    let raw = headers.get(PATH_HEADER).ok_or_else(bad)?;
    let bytes = STANDARD.decode(raw.as_bytes()).map_err(|_| bad())?;
    String::from_utf8(bytes).map_err(|_| bad())
}

fn body_bytes(body: &InvokeBody) -> CmdResult<Vec<u8>> {
    match body {
        InvokeBody::Raw(bytes) => Ok(bytes.clone()),
        // 自定义协议被拦时 Tauri 会退回 postMessage，字节到这里就成了数字数组
        InvokeBody::Json(value) => serde_json::from_value(value.clone())
            .map_err(|_| CmdError::new("EIO", "写入内容必须是字节")),
    }
}

/// 一次返回未打开作品的章数与字数。
#[tauri::command]
pub async fn fs_book_counts(
    scope: Scope<'_>,
    names: Vec<String>,
) -> CmdResult<Vec<Option<book_counts::Counts>>> {
    with_scope(scope, move |s| book_counts::read_all(s, &names)).await
}

/// 读整个文件，原样回字节（界面层自己解码）：4 MB 的书稿不用再包一层 JSON 字符串
#[tauri::command]
pub async fn fs_read(path: String, scope: Scope<'_>) -> CmdResult<Response> {
    with_scope(scope, move |scope| {
        let real = scope.check(&path, Access::Read)?;
        Ok(Response::new(std::fs::read(real)?))
    })
    .await
}

/// 请求体是要写入的字节，路径在请求头里；带 x-nf-atomic: 1 时走原子写入
#[tauri::command]
pub async fn fs_write(request: Request<'_>, scope: Scope<'_>) -> CmdResult<()> {
    let path = header_path(request.headers())?;
    let atomic = request
        .headers()
        .get(ATOMIC_HEADER)
        .is_some_and(|value| value == "1");
    let bytes = body_bytes(request.body())?;
    with_scope(scope, move |scope| {
        let real = scope.check(&path, Access::Write)?;
        if atomic {
            ops::write_atomic(&real, &bytes)?;
        } else {
            ops::write_plain(&real, &bytes)?;
        }
        Ok(())
    })
    .await
}

/// 只问在不在：不限范围，也不报错
#[tauri::command]
pub async fn fs_exists(path: String) -> bool {
    tauri::async_runtime::spawn_blocking(move || Path::new(&path).exists())
        .await
        .unwrap_or(false)
}

#[tauri::command]
pub async fn fs_stat(path: String, scope: Scope<'_>) -> CmdResult<FileStat> {
    with_scope(scope, move |scope| {
        Ok(ops::stat(&scope.check(&path, Access::Read)?)?)
    })
    .await
}

#[tauri::command]
pub async fn fs_read_dir(path: String, scope: Scope<'_>) -> CmdResult<Vec<String>> {
    with_scope(scope, move |scope| {
        Ok(ops::read_dir_names(&scope.check(&path, Access::Read)?)?)
    })
    .await
}

#[tauri::command]
pub async fn fs_mkdir(path: String, scope: Scope<'_>) -> CmdResult<()> {
    with_scope(scope, move |scope| {
        // 已经有的目录什么都不用做，也就不必限范围：导出前「确保上级目录存在」的写法照常能用
        if Path::new(&path).is_dir() {
            return Ok(());
        }
        Ok(std::fs::create_dir_all(scope.check(&path, Access::Write)?)?)
    })
    .await
}

#[tauri::command]
pub async fn fs_copy_file(from: String, to: String, scope: Scope<'_>) -> CmdResult<()> {
    with_scope(scope, move |scope| {
        let source = scope.check(&from, Access::Read)?;
        let target = scope.check(&to, Access::Write)?;
        std::fs::copy(source, target)?;
        Ok(())
    })
    .await
}

#[tauri::command]
pub async fn fs_rename(from: String, to: String, scope: Scope<'_>) -> CmdResult<()> {
    with_scope(scope, move |scope| {
        let source = scope.check(&from, Access::Write)?;
        let target = scope.check(&to, Access::Write)?;
        if scope.is_root(&source) {
            return Err(CmdError::scope(format!("不能给整个目录改名：{from}")));
        }
        Ok(std::fs::rename(source, target)?)
    })
    .await
}

#[tauri::command]
pub async fn fs_remove(path: String, recursive: bool, scope: Scope<'_>) -> CmdResult<()> {
    with_scope(scope, move |scope| {
        let real = scope.check(&path, Access::Write)?;
        if scope.is_root(&real) {
            return Err(CmdError::scope(format!("不能删除整个目录：{path}")));
        }
        Ok(ops::remove(&real, recursive)?)
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri::http::HeaderValue;

    #[test]
    fn header_path_round_trips_chinese() {
        let mut headers = HeaderMap::new();
        let encoded = STANDARD.encode("/Users/a/桌面/第一章.txt");
        headers.insert(PATH_HEADER, HeaderValue::from_str(&encoded).unwrap());
        assert_eq!(header_path(&headers).unwrap(), "/Users/a/桌面/第一章.txt");
        assert_eq!(header_path(&HeaderMap::new()).unwrap_err().code, "EIO");
    }

    #[test]
    fn body_accepts_raw_bytes_and_the_number_array_fallback() {
        assert_eq!(
            body_bytes(&InvokeBody::Raw(vec![1, 2, 255])).unwrap(),
            [1, 2, 255]
        );
        let fallback = InvokeBody::Json(serde_json::json!([1, 2, 255]));
        assert_eq!(body_bytes(&fallback).unwrap(), [1, 2, 255]);
        let wrong = InvokeBody::Json(serde_json::json!({ "path": "x" }));
        assert_eq!(body_bytes(&wrong).unwrap_err().code, "EIO");
    }
}
