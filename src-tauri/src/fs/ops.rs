//! 真正碰磁盘的几个操作。传进来的都是已经过范围检查的真实路径。

use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileStat {
    size: u64,
    mtime_ms: f64,
    is_file: bool,
    is_directory: bool,
}

static TMP_SEQ: AtomicU64 = AtomicU64::new(0);

fn tmp_path(target: &Path) -> PathBuf {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_nanos());
    let seq = TMP_SEQ.fetch_add(1, Ordering::Relaxed);
    let mut name = target.as_os_str().to_owned();
    name.push(format!(".{}.{nanos}.{seq}.tmp", std::process::id()));
    PathBuf::from(name)
}

fn ensure_parent(target: &Path) -> io::Result<()> {
    match target.parent() {
        Some(parent) => fs::create_dir_all(parent),
        None => Ok(()),
    }
}

/// 先写临时文件并落盘，再改名：断电或被杀时不会留下「名字已换、内容为空」的存档
pub fn write_atomic(target: &Path, bytes: &[u8]) -> io::Result<()> {
    ensure_parent(target)?;
    let tmp = tmp_path(target);
    let written = (|| {
        let mut file = File::create(&tmp)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&tmp, target)
    })();
    if written.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    written
}

pub fn write_plain(target: &Path, bytes: &[u8]) -> io::Result<()> {
    ensure_parent(target)?;
    fs::write(target, bytes)
}

pub fn stat(path: &Path) -> io::Result<FileStat> {
    let meta = fs::metadata(path)?;
    let mtime_ms = meta
        .modified()?
        .duration_since(UNIX_EPOCH)
        .map_or(0.0, |elapsed| elapsed.as_secs_f64() * 1000.0);
    Ok(FileStat {
        size: meta.len(),
        mtime_ms,
        is_file: meta.is_file(),
        is_directory: meta.is_dir(),
    })
}

pub fn read_dir_names(path: &Path) -> io::Result<Vec<String>> {
    fs::read_dir(path)?
        .map(|entry| entry.map(|item| item.file_name().to_string_lossy().into_owned()))
        .collect()
}

/// 目标不存在不算错；目录必须带 recursive
pub fn remove(path: &Path, recursive: bool) -> io::Result<()> {
    let meta = match fs::symlink_metadata(path) {
        Ok(meta) => meta,
        Err(err) if err.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(err) => return Err(err),
    };
    if !meta.is_dir() {
        fs::remove_file(path)
    } else if recursive {
        fs::remove_dir_all(path)
    } else {
        Err(io::Error::from(io::ErrorKind::IsADirectory))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::error::CmdError;

    fn names(dir: &Path) -> Vec<String> {
        let mut found = read_dir_names(dir).unwrap();
        found.sort();
        found
    }

    #[test]
    fn atomic_write_replaces_content_and_leaves_no_tmp() {
        let dir = tempfile::tempdir().unwrap();
        let target = dir.path().join("books/project.json");
        write_atomic(&target, "第一版".as_bytes()).unwrap();
        write_atomic(&target, "第二版".as_bytes()).unwrap();
        assert_eq!(fs::read_to_string(&target).unwrap(), "第二版");
        assert_eq!(names(target.parent().unwrap()), ["project.json"]);
    }

    #[test]
    fn failed_atomic_write_cleans_up_and_keeps_the_old_file() {
        let dir = tempfile::tempdir().unwrap();
        // 目标是个非空目录，改名这一步必然失败
        let target = dir.path().join("taken");
        fs::create_dir_all(target.join("inner")).unwrap();
        assert!(write_atomic(&target, b"x").is_err());
        assert_eq!(names(dir.path()), ["taken"]);
        assert!(target.join("inner").is_dir());
    }

    #[test]
    fn missing_file_is_enoent_but_a_directory_is_not() {
        let dir = tempfile::tempdir().unwrap();
        let missing = CmdError::from(fs::read(dir.path().join("none.json")).unwrap_err());
        assert_eq!(missing.code, "ENOENT");
        let is_dir = CmdError::from(fs::read(dir.path()).unwrap_err());
        assert_eq!(is_dir.code, "EISDIR");
        assert_eq!(
            CmdError::from(stat(&dir.path().join("none")).unwrap_err()).code,
            "ENOENT"
        );
    }

    #[test]
    fn unreadable_file_is_not_enoent() {
        use std::os::unix::fs::PermissionsExt;
        let dir = tempfile::tempdir().unwrap();
        let locked = dir.path().join("locked.json");
        fs::write(&locked, "{}").unwrap();
        fs::set_permissions(&locked, fs::Permissions::from_mode(0o000)).unwrap();
        let err = CmdError::from(fs::read(&locked).unwrap_err());
        assert_eq!(err.code, "EACCES");
    }

    #[test]
    fn remove_tolerates_missing_and_guards_directories() {
        let dir = tempfile::tempdir().unwrap();
        remove(&dir.path().join("none"), false).unwrap();
        let sub = dir.path().join("sub");
        fs::create_dir_all(sub.join("deep")).unwrap();
        fs::write(sub.join("a.txt"), "x").unwrap();
        assert_eq!(
            CmdError::from(remove(&sub, false).unwrap_err()).code,
            "EISDIR"
        );
        remove(&sub.join("a.txt"), false).unwrap();
        remove(&sub, true).unwrap();
        assert!(!sub.exists());
    }

    #[test]
    fn stat_reports_size_kind_and_mtime() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("a.txt");
        write_plain(&file, b"12345").unwrap();
        let info = stat(&file).unwrap();
        assert_eq!(info.size, 5);
        assert!(info.is_file && !info.is_directory && info.mtime_ms > 1.0e12);
        assert!(stat(dir.path()).unwrap().is_directory);
    }
}
