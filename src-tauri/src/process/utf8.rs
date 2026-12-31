//! 把字节流解成文本。

/// 一个汉字被切在两次读取之间时，前半截留到下一次拼好再给，不会变成 U+FFFD 写进正文。
#[derive(Default)]
pub struct Utf8Carry {
    pending: Vec<u8>,
}

impl Utf8Carry {
    pub fn push(&mut self, bytes: &[u8]) -> String {
        self.pending.extend_from_slice(bytes);
        let mut out = String::new();
        loop {
            let err = match std::str::from_utf8(&self.pending) {
                Ok(text) => {
                    out.push_str(text);
                    self.pending.clear();
                    return out;
                }
                Err(err) => err,
            };
            let valid = err.valid_up_to();
            out.push_str(&String::from_utf8_lossy(&self.pending[..valid]));
            match err.error_len() {
                // 末尾是半个字符：等下一块
                None => {
                    self.pending.drain(..valid);
                    return out;
                }
                // 中间真有坏字节：只替换这几个字节
                Some(bad) => {
                    out.push('\u{FFFD}');
                    self.pending.drain(..valid + bad);
                }
            }
        }
    }

    /// 流结束时把剩下的半截也交出去
    pub fn finish(&mut self) -> String {
        let rest = String::from_utf8_lossy(&self.pending).into_owned();
        self.pending.clear();
        rest
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn split_character_is_carried_over() {
        let bytes = "写中文".as_bytes();
        let mut carry = Utf8Carry::default();
        let mut out = String::new();
        // 每次只给一个字节，最坏的切法
        for byte in bytes {
            let chunk = carry.push(std::slice::from_ref(byte));
            assert!(!chunk.contains('\u{FFFD}'));
            out.push_str(&chunk);
        }
        assert_eq!(out + &carry.finish(), "写中文");
    }

    #[test]
    fn only_real_bad_bytes_are_replaced() {
        let mut carry = Utf8Carry::default();
        assert_eq!(carry.push(b"a\xFFb"), "a\u{FFFD}b");
        // 结尾的半个字符到流结束才算坏
        assert_eq!(carry.push(b"c\xE4\xB8"), "c");
        assert_eq!(carry.finish(), "\u{FFFD}");
    }
}
