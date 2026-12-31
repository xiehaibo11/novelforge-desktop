//! 文件访问范围：路径先解析成不含 `..` 和符号链接的真实路径，再和允许的位置比对，之后的读写也用这个真实路径。

use std::collections::HashSet;
use std::ffi::OsString;
use std::io;
use std::path::{Component, Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};

use crate::env::HostPaths;
use crate::error::{CmdError, CmdResult};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Access {
    Read,
    Write,
}

/// Gemini 命令行登录用到的三个文件，别的不碰
const GEMINI_FILES: [&str; 3] = ["settings.json", "oauth_creds.json", "google_accounts.json"];

pub struct FsScope {
    data_dir: PathBuf,
    temp_dir: PathBuf,
    gemini_dir: PathBuf,
    codex_models: PathBuf,
    read_grants: Mutex<HashSet<PathBuf>>,
    write_grants: Mutex<HashSet<PathBuf>>,
}

/// 解析成真实路径：按字面消掉 `.` 和 `..`，已存在的那段交给系统解开符号链接，还不存在的那段原样接上。
pub fn resolve(raw: &Path) -> CmdResult<PathBuf> {
    if !raw.is_absolute() {
        return Err(CmdError::scope(format!("需要绝对路径：{}", raw.display())));
    }
    let mut clean = PathBuf::new();
    for part in raw.components() {
        match part {
            Component::ParentDir => {
                clean.pop();
            }
            Component::CurDir => {}
            other => clean.push(other),
        }
    }
    let mut missing: Vec<OsString> = Vec::new();
    let mut head = clean.as_path();
    loop {
        match head.canonicalize() {
            Ok(real) => {
                return Ok(missing
                    .iter()
                    .rev()
                    .fold(real, |path, name| path.join(name)));
            }
            Err(err) if err.kind() == io::ErrorKind::NotFound => {
                // 名字在、指向的东西不在，是悬空的符号链接：往里写会落到范围之外
                if head.symlink_metadata().is_ok() {
                    return Err(CmdError::scope(format!(
                        "路径经过失效的符号链接：{}",
                        head.display()
                    )));
                }
                match (head.parent(), head.file_name()) {
                    (Some(parent), Some(name)) => {
                        missing.push(name.to_owned());
                        head = parent;
                    }
                    _ => return Err(CmdError::from(err)),
                }
            }
            // 权限等其他失败原样报出去，不能当成「不存在」
            Err(err) => return Err(CmdError::from(err)),
        }
    }
}

fn lock(set: &Mutex<HashSet<PathBuf>>) -> MutexGuard<'_, HashSet<PathBuf>> {
    set.lock().unwrap_or_else(PoisonError::into_inner)
}

impl FsScope {
    pub fn new(paths: &HostPaths, codex_home: &Path) -> CmdResult<Self> {
        Ok(Self {
            data_dir: resolve(&paths.data_dir)?,
            temp_dir: resolve(&paths.temp_dir)?,
            gemini_dir: resolve(&paths.home_dir.join(".gemini"))?,
            codex_models: resolve(&codex_home.join("models_cache.json"))?,
            read_grants: Mutex::default(),
            write_grants: Mutex::default(),
        })
    }

    pub fn data_dir(&self) -> &Path {
        &self.data_dir
    }

    /// 通过就返回真实路径，后续读写必须用它
    pub fn check(&self, raw: &str, access: Access) -> CmdResult<PathBuf> {
        let real = resolve(Path::new(raw))?;
        if self.allows(&real, access) {
            Ok(real)
        } else {
            Err(CmdError::scope(format!("路径不在允许范围内：{raw}")))
        }
    }

    fn allows(&self, real: &Path, access: Access) -> bool {
        if real.starts_with(&self.data_dir) || real.starts_with(&self.temp_dir) {
            return true;
        }
        if real == self.gemini_dir
            || GEMINI_FILES
                .iter()
                .any(|name| real == self.gemini_dir.join(name))
        {
            return true;
        }
        match access {
            Access::Read => real == self.codex_models || lock(&self.read_grants).contains(real),
            Access::Write => lock(&self.write_grants).contains(real),
        }
    }

    /// 作者在系统对话框里亲手选中的路径
    pub fn grant(&self, path: &Path, access: Access) -> CmdResult<()> {
        let real = resolve(path)?;
        let grants = match access {
            Access::Read => &self.read_grants,
            Access::Write => &self.write_grants,
        };
        lock(grants).insert(real);
        Ok(())
    }

    pub fn is_granted(&self, real: &Path) -> bool {
        lock(&self.read_grants).contains(real) || lock(&self.write_grants).contains(real)
    }

