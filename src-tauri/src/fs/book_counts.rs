//! 未打开的书只向界面返回章数与字数。后台逐本读，缓存不持有书稿，也不写入存档。
use super::{Access, FsScope};
use crate::error::{CmdError, CmdResult};
use serde::{Deserialize, Serialize};
use std::borrow::Cow;
use std::collections::HashMap;
use std::fs::{self, Metadata};
use std::path::PathBuf;
use std::sync::{LazyLock, Mutex};
use std::time::SystemTime;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Counts {
    chapter_count: usize,
    total_word_count: usize,
}

#[derive(Deserialize)]
struct Envelope<'a> {
    #[serde(rename = "schemaVersion")]
    _version: f64,
    #[serde(borrow)]
    data: Assets<'a>,
}

#[derive(Deserialize)]
struct Assets<'a> {
    #[serde(borrow)]
    chapters: Vec<Chapter<'a>>,
}

#[derive(Deserialize)]
struct Chapter<'a> {
    #[serde(borrow, rename = "id")]
    _id: Cow<'a, str>,
    #[serde(borrow, rename = "title")]
    _title: Cow<'a, str>,
    #[serde(borrow, default)]
    content: Cow<'a, str>,
}

// 和 JS 的 text.replace(/\s+/g, '').length 一致，含 UTF-16 代理对与 BOM。
fn count(bytes: &[u8]) -> Option<Counts> {
    let envelope: Envelope<'_> = serde_json::from_slice(bytes).ok()?;
    let chapters = envelope.data.chapters;
    let total_word_count = chapters
        .iter()
        .map(|chapter| {
            chapter
                .content
                .chars()
                .filter(|&ch| ch != '\u{feff}' && (ch == '\u{85}' || !ch.is_whitespace()))
                .map(char::len_utf16)
                .sum::<usize>()
        })
        .sum();
    Some(Counts {
        chapter_count: chapters.len(),
        total_word_count,
    })
}

#[derive(Debug, PartialEq, Eq)]
struct Stamp {
    modified: SystemTime,
    size: u64,
    #[cfg(unix)]
    identity: (u64, u64, i64, i64),
}

fn stamp(meta: &Metadata) -> Option<Stamp> {
    #[cfg(unix)]
    use std::os::unix::fs::MetadataExt;
    Some(Stamp {
        modified: meta.modified().ok()?,
        size: meta.len(),
        #[cfg(unix)]
        identity: (meta.dev(), meta.ino(), meta.ctime(), meta.ctime_nsec()),
    })
}

type Cache = HashMap<PathBuf, (Stamp, Counts)>;
static CACHE: LazyLock<Mutex<Cache>> = LazyLock::new(Mutex::default);

fn read_book(scope: &FsScope, name: &str) -> CmdResult<Option<Counts>> {
    let id = name
        .strip_prefix("project-assets-")
        .and_then(|s| s.strip_suffix(".json"));
    if !id.is_some_and(|s| {
        !s.is_empty()
            && s.len() <= 64
            && s.bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    }) {
        return Err(CmdError::scope("无效的作品存档文件名"));
    }
    let path = scope.data_dir().join(name);
    let real = scope.check(
        path.to_str()
            .ok_or_else(|| CmdError::scope("无效的书库路径"))?,
        Access::Read,
    )?;
    if path != real {
        return Err(CmdError::scope("书库统计不读取符号链接"));
    }
    let metadata = match fs::metadata(&path) {
        Ok(m) if m.is_file() => m,
        Ok(_) => return Ok(None),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(err) => return Err(err.into()),
    };
    let before = stamp(&metadata);
    if let Some(key) = &before {
        let cache = CACHE.lock().unwrap_or_else(|e| e.into_inner());
        if let Some((_, saved)) = cache.get(&path).filter(|(old, _)| old == key) {
            return Ok(Some(*saved));
        }
    }
    // 缺失或非标准格式由现有 TypeScript 加载器走完整校验和恢复流程。
    let Some(counts) = count(&fs::read(&path)?) else {
        return Ok(None);
    };
    if let Some(key) =
        before.filter(|s| fs::metadata(&path).ok().and_then(|m| stamp(&m)).as_ref() == Some(s))
    {
        let mut cache = CACHE.lock().unwrap_or_else(|e| e.into_inner());
        if cache.len() >= 2048 {
            cache.clear();
        }
        cache.insert(path, (key, counts));
    }
    Ok(Some(counts))
}

pub fn read_all(scope: &FsScope, names: &[String]) -> CmdResult<Vec<Option<Counts>>> {
    names.iter().map(|name| read_book(scope, name)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fs::{ops::write_atomic, scope::tests::sandbox};

    #[test]
    fn matches_utf16_and_ignores_other_assets() {
        let data = r#"{"schemaVersion":1,"data":{"chapters":[{"id":"a","title":"第一章","content":"字 😀\n\u3000\ufeff\u0085"},{"id":"b","title":"空"}],"characters":[{}]}}"#;
        assert_eq!(
            count(data.as_bytes()),
            Some(Counts {
                chapter_count: 2,
                total_word_count: 4
            })
        );
        assert_eq!(
            count(br#"{"schemaVersion":1,"data":{"chapters":[{"id":23}]}}"#),
            None
        );
    }

    #[test]
    fn same_size_replacement_corruption_and_deletion_do_not_reuse_counts() {
        let (_dir, scope) = sandbox();
        let name = "project-assets-book.json";
        let path = scope.data_dir().join(name);
        let data =
            r#"{"schemaVersion":1,"data":{"chapters":[{"id":"a","title":"b","content":"a b"}]}}"#;
        write_atomic(&path, data.as_bytes()).unwrap();
        let read = || read_book(&scope, name).unwrap().unwrap().total_word_count;
        assert_eq!(read(), 2);
        assert_eq!(read(), 2);
        write_atomic(&path, data.replace("a b", "abc").as_bytes()).unwrap();
        assert_eq!(read(), 3);
        write_atomic(&path, b"{").unwrap();
        assert_eq!(read_book(&scope, name).unwrap(), None);
        assert_eq!(fs::read(&path).unwrap(), b"{");
        fs::remove_file(path).unwrap();
        assert_eq!(read_book(&scope, name).unwrap(), None);
        assert!(read_book(&scope, "project-assets-../settings.json").is_err());
    }
}
