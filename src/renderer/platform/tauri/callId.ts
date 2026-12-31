// 给每次进程/网络调用起一个 id，中止时凭它找到 Rust 那边的调用。

let sequence = 0;

/** 页面重新加载后计数会归零，所以带上时间和随机数，免得撞上 Rust 那边还没结束的旧调用 */
export function nextCallId(prefix: string): string {
  sequence += 1;
  return `${prefix}-${Date.now()}-${sequence}-${Math.random().toString(36).slice(2, 8)}`;
}
