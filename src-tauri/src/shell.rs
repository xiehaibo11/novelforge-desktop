//! 系统外壳：打开链接、打开文件夹、文件选择对话框。对话框里选中的路径同时登记进文件范围。

use std::path::{Path, PathBuf};
use std::sync::Arc;

use serde::Deserialize;
use tauri::{AppHandle, Manager, State, Url};
use tauri_plugin_dialog::{DialogExt, FileDialogBuilder, FilePath};
use tauri_plugin_opener::OpenerExt;
use tokio::sync::oneshot;

use crate::env::HostPaths;
use crate::error::{CmdError, CmdResult};
use crate::fs::{Access, FsScope, resolve};

type Scope<'a> = State<'a, Arc<FsScope>>;

#[derive(Debug, Deserialize)]
pub struct FileFilter {
    name: String,
    extensions: Vec<String>,
}

/// 只放行 https，网址里不能带账号密码。具体允许哪些域名由界面层的调用方把关。
pub fn checked_external_url(raw: &str) -> CmdResult<Url> {
    let url = Url::parse(raw).map_err(|_| CmdError::scope("链接格式无效"))?;
    let plain_https = url.scheme() == "https"
        && url.host_str().is_some()
        && url.username().is_empty()
        && url.password().is_none();
    if plain_https {
        Ok(url)
    } else {
        Err(CmdError::scope("只能打开不带账号信息的 https 链接"))
    }
}

/// 应用会打开的本机 ComfyUI 位置，与 videoDrama/studioOps.ts 的探测列表一致
fn comfy_locations(home: &Path) -> [PathBuf; 5] {
    [
        PathBuf::from("/Applications/ComfyUI.app"),
        home.join("Applications/ComfyUI.app"),
        home.join("ComfyUI"),
        home.join("Documents/ComfyUI"),
        home.join("Downloads/ComfyUI"),
    ]
}

/// 能交给系统打开的只有三类：书稿目录里的文件夹、作者在对话框里选过的路径、本机 ComfyUI
pub fn openable(real: &Path, scope: &FsScope, home: &Path) -> bool {
    // 书稿目录里只开文件夹：把里面的文件交给系统默认程序，等于执行它
    (real.starts_with(scope.data_dir()) && real.is_dir())
        || scope.is_granted(real)
        || comfy_locations(home)
            .iter()
            .any(|location| resolve(location).is_ok_and(|known| known == real))
}

#[tauri::command]
pub async fn shell_open_external(url: String, app: AppHandle) -> CmdResult<()> {
    let checked = checked_external_url(&url)?;
    app.opener()
        .open_url(checked.as_str(), None::<&str>)
        .map_err(|err| CmdError::new("EIO", format!("无法打开链接：{err}")))
}

#[tauri::command]
pub async fn shell_open_path(
    path: String,
    app: AppHandle,
    scope: Scope<'_>,
    paths: State<'_, HostPaths>,
) -> CmdResult<()> {
    let scope = Arc::clone(scope.inner());
    let home = paths.home_dir.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let real = resolve(Path::new(&path))?;
        if !openable(&real, &scope, &home) {
            return Err(CmdError::scope(format!("不允许打开这个位置：{path}")));
        }
        app.opener()
            .open_path(real.to_string_lossy(), None::<&str>)
            .map_err(|err| CmdError::new("EIO", format!("无法打开：{err}")))
    })
    .await
    .map_err(|err| CmdError::new("EIO", format!("打开任务中断：{err}")))?
}

fn file_dialog(
    app: &AppHandle,
    title: String,
    filters: &[FileFilter],
) -> FileDialogBuilder<tauri::Wry> {
    let mut dialog = app.dialog().file().set_title(title);
    if let Some(window) = app.get_webview_window("main") {
        dialog = dialog.set_parent(&window);
    }
    for filter in filters {
        let extensions: Vec<&str> = filter.extensions.iter().map(String::as_str).collect();
        dialog = dialog.add_filter(&filter.name, &extensions);
    }
    dialog
}

/// 弹出对话框，回一个等结果用的接收端。对话框对象在这里就用完，不跨 await
fn ask(
    show: impl FnOnce(Box<dyn FnOnce(Option<FilePath>) + Send>),
) -> oneshot::Receiver<Option<FilePath>> {
    let (done, wait) = oneshot::channel();
    show(Box::new(move |file| {
        let _ = done.send(file);
    }));
    wait
}

