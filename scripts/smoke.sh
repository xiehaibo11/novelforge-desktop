#!/bin/sh
# 冒烟检查：编出调试版，用临时空目录当书稿目录把每条 Rust 通路跑一遍，打印 [SMOKE_OK] 或 [SMOKE_FAIL]。
# 想用别的目录就设 NOVELFORGE_DATA_DIR（绝不能指向正在用的书稿目录，只能是副本）。
# 多个进程同时调用时排队：vite 会清空 dist/，并行会互相覆盖。
set -eu
if [ "${1:-}" = "--desktop" ]; then export NOVELFORGE_DESKTOP_SMOKE=1; fi
cd "$(dirname "$0")/.."
mkdir -p src-tauri/target
LOCK=src-tauri/target/.smoke.lock
until mkdir "$LOCK" 2>/dev/null; do
  # 持锁的进程被强杀时锁会留下：超过 15 分钟就当它失效
  find "$LOCK" -maxdepth 0 -mmin +15 -exec rmdir {} \; 2>/dev/null || true
  sleep 3
done
trap 'rmdir "$LOCK" 2>/dev/null || true' EXIT

LOG=$(mktemp)
if ! npx tauri build --debug --no-bundle >"$LOG" 2>&1; then
  grep -vE '^\s+(Compiling|Checking|Downloaded|Downloading) ' "$LOG" | tail -40
  exit 1
fi
DATA="${NOVELFORGE_DATA_DIR:-$(mktemp -d)/novelforge-data}"
NOVELFORGE_SMOKE_TEST=1 NOVELFORGE_DATA_DIR="$DATA" src-tauri/target/debug/novelforge
