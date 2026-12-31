//! 命令失败时回给界面层的结构。

use serde::Serialize;

/// `code` 沿用 Node 的 errno 名字：核心代码靠它区分「文件不存在」和「读不了」。
/// 认不出的失败一律是 `EIO`，绝不能报成 `ENOENT`，否则读取层会用默认内容盖掉好文件。
#[derive(Debug, Clone, Serialize, thiserror::Error)]
#[error("{code}: {message}")]
pub struct CmdError {
    pub code: String,
    pub message: String,
}

pub type CmdResult<T> = Result<T, CmdError>;

impl CmdError {
    pub fn new(code: &str, message: impl Into<String>) -> Self {
        Self {
            code: code.to_string(),
            message: message.into(),
        }
    }

    /// 路径或程序不在允许范围内
    pub fn scope(message: impl Into<String>) -> Self {
        Self::new("ESCOPE", message)
    }

    /// 调用方主动中止；界面层据此抛出 AbortError
    pub fn aborted() -> Self {
        Self::new("ABORTED", "已中止")
    }
}

impl From<std::io::Error> for CmdError {
    fn from(err: std::io::Error) -> Self {
        use std::io::ErrorKind;
        let code = match err.kind() {
            ErrorKind::NotFound => "ENOENT",
            ErrorKind::PermissionDenied => "EACCES",
            ErrorKind::AlreadyExists => "EEXIST",
            ErrorKind::NotADirectory => "ENOTDIR",
            ErrorKind::IsADirectory => "EISDIR",
            ErrorKind::DirectoryNotEmpty => "ENOTEMPTY",
            _ => "EIO",
        };
        Self::new(code, err.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_not_found_becomes_enoent() {
        let missing = CmdError::from(std::io::Error::from(std::io::ErrorKind::NotFound));
        assert_eq!(missing.code, "ENOENT");
        let denied = CmdError::from(std::io::Error::from(std::io::ErrorKind::PermissionDenied));
        assert_eq!(denied.code, "EACCES");
        let other = CmdError::from(std::io::Error::other("磁盘出错"));
        assert_eq!(other.code, "EIO");
    }
}