/// 等作者选完；取消时是 None
async fn chosen(wait: oneshot::Receiver<Option<FilePath>>) -> CmdResult<Option<PathBuf>> {
    let interrupted = |_| CmdError::new("EIO", "文件对话框被中断");
    match wait.await.map_err(interrupted)? {
        None => Ok(None),
        Some(file) => file
            .into_path()
            .map(Some)
            .map_err(|err| CmdError::new("EIO", format!("选中的路径无效：{err}"))),
    }
}

/// 没写扩展名时，调用方会自己补上过滤器里的扩展名再写，这些补全后的路径也要放行
fn save_targets(picked: &Path, filters: &[FileFilter]) -> Vec<PathBuf> {
    let mut targets = vec![picked.to_path_buf()];
    if picked.extension().is_none() {
        for extension in filters.iter().flat_map(|filter| &filter.extensions) {
            let mut name = picked.as_os_str().to_owned();
            name.push(format!(".{extension}"));
            targets.push(PathBuf::from(name));
        }
    }
    targets
}

#[tauri::command]
pub async fn shell_pick_file(
    title: String,
    filters: Vec<FileFilter>,
    app: AppHandle,
    scope: Scope<'_>,
) -> CmdResult<Option<String>> {
    let wait = ask(|done| file_dialog(&app, title, &filters).pick_file(done));
    let Some(picked) = chosen(wait).await? else {
        return Ok(None);
    };
    scope.grant(&picked, Access::Read)?;
    Ok(Some(picked.to_string_lossy().into_owned()))
}

#[tauri::command]
pub async fn shell_pick_save_path(
    title: String,
    default_name: String,
    filters: Vec<FileFilter>,
    app: AppHandle,
    scope: Scope<'_>,
) -> CmdResult<Option<String>> {
    // 默认文件名只取最后一段，不让它带着目录
    let file_name = Path::new(&default_name)
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    let wait = ask(|done| {
        file_dialog(&app, title, &filters)
            .set_file_name(file_name)
            .save_file(done)
    });
    let Some(picked) = chosen(wait).await? else {
        return Ok(None);
    };
    for target in save_targets(&picked, &filters) {
        scope.grant(&target, Access::Write)?;
    }
    Ok(Some(picked.to_string_lossy().into_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fs::scope::tests::sandbox;

    #[test]
    fn only_plain_https_links_open() {
        assert!(checked_external_url("https://fanqienovel.com/page/1?x=1").is_ok());
        for bad in [
            "http://fanqienovel.com",
            "file:///etc/passwd",
            "javascript:alert(1)",
            "https://user:pw@fanqienovel.com",
            "https://user@fanqienovel.com",
            "不是链接",
        ] {
            assert_eq!(
                checked_external_url(bad).unwrap_err().code,
                "ESCOPE",
                "{bad}"
            );
        }
    }

    #[test]
    fn open_path_is_limited_to_known_places() {
        let (root, scope) = sandbox();
        let home = resolve(&root.path().join("home")).unwrap();
        let studio = scope.data_dir().join("video-studio");
        std::fs::create_dir_all(&studio).unwrap();
        std::fs::write(studio.join("run.command"), "#!/bin/sh").unwrap();
        assert!(openable(scope.data_dir(), &scope, &home));
        assert!(openable(&studio, &scope, &home));
        // 书稿目录里的文件不交给系统打开
        assert!(!openable(&studio.join("run.command"), &scope, &home));
        assert!(!openable(&home, &scope, &home));

        let comfy = home.join("Documents/ComfyUI");
        std::fs::create_dir_all(&comfy).unwrap();
        assert!(openable(&comfy, &scope, &home));
        assert!(!openable(&home.join("Documents"), &scope, &home));

        let export = home.join("导出.md");
        assert!(!openable(&export, &scope, &home));
        scope.grant(&export, Access::Write).unwrap();
        assert!(openable(&export, &scope, &home));
    }

    #[test]
    fn save_dialog_covers_the_extension_the_caller_appends() {
        let filters = [FileFilter {
            name: "Markdown 文档".into(),
            extensions: vec!["md".into()],
        }];
        let bare = save_targets(Path::new("/Users/a/第一卷"), &filters);
        assert_eq!(
            bare,
            [
                PathBuf::from("/Users/a/第一卷"),
                PathBuf::from("/Users/a/第一卷.md")
            ]
        );
        let named = save_targets(Path::new("/Users/a/第一卷.txt"), &filters);
        assert_eq!(named, [PathBuf::from("/Users/a/第一卷.txt")]);
    }
}
