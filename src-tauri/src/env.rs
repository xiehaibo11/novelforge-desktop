//! 宿主路径与环境变量快照；启动时把文件范围和密钥缓存放进应用状态。

use std::collections::BTreeMap;
use std::ffi::OsString;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use serde::Serialize;
use tauri::{AppHandle, Manager, Runtime, State};

use crate::error::{CmdError, CmdResult};
use crate::fs::FsScope;
use crate::secrets::KeyCache;
use crate::smoke;

/// 界面层只读得到这几个环境变量
const ALLOWED_VARS: [&str; 4] = [
    "PATH",
    "CODEX_HOME",
    "GOOGLE_CLOUD_PROJECT",
    "GOOGLE_CLOUD_PROJECT_ID",
];
const DATA_DIR_VAR: &str = "NOVELFORGE_DATA_DIR";
const DATA_DIR_NAME: &str = "novelforge-data";
/// 旧版 Electron 应用在 Application Support 下的目录名，作者正在连载的书稿就在里面
const ELECTRON_APP_DIR: &str = "novelforge-desktop";

#[derive(Debug, Clone)]
pub struct HostPaths {
    pub home_dir: PathBuf,
    pub temp_dir: PathBuf,
    pub data_dir: PathBuf,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvSnapshot {
    home_dir: String,
    temp_dir: String,
    data_dir: String,
    platform: &'static str,
    vars: BTreeMap<&'static str, String>,
}

/// 书稿目录：设了 NOVELFORGE_DATA_DIR 就用它（必须是绝对路径），否则用本应用自己的数据目录。
/// 设错了就报错，不悄悄换成别的目录：换了目录等于打开一个空书库。
pub fn resolve_data_dir(override_dir: Option<OsString>, app_data_dir: &Path) -> CmdResult<PathBuf> {
    match override_dir.filter(|value| !value.is_empty()) {
        None => Ok(app_data_dir.join(DATA_DIR_NAME)),
        Some(value) => {
            let dir = PathBuf::from(value);
            if dir.is_absolute() {
                Ok(dir)
            } else {
                Err(CmdError::scope(format!(
                    "{DATA_DIR_VAR} 必须是绝对路径：{}",
                    dir.display()
                )))
            }
        }
    }
}

/// 是否落在旧版 Electron 应用的目录里
pub fn is_electron_data(data_dir: &Path, home_dir: &Path) -> bool {
    data_dir.starts_with(
        home_dir
            .join("Library/Application Support")
            .join(ELECTRON_APP_DIR),
    )
}

fn platform_name() -> &'static str {
    match std::env::consts::OS {
        "macos" => "darwin",
        "windows" => "win32",
        _ => "linux",
    }
}

fn path_error(err: tauri::Error) -> CmdError {
    CmdError::new("EIO", format!("取不到系统目录：{err}"))
}

fn copy_clean_dir(from: &Path, to: &Path) -> io::Result<usize> {
    std::fs::create_dir_all(to)?;
    let mut copied = 0;
    for entry in std::fs::read_dir(from)? {
        let entry = entry?;
        let src = entry.path();
        let name = entry.file_name();
        let file_name = name.to_string_lossy();
        if file_name.ends_with(".tmp") || file_name == ".DS_Store" {
            continue;
        }
        let dst = to.join(&name);
        let kind = entry.file_type()?;
        if kind.is_dir() {
            copied += copy_clean_dir(&src, &dst)?;
        } else if kind.is_file() {
            std::fs::copy(&src, &dst)?;
            copied += 1;
        }
    }
    Ok(copied)
}

/// 正式版首次从旧版 Electron 升级时，若新书库尚未初始化而旧目录已有书稿，无损复制一份过来（原目录不动）
pub fn migrate_electron_data_if_needed(target_dir: &Path, electron_dir: &Path) -> io::Result<usize> {
    if target_dir.join("projects.json").exists() || target_dir.join("project.json").exists() {
        return Ok(0);
    }
    if !electron_dir.join("projects.json").is_file() && !electron_dir.join("project.json").is_file()
    {
        return Ok(0);
    }
    copy_clean_dir(electron_dir, target_dir)
}

