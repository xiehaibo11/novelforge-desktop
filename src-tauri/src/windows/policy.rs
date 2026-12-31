//! 独立窗口的放行规则：会话用哪个存储、哪个网址能进、哪条 cookie 该发给哪个网址。全是纯函数。

use tauri::Url;

/// 会话存储的固定编号。改了它，作者已经登录的番茄和作家后台就得重新扫码。
/// `smoke` 只在冒烟检查时可用，和真实登录态分开存。
pub fn profile_id(name: &str, smoke: bool) -> Option<[u8; 16]> {
    match name {
        "fanqie-reader" => Some(*b"nf-fanqie-reader"),
        "creator-portal" => Some(*b"nf-creatorportal"),
        "smoke" if smoke => Some(*b"nf-smoke-profile"),
        _ => None,
    }
}

/// 域名本身或它的子域名才算；`evil-fanqienovel.com` 这种只是长得像的不算
pub fn domain_matches(host: &str, domain: &str) -> bool {
    let host = host.to_ascii_lowercase();
    let domain = domain.trim_start_matches('.').to_ascii_lowercase();
    !domain.is_empty() && (host == domain || host.ends_with(&format!(".{domain}")))
}

/// 每一次跳转（含重定向和 iframe）都过这一关：只放行名单里的 HTTPS 域名。
/// 空白页是页面自己建的内嵌框架，没有外部内容。冒烟检查另外放行本机的测试页。
pub fn url_allowed(url: &Url, allowed: &[String], smoke: bool) -> bool {
    match url.scheme() {
        "about" => matches!(url.path(), "blank" | "srcdoc"),
        "https" => url
            .host_str()
            .is_some_and(|host| allowed.iter().any(|domain| domain_matches(host, domain))),
        "http" => smoke && url.host_str() == Some("127.0.0.1"),
        _ => false,
    }
}

/// 窗口标签只收 `site-` 开头的小写名字，主窗口和内部窗口都碰不到
pub fn label_ok(label: &str) -> bool {
    label.strip_prefix("site-").is_some_and(|rest| {
        !rest.is_empty()
            && rest
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
    })
}

fn path_matches(request: &str, cookie: &str) -> bool {
    let cookie = if cookie.is_empty() { "/" } else { cookie };
    request == cookie
        || request
            .strip_prefix(cookie)
            .is_some_and(|rest| cookie.ends_with('/') || rest.starts_with('/'))
}

/// 这条 cookie 该不该随请求发给这个网址。
/// shortcut: 系统给的域名分不出「只限本域名」和「含子域名」，一律按含子域名算，只会在同一个站内多发；要带着登录态请求别的站时再细分
pub fn cookie_applies(domain: &str, path: &str, secure: bool, url: &Url) -> bool {
    let Some(host) = url.host_str() else {
        return false;
    };
    domain_matches(host, domain)
        && (!secure || url.scheme() == "https")
        && path_matches(url.path(), path)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(text: &str) -> Url {
        Url::parse(text).unwrap()
    }

    fn fanqie() -> Vec<String> {
        vec!["fanqienovel.com".to_string()]
    }

    #[test]
    fn profile_ids_are_pinned() {
        // 这几个字节一变，已保存的登录态就找不到了
        assert_eq!(
            profile_id("fanqie-reader", false),
            Some(*b"nf-fanqie-reader")
        );
        assert_eq!(
            profile_id("creator-portal", false),
            Some(*b"nf-creatorportal")
        );
        assert_ne!(
            profile_id("fanqie-reader", false),
            profile_id("creator-portal", false)
        );
        assert_eq!(profile_id("smoke", false), None);
        assert_eq!(profile_id("smoke", true), Some(*b"nf-smoke-profile"));
        assert_eq!(profile_id("别的", true), None);
    }

    #[test]
    fn allows_the_domain_and_its_subdomains_over_https_only() {
        for ok in [
            "https://fanqienovel.com/page/1",
            "https://www.fanqienovel.com/",
            "https://a.b.FanqieNovel.com/x?y=1",
            "about:blank",
            "about:srcdoc",
        ] {
            assert!(url_allowed(&url(ok), &fanqie(), false), "{ok}");
        }
        for blocked in [
            "http://fanqienovel.com/",
            "https://evil-fanqienovel.com/",
            "https://fanqienovel.com.evil.org/",
            "https://fanqienovel.com@evil.org/",
            "https://evil.org/?u=fanqienovel.com",
            "https://fanqienovel.com./",
            "https://novel.com/",
            "file:///etc/hosts",
            "data:text/html,hi",
            "javascript:alert(1)",
            "about:config",
            "blob:https://fanqienovel.com/1",
            "http://127.0.0.1:8080/",
        ] {
            assert!(!url_allowed(&url(blocked), &fanqie(), false), "{blocked}");
        }
    }

    #[test]
    fn an_empty_list_or_empty_entry_allows_nothing() {
        assert!(!url_allowed(&url("https://fanqienovel.com/"), &[], false));
        assert!(!url_allowed(
            &url("https://fanqienovel.com/"),
            &[String::new(), ".".to_string()],
            false
        ));
    }

    #[test]
    fn smoke_mode_adds_only_the_loopback_address() {
        assert!(url_allowed(&url("http://127.0.0.1:8080/page"), &[], true));
        assert!(!url_allowed(&url("http://localhost:8080/page"), &[], true));
        assert!(!url_allowed(&url("http://127.0.0.1.evil.org/"), &[], true));
        assert!(!url_allowed(&url("https://evil.org/"), &[], true));
    }

    #[test]
    fn labels_must_be_site_windows() {
        assert!(label_ok("site-reader"));
        assert!(label_ok("site-fanqie-publish"));
        for bad in ["main", "site-", "session-smoke", "site-Reader", "site-a b"] {
            assert!(!label_ok(bad), "{bad}");
        }
    }

    #[test]
    fn cookies_follow_domain_path_and_secure() {
        let page = url("https://fanqienovel.com/page/123");
        assert!(cookie_applies("fanqienovel.com", "/", true, &page));
        assert!(cookie_applies(".fanqienovel.com", "/page", false, &page));
        assert!(cookie_applies("fanqienovel.com", "", false, &page));
        assert!(!cookie_applies("www.fanqienovel.com", "/", false, &page));
        assert!(!cookie_applies("evil-fanqienovel.com", "/", false, &page));
        assert!(!cookie_applies("fanqienovel.com", "/pa", false, &page));
        assert!(!cookie_applies("fanqienovel.com", "/api", false, &page));
        // 只许走加密连接的 cookie 不发给明文地址
        let plain = url("http://127.0.0.1:9/cookie");
        assert!(cookie_applies("127.0.0.1", "/", false, &plain));
        assert!(!cookie_applies("127.0.0.1", "/", true, &plain));
    }
}
