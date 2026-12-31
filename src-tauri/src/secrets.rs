//! 设置里的 API 密钥加解密：钥匙串里存一把随机的 256 位钥匙，密文是 `nf1:` + base64(随机数 ‖ AES-256-GCM 密文)。

use std::sync::{Arc, Mutex, PoisonError};

use aes_gcm::aead::{Aead, Generate, Key, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use tauri::State;

use crate::error::{CmdError, CmdResult};

const SERVICE: &str = "com.novelforge.tauri";
const ACCOUNT: &str = "settings-key";
const PREFIX: &str = "nf1:";
const NONCE_LEN: usize = 12;
/// macOS 的 errSecItemNotFound
const ITEM_NOT_FOUND: i32 = -25300;

type SecretKey = [u8; 32];

/// 钥匙取到一次就留在内存里，免得每次加解密都去问钥匙串
#[derive(Default, Clone)]
pub struct KeyCache(Arc<Mutex<Option<SecretKey>>>);

fn failed(message: impl Into<String>) -> CmdError {
    CmdError::new("ESECRET", message)
}

/// 唯一碰钥匙串的地方。只有「还没有这一项」才新建；读取被拒或出错时绝不新建，否则已有的密文再也解不开。
fn load_or_create_keychain_key() -> CmdResult<SecretKey> {
    use security_framework::passwords::{get_generic_password, set_generic_password};
    match get_generic_password(SERVICE, ACCOUNT) {
        Ok(stored) => {
            SecretKey::try_from(stored.as_slice()).map_err(|_| failed("钥匙串里的密钥长度不对"))
        }
        Err(err) if err.code() == ITEM_NOT_FOUND => {
            let key: SecretKey = Key::<Aes256Gcm>::generate().into();
            set_generic_password(SERVICE, ACCOUNT, &key)
                .map_err(|err| failed(format!("无法把密钥存进钥匙串：{err}")))?;
            Ok(key)
        }
        Err(err) => Err(failed(format!("无法读取钥匙串：{err}"))),
    }
}

impl KeyCache {
    /// 可能弹出系统的钥匙串授权框，只能在阻塞线程里调
    fn key(&self) -> CmdResult<SecretKey> {
        let mut slot = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some(key) = *slot {
            return Ok(key);
        }
        let key = load_or_create_keychain_key()?;
        *slot = Some(key);
        Ok(key)
    }
}

pub fn encrypt_with(key: &SecretKey, plain: &str) -> CmdResult<String> {
    let cipher = Aes256Gcm::new(key.into());
    let nonce = Nonce::generate();
    let sealed = cipher
        .encrypt(&nonce, plain.as_bytes())
        .map_err(|_| failed("加密失败"))?;
    let mut blob = nonce.to_vec();
    blob.extend_from_slice(&sealed);
    Ok(format!("{PREFIX}{}", STANDARD.encode(blob)))
}

/// 不是本应用的格式（例如旧版 Electron 的密文）、钥匙不对、内容被改过，一律报错
pub fn decrypt_with(key: &SecretKey, cipher_text: &str) -> CmdResult<String> {
    let broken = || failed("密文无法解开");
    let encoded = cipher_text
        .strip_prefix(PREFIX)
        .ok_or_else(|| failed("不是本应用加密的密文"))?;
    let blob = STANDARD.decode(encoded).map_err(|_| broken())?;
    if blob.len() <= NONCE_LEN {
        return Err(broken());
    }
    let (nonce, sealed) = blob.split_at(NONCE_LEN);
    let nonce = Nonce::try_from(nonce).map_err(|_| broken())?;
    let plain = Aes256Gcm::new(key.into())
        .decrypt(&nonce, sealed)
        .map_err(|_| broken())?;
    String::from_utf8(plain).map_err(|_| broken())
}

async fn with_key<T, F>(cache: State<'_, KeyCache>, job: F) -> CmdResult<T>
where
    T: Send + 'static,
    F: FnOnce(&SecretKey) -> CmdResult<T> + Send + 'static,
{
    let cache = cache.inner().clone();
    tauri::async_runtime::spawn_blocking(move || job(&cache.key()?))
        .await
        .map_err(|err| failed(format!("密钥任务中断：{err}")))?
}

/// macOS 上钥匙串总是在的。这里不去取钥匙：取钥匙可能弹系统授权框，启动时不该弹，等真要加解密时再取
#[tauri::command]
pub fn secrets_is_available() -> bool {
    true
}

#[tauri::command]
pub async fn secrets_encrypt(plain: String, cache: State<'_, KeyCache>) -> CmdResult<String> {
    with_key(cache, move |key| encrypt_with(key, &plain)).await
}

#[tauri::command]
pub async fn secrets_decrypt(cipher_text: String, cache: State<'_, KeyCache>) -> CmdResult<String> {
    // 不是本应用的密文（例如旧版 Electron 的）有钥匙也解不开：先拦下，免得为它去碰钥匙串
    if !cipher_text.starts_with(PREFIX) {
        return Err(failed("不是本应用加密的密文"));
    }
    with_key(cache, move |key| decrypt_with(key, &cipher_text)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    const KEY: SecretKey = [7; 32];

    #[test]
    fn round_trip_with_injected_key() {
        let sealed = encrypt_with(&KEY, "sk-测试密钥-123").unwrap();
        assert!(sealed.starts_with("nf1:"));
        assert_eq!(decrypt_with(&KEY, &sealed).unwrap(), "sk-测试密钥-123");
        // 每次的随机数不同，同一明文两次密文不同
        assert_ne!(sealed, encrypt_with(&KEY, "sk-测试密钥-123").unwrap());
        assert_eq!(
            decrypt_with(&KEY, &encrypt_with(&KEY, "").unwrap()).unwrap(),
            ""
        );
    }

    #[test]
    fn wrong_key_or_tampering_fails() {
        let sealed = encrypt_with(&KEY, "secret").unwrap();
        assert_eq!(decrypt_with(&[8; 32], &sealed).unwrap_err().code, "ESECRET");
        let mut blob = STANDARD.decode(&sealed[PREFIX.len()..]).unwrap();
        *blob.last_mut().unwrap() ^= 1;
        let tampered = format!("{PREFIX}{}", STANDARD.encode(blob));
        assert!(decrypt_with(&KEY, &tampered).is_err());
    }

    #[test]
    fn legacy_or_malformed_blob_fails() {
        // 旧版 Electron safeStorage 的密文是 base64("v10" + ...)，没有 nf1: 前缀
        assert!(decrypt_with(&KEY, "djEwAAECAwQFBgcICQoLDA0ODw==").is_err());
        assert!(decrypt_with(&KEY, "").is_err());
        assert!(decrypt_with(&KEY, "nf1:").is_err());
        assert!(decrypt_with(&KEY, "nf1:不是base64").is_err());
        assert!(decrypt_with(&KEY, "nf1:AAAA").is_err());
    }
}