    /// 整个书稿目录、临时目录、~/.gemini 本身不许删除或改名
    pub fn is_root(&self, real: &Path) -> bool {
        real == self.data_dir || real == self.temp_dir || real == self.gemini_dir
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    /// 在临时目录里搭一套假的 home / data / tmp
    pub(crate) fn sandbox() -> (tempfile::TempDir, FsScope) {
        let root = tempfile::tempdir().unwrap();
        let paths = HostPaths {
            home_dir: root.path().join("home"),
            temp_dir: root.path().join("tmp"),
            data_dir: root.path().join("home/app/novelforge-data"),
        };
        for dir in [&paths.home_dir, &paths.temp_dir, &paths.data_dir] {
            std::fs::create_dir_all(dir).unwrap();
        }
        let scope = FsScope::new(&paths, &paths.home_dir.join(".codex")).unwrap();
        (root, scope)
    }

    fn text(path: &Path) -> String {
        path.to_string_lossy().into_owned()
    }

    #[test]
    fn data_dir_is_allowed_even_before_the_file_exists() {
        let (_root, scope) = sandbox();
        let target = scope.data_dir().join("backups/2026/project.json");
        let real = scope.check(&text(&target), Access::Write).unwrap();
        assert_eq!(real, target);
        assert!(scope.check(&text(scope.data_dir()), Access::Read).is_ok());
    }

    #[test]
    fn dot_dot_escape_is_refused() {
        let (root, scope) = sandbox();
        let sneaky = format!("{}/../../secret.txt", text(scope.data_dir()));
        assert_eq!(
            scope.check(&sneaky, Access::Read).unwrap_err().code,
            "ESCOPE"
        );
        let outside = text(&root.path().join("home/other.txt"));
        assert_eq!(
            scope.check(&outside, Access::Write).unwrap_err().code,
            "ESCOPE"
        );
        assert_eq!(
            scope.check("relative.txt", Access::Read).unwrap_err().code,
            "ESCOPE"
        );
    }

    #[test]
    fn symlink_escape_is_refused() {
        let (root, scope) = sandbox();
        let outside = root.path().join("home/outside");
        std::fs::create_dir_all(&outside).unwrap();
        std::fs::write(outside.join("a.txt"), "x").unwrap();
        std::os::unix::fs::symlink(&outside, scope.data_dir().join("link")).unwrap();
        let through = text(&scope.data_dir().join("link/a.txt"));
        assert_eq!(
            scope.check(&through, Access::Read).unwrap_err().code,
            "ESCOPE"
        );
        // 还不存在的文件也一样，否则写进去就落在外面了
        let new_file = text(&scope.data_dir().join("link/new.txt"));
        assert_eq!(
            scope.check(&new_file, Access::Write).unwrap_err().code,
            "ESCOPE"
        );
        // 悬空链接
        std::os::unix::fs::symlink(
            root.path().join("home/gone"),
            scope.data_dir().join("dangling"),
        )
        .unwrap();
        let dangling = text(&scope.data_dir().join("dangling"));
        assert_eq!(
            scope.check(&dangling, Access::Write).unwrap_err().code,
            "ESCOPE"
        );
    }

    #[test]
    fn picked_path_needs_a_grant_of_the_right_kind() {
        let (root, scope) = sandbox();
        let picked = root.path().join("home/Desktop/稿子.txt");
        std::fs::create_dir_all(picked.parent().unwrap()).unwrap();
        std::fs::write(&picked, "正文").unwrap();
        assert_eq!(
            scope.check(&text(&picked), Access::Read).unwrap_err().code,
            "ESCOPE"
        );
        scope.grant(&picked, Access::Read).unwrap();
        assert!(scope.check(&text(&picked), Access::Read).is_ok());
        assert_eq!(
            scope.check(&text(&picked), Access::Write).unwrap_err().code,
            "ESCOPE"
        );
        // 同目录的别的文件没有跟着放开
        let sibling = text(&picked.with_file_name("别的.txt"));
        assert_eq!(
            scope.check(&sibling, Access::Read).unwrap_err().code,
            "ESCOPE"
        );
    }

    #[test]
    fn cli_config_files_are_limited_to_the_known_ones() {
        let (root, scope) = sandbox();
        let home = root.path().join("home");
        assert!(
            scope
                .check(&text(&home.join(".gemini")), Access::Write)
                .is_ok()
        );
        assert!(
            scope
                .check(&text(&home.join(".gemini/oauth_creds.json")), Access::Write)
                .is_ok()
        );
        let other = text(&home.join(".gemini/history.json"));
        assert_eq!(
            scope.check(&other, Access::Read).unwrap_err().code,
            "ESCOPE"
        );
        let models = text(&home.join(".codex/models_cache.json"));
        assert!(scope.check(&models, Access::Read).is_ok());
        assert_eq!(
            scope.check(&models, Access::Write).unwrap_err().code,
            "ESCOPE"
        );
        let auth = text(&home.join(".codex/auth.json"));
        assert_eq!(scope.check(&auth, Access::Read).unwrap_err().code, "ESCOPE");
    }
}
