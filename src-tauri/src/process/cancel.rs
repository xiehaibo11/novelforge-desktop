//! 进行中的调用登记表：界面层凭 id 中止。

use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};

use tokio::sync::Notify;

/// 提前到达的中止最多记这么多条，再多说明是早已结束的调用留下的，清掉
const MAX_EARLY: usize = 256;

#[derive(Default)]
struct Inner {
    live: HashMap<String, Arc<Notify>>,
    /// 中止命令可能比调用本身先被处理，先记下，调用登记时直接作废
    early: HashSet<String>,
}

#[derive(Default)]
pub struct Cancels(Mutex<Inner>);

impl Cancels {
    /// 返回 `None` 表示这次调用还没开始就被中止了
    pub fn register(&self, id: &str) -> Option<Arc<Notify>> {
        let mut inner = self.0.lock().unwrap();
        if inner.early.remove(id) {
            return None;
        }
        let notify = Arc::new(Notify::new());
        inner.live.insert(id.to_string(), notify.clone());
        Some(notify)
    }

    pub fn cancel(&self, id: &str) {
        let mut inner = self.0.lock().unwrap();
        if let Some(notify) = inner.live.get(id) {
            // notify_one 会留一张许可：对方此刻没在等也不会丢
            notify.notify_one();
            return;
        }
        if inner.early.len() >= MAX_EARLY {
            inner.early.clear();
        }
        inner.early.insert(id.to_string());
    }

    pub fn finish(&self, id: &str) {
        self.0.lock().unwrap().live.remove(id);
    }
}
