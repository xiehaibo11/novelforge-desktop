# 穿书热更工坊桌面端

默认用简单易懂的中文沟通，用户要求时再深入讲解。

**唯一开发基线为 Tauri 1.0.47。** 1.0.47 是穿书热更工坊的应用版本，桌面框架为 Tauri 2，原生层使用 Rust，界面使用 React 19 和 TypeScript。所有功能开发、修复、测试、打包、发布、升级和更新都在这条产品线上进行。**禁止使用 Electron，包括临时回退、双端构建和用旧包覆盖安装。**

## 开始工作

- 本工作区对应 `feat/tauri-rust-upgrade`。先查看 `git status --short --branch`，保留已有改动。核对 `src-tauri/tauri.conf.json` 中的 `com.novelforge.tauri` 和应用版本。以后从已确认的最新 Tauri 版本继续升级，不能把 1.0.47 当成固定目标版本。
- 从 `src/renderer/platform/boot.ts` 追踪启动流程。业务服务在 `src/main/core.ts` 装配，原生功能在 `src-tauri/src/lib.rs` 注册。`src/main` 和 `src/preload` 是现有目录名，不能据此判断使用了旧框架。
- 参考 [README](README.md) 和[工程规范](docs/CODING_STANDARDS.md)。发现旧文档、旧脚本或历史记录冲突时，以本约定为准。

## 开发与更新

| 任务 | 命令 |
| --- | --- |
| 桌面开发 | `npm run dev:tauri` |
| 类型和单元测试 | `npm run typecheck`、`npm test`、`cargo test --manifest-path src-tauri/Cargo.toml` |
| 前端构建与桌面自测 | `npm run build:renderer`、`npm run smoke` |
| 打包应用与安装盘 | `npm run package:tauri` |

不要使用仍指向旧框架的 `npm run dev`、`npm start`、`npm run build` 或 `npm run package:mac`。测试使用独立书库，避免写入真实作品。

升级时保留应用标识和现有书库。发版核对 `package.json`、`package-lock.json`、`src-tauri/Cargo.toml` 与 `src-tauri/Cargo.lock` 的应用版本。产物取自 `src-tauri/target/release/bundle/`，安装或更新后回读应用标识和版本。若程序正在运行，再核对实际进程路径。
