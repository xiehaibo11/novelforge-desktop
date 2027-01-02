# 穿书热更工坊 · NovelForge Desktop

> **桌面端基线为 Tauri 1.0.47。** 后续开发、修复、打包、升级与更新统一沿用 Tauri 2 + Rust，禁止使用 Electron。1.0.47 是应用版本的起点，升级时从最新 Tauri 版本继续。详见[开发约定](AGENTS.md)。

> 面向中文长篇网文连载作者的本地 AI 创作桌面工坊 —— 基于 **Rust + Tauri 2 + React 19 + TypeScript**，打通 **选题立项 → 热门雷达与拆书融书 → 四幕真流式写章 → 双 AI 事实核对 → 主编审稿与定点去 AI 味 → 短剧分镜 → 连载发布** 全流程。

![Version](https://img.shields.io/badge/version-1.0.49-blue)
![Tauri](https://img.shields.io/badge/Tauri-2.x%20(Rust)-orange)
![React](https://img.shields.io/badge/React-19-61dafb)
![License](https://img.shields.io/badge/license-MIT-green)

---

## 核心特性

### 1. 作品设定与 AI 立项总编
- **全新原创 / 二次创作双模式**：对话式引导确定脑洞、金手指与黄金三章，支持书名全网查重与二创名词脱敏。
- **番茄 2026 规则自动体检**：立项时自动拦截超 15 字书名、超 7 个或互斥标签（如「穿越 + 重生」「古代 + 未来」）、无代价站桩签到模板，以及 AI 网文高频撞车人名。
- **单主角轻启动**：遵循平台「开篇精简人物、告别工具人」原则，开书仅立主角，配角随剧情推进自然出场并动态建卡。

### 2. 番茄热门雷达 & 拆书融书台
- **榜单风口洞察**：按男/女频多品类抓取热门榜趋势，支持单本与批量 AI 拆书，提炼核心钩子、金手指循环与爽点节奏。
- **多书融书蓝图**：将参考书的结构骨架融合成独立原创蓝图（世界观、金手指、黄金三章细纲与文风样板），禁止复用源书专名与固定配角模板。

### 3. 章节写作工坊（长篇防崩核心引擎）
- **四幕接力 + 全链路真流式输出**：每章按 4000 字标准四幕起承转合接力成章，写作时逐句实时流式输出并自动跟滚、进度条按实时字数推进（支持 `agy --output-format stream-json`、SSE 与 CLI 管道流式）。
- **番茄作家课堂 + 细分题材实战包**：内置番茄作家课堂规则库与细分题材技法（历史权谋/历史脑洞、玄幻、都市、悬疑、言情），写前拆 4 幕分场并自动挑取本章最匹配的技能，强化手机竖屏短段、防跨章复读招牌动作与核心脑洞持续兑现。
- **双 AI 写后事实核对（`factCheck`）**：每章写完自动由独立校对 + 复核双模型比对前文原文，自动修正确定性矛盾（时间、人名、物品、地点、数目），拿不准的标出原文留给作者确认。
- **长期记忆账本 + 动态人物卡 + 伏笔追踪**：自动维护精确故事时间线、主角状态/伤势、随身物品、未回收伏笔，每章最多沉淀 2 张真正会返场的立体角色卡（含诉求、软肋、关系与退场标记），自动归并官职别称并拦截龙套碎词。
- **AI 主编审稿 & 防膨化定点精修**：结合核心脑洞、金手指、标签、近 3 章防同质化对照与客观段落/复读体检出审稿意见；按意见精修内置**双向字数上下限护栏**与去 AI 味底线，防止扩写注水，精修前自动留底原稿支持一键回退。

### 4. 去 AI 味检测实验室、短剧工坊与发布中心
- **去 AI 味与量化检测**：扫描 AI 翻译腔、高频套话与修饰词堆砌，支持保留对话与校对错别字润色。
- **AI 短剧视频工坊**：一键将小说章节拆解为竖屏短剧分镜脚本，支持对接本地 ComfyUI 生成分镜图与视频。
- **连载与发布中心**：内置番茄连载/完本签约字数进度追踪（2 万 / 5 万 / 8 万 / 15 万 / 30 万字）、官站独立隔离窗口扫码登录、发布前质检门禁与按章顺序发布，写稿与改库前自动备份保护书稿安全。

---

## 支持的模型与接入方式

在客户端左侧 **「主题与接口设置」** 中自由切换，所有密钥本地加密存储：

| 接入类型 | 说明 |
|---|---|
| **Google / Antigravity 会员 CLI（`agy`）** | 原生支持 `--output-format stream-json` 真流式写作、高/中/低思考档位自动适配与超时逐级降档 |
| **Claude Code CLI** | 支持本地 Claude 会员账号免 API Key 直接调用与流式输出 |
| **OpenAI Codex CLI** | 支持本地 Codex 会员授权调用 |
| **原生 API** | Gemini API、Anthropic API、OpenAI 兼容接口（DeepSeek、硅基流动、中转站、本地 Ollama 等） |

---

## 本地开发与打包

### 环境要求
- **Node.js** `>= 20`（含 `npm`）
- **Rust** `>= 1.92`（含 `cargo`，用于构建 Tauri 2 原生外壳）
- **macOS** `>= 14.0`（当前主打包平台；Tauri 2 架构同时具备跨平台基础）

### 常用命令

```bash
# 1. 安装前端与工具依赖
npm install

# 2. 启动 Tauri 2 桌面端开发模式（热重载）
npm run dev:tauri

# 3. 类型检查与全量测试（TypeScript + Vitest + Rust）
npm run typecheck
npm test
cargo test --manifest-path src-tauri/Cargo.toml

# 4. 运行桌面端真机冒烟自测（含安全策略、文件、流式联网、窗口隔离）
npm run smoke

# 只验证写作、精修、目录切页与本地文件及流式传输
npm run smoke -- --desktop

# 5. 构建 macOS 应用及安装盘
npm run package:tauri
```

应用位于 `src-tauri/target/release/bundle/macos/穿书热更工坊.app`，安装盘位于 `src-tauri/target/release/bundle/dmg/`。仅需应用时使用 `npm run package:tauri -- --bundles app`。安装或更新后请核对应用标识 `com.novelforge.tauri` 和目标版本。

---

## 目录结构

```text
├── src/
│   ├── main/                 # 核心业务层（LLM 适配、四幕写作、事实核对、审稿精修、拆书融书、本地存储）
│   │   ├── ipc/              # 进程内通道与参数校验
│   │   ├── platform/         # 平台接口，桌面端使用 Tauri 实现，单测使用 Node 实现
│   │   └── services/         # writer / llm / projectAgent / fanqie / fusion / deAi / publish / videoDrama
│   ├── renderer/             # React 19 + Tailwind CSS 桌面端界面与自定义主题系统
│   └── shared/               # 前后端共享类型、常量、番茄作家课堂技能库与纯工具函数
├── src-tauri/                # Rust / Tauri 2 原生壳（文件原子写入、加密存储、流式子进程、隔离窗口）
├── tests/                    # Vitest 单元测试与端到端工作流测试
├── docs/                     # 编码规范（CODING_STANDARDS.md）、架构治理（CODE_GOVERNANCE.md）
└── scripts/                  # 冒烟测试与辅助脚本
```

---

## 工程规范

书库批量读取、编辑状态、目录按需渲染与复验方法见[桌面端架构说明](docs/DESKTOP_RENDERING.md)。

- **模块化红线**：`src/`、`tests/`、`src-tauri/src/` 下所有源码文件严格控制在 **300 行以内**，详情见 [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md) 与 [docs/CODE_GOVERNANCE.md](docs/CODE_GOVERNANCE.md)。
- **数据安全**：书稿与资产保存在用户本机应用数据目录，采用原子写入与变更前自动备份，敏感凭据加密落盘且不会上传至任何第三方中转服务器。

---

## 声明与开源协议

- 本项目仅作为中文网文创作辅助与个人工程效率工具，请严格遵守各文学平台的原创协议、内容合规要求与 AI 辅助创作申报规范。
- 本项目采用 [MIT License](LICENSE) 开源。