/// 启动时调用一次：算出各目录，建立文件范围和密钥缓存
pub fn setup<R: Runtime>(app: &AppHandle<R>) -> CmdResult<()> {
    let home_dir = app.path().home_dir().map_err(path_error)?;
    let app_data_dir = app.path().app_data_dir().map_err(path_error)?;
    let override_dir = std::env::var_os(DATA_DIR_VAR);
    let has_override = override_dir.as_ref().is_some_and(|v| !v.is_empty());
    let data_dir = resolve_data_dir(override_dir, &app_data_dir)?;
    // 开发版绝不碰作者正在用的书稿，要试就先拷一份出来
    if cfg!(debug_assertions) && is_electron_data(&data_dir, &home_dir) {
        return Err(CmdError::scope(format!(
            "开发版不能直接使用旧版应用的书稿目录：{}",
            data_dir.display()
        )));
    }
    if !cfg!(debug_assertions) && !smoke::is_enabled() && !has_override {
        let legacy_dir = home_dir
            .join("Library/Application Support")
            .join(ELECTRON_APP_DIR)
            .join(DATA_DIR_NAME);
        if let Err(err) = migrate_electron_data_if_needed(&data_dir, &legacy_dir) {
            log::warn!("从旧版目录迁移书稿失败：{err}");
        }
    }
    let paths = HostPaths {
        home_dir,
        temp_dir: std::env::temp_dir(),
        data_dir,
    };
    let codex_home = std::env::var_os("CODEX_HOME")
        .filter(|value| !value.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| paths.home_dir.join(".codex"));
    app.manage(Arc::new(FsScope::new(&paths, &codex_home)?));
    app.manage(KeyCache::default());
    app.manage(paths);
    Ok(())
}

/// 去掉结尾的斜杠：macOS 的临时目录带斜杠，Node 的 os.tmpdir() 不带
fn display_path(path: &Path) -> String {
    let text = path.to_string_lossy();
    match text.strip_suffix('/') {
        Some(trimmed) if !trimmed.is_empty() => trimmed.to_string(),
        _ => text.into_owned(),
    }
}

#[tauri::command]
pub fn env_snapshot(paths: State<'_, HostPaths>) -> EnvSnapshot {
    EnvSnapshot {
        home_dir: display_path(&paths.home_dir),
        temp_dir: display_path(&paths.temp_dir),
        data_dir: display_path(&paths.data_dir),
        platform: platform_name(),
        vars: ALLOWED_VARS
            .iter()
            .filter_map(|name| std::env::var(name).ok().map(|value| (*name, value)))
            .collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn data_dir_defaults_to_own_app_folder() {
        let app_dir = Path::new("/Users/a/Library/Application Support/com.novelforge.tauri");
        let dir = resolve_data_dir(None, app_dir).unwrap();
        assert_eq!(dir, app_dir.join("novelforge-data"));
        assert!(!is_electron_data(&dir, Path::new("/Users/a")));
        // 空字符串等于没设
        assert_eq!(
            resolve_data_dir(Some(OsString::new()), app_dir).unwrap(),
            dir
        );
    }

    #[test]
    fn data_dir_override_must_be_absolute() {
        let app_dir = Path::new("/app");
        let dir = resolve_data_dir(Some("/tmp/nf-data".into()), app_dir).unwrap();
        assert_eq!(dir, Path::new("/tmp/nf-data"));
        let err = resolve_data_dir(Some("relative/dir".into()), app_dir).unwrap_err();
        assert_eq!(err.code, "ESCOPE");
    }

    #[test]
    fn electron_folder_is_recognised() {
        let home = Path::new("/Users/a");
        let live = home.join("Library/Application Support/novelforge-desktop/novelforge-data");
        assert!(is_electron_data(&live, home));
        assert!(!is_electron_data(
            &home.join("Library/Application Support/novelforge-desktop-copy"),
            home
        ));
    }

    #[test]
    fn trailing_slash_is_trimmed() {
        assert_eq!(
            display_path(Path::new("/var/folders/x/T/")),
            "/var/folders/x/T"
        );
        assert_eq!(display_path(Path::new("/")), "/");
    }

    #[test]
    fn migrates_legacy_electron_books_once_and_skips_tmp_files() {
        let root = tempfile::tempdir().unwrap();
        let legacy = root.path().join("legacy/novelforge-data");
        let target = root.path().join("tauri/novelforge-data");
        std::fs::create_dir_all(legacy.join("backups/2026-12-31")).unwrap();
        std::fs::write(legacy.join("projects.json"), "{\"projects\":[]}").unwrap();
        std::fs::write(legacy.join("project.json.123.tmp"), "").unwrap();
        std::fs::write(legacy.join("backups/2026-12-31/projects.json"), "{}").unwrap();

        let count = migrate_electron_data_if_needed(&target, &legacy).unwrap();
        assert_eq!(count, 2);
        assert!(target.join("projects.json").is_file());
        assert!(target.join("backups/2026-12-31/projects.json").is_file());
        assert!(!target.join("project.json.123.tmp").exists());

        // 已有书库时绝不二次覆盖
        std::fs::write(target.join("projects.json"), "{\"projects\":[\"new\"]}").unwrap();
        assert_eq!(migrate_electron_data_if_needed(&target, &legacy).unwrap(), 0);
        assert_eq!(
            std::fs::read_to_string(target.join("projects.json")).unwrap(),
            "{\"projects\":[\"new\"]}"
        );
    }
}
