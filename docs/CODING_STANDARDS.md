# 穿书热更工坊（NovelForge Desktop）代码与工程规范

> 版本：v1.0 | 适用范围：`novelforge-desktop` 全仓库源码、配置与自动化测试
> 约束级别：`[必须]` 强制门禁，违反不得合入；`[建议]` 推荐实践；`[禁止]` 安全与架构红线。

---

## 1. 文档定位与技术栈总览

本规范用于统一 **穿书热更工坊（NovelForge Desktop）** 的架构边界、编码风格、安全基线与交付标准，保障四大核心业务闭环长期可维护：

1. **番茄热门抓取**：获取公开热榜与题材趋势，支持限频、缓存与降级快照。
2. **拆书与融书**：提炼爆款结构基因（卖点、人设、黄金三章、爽点节奏）并多书融合生成新大纲。
3. **小说 AI 检测**：由大模型评估正文 AI 味并逐句定位问题。
4. **一键去 AI 味**：大模型只改点名的段落，没变好的留用原文，并输出前后评分与逐段对比。

- **技术栈**：Electron 34 + React 19 + TypeScript 5.7 + Vite 6 + Tailwind CSS 3.4 + Lucide React + Vitest 2.1。
- **四层架构边界** `[必须]`：严格遵循 `Renderer -> Preload -> Main -> Shared` 单向依赖，严禁反向依赖或渲染层直引 `src/main` 源码。

| 层级 | 目录 | 运行环境 | 允许职责 | 禁止事项 |
| --- | --- | --- | --- | --- |
| **Shared** | `src/shared` | 跨进程通用 | 纯类型、IPC 频道白名单、错误码、无副作用常量 | 引入 `electron`、`node:*` 或 DOM API |
| **Main** | `src/main` | Node + Electron | 窗口生命周期、文件对话框、抓取、融书、AI 检测/改写、落盘 | 持有前端组件状态或直接操作 DOM |
| **Preload** | `src/preload` | 受限上下文 | 经 `contextBridge` 暴露强类型、最小化业务 API | 暴露原始 `ipcRenderer` 或 Node 全局对象 |
| **Renderer** | `src/renderer` | Chromium 沙盒 | 界面渲染、交互状态流转、经 `useDesktopApi()` 调用 `window.desktopApi` | 直接读写本地文件、绕过主进程发抓取请求 |

---

## 2. 目录与模块职责规范

```text
src/
├── shared/                         # 【契约层】纯类型、IPC 白名单、默认值、跨进程纯函数
│   ├── types.ts                    # 入口：re-export schema/*，调用方一律从此导入
│   ├── schema/<domain>.ts          # 按领域拆分的类型（common/project/writer/title/fanqie/fusion/ai/settings/publish/drama…）
│   ├── constants.ts                # 入口：re-export defaults/*
│   ├── defaults/<domain>.ts        # 默认配置、预设表与元数据（project/fanqie/fusion/deai/llmProviders/theme/publish…）
│   ├── ipc.ts                      # IPC_CHANNELS + DesktopApi 接口
│   └── <tool>.ts                   # 跨进程纯函数（textFormat、directoryDigest、comfyuiPresets…）
├── main/
│   ├── index.ts                    # 【装配入口】app.whenReady 构造服务并注入控制层
│   ├── app/                        # 窗口、菜单、CSP 与安全、冒烟自检
│   ├── ipcHandlers.ts              # 【控制层入口】registerIpcHandlers，只按领域调用 ipc/channels/*
│   ├── ipc/
│   │   ├── registerChannel.ts …    # 通用件：registerChannel、toSafeResult、类型守卫、白名单、文件对话框、依赖接口
│   │   ├── validators/<domain>.ts  # unknown → 请求 DTO 的守卫与解析
│   │   └── channels/<domain>.ts    # 每领域一个 registerXxxChannels(deps)
│   └── services/
│       ├── <domain>Service.ts      # 【领域服务入口】原路径保留，导出原有名称
│       └── <domain>/               # fanqie/ fusion/ deAi/ titleCheck/ llm/ storage/ writer/ videoDrama/ publish/
├── preload/index.ts                # 【桥接层】contextBridge 暴露 window.desktopApi
└── renderer/
    ├── App.tsx                     # 【外壳入口】组合 app/*
    ├── app/                        # 标题栏、侧边导航、Toast、工作区加载与变更 Hook
    ├── hooks/                      # 跨视图共享 Hook（useDesktopApi…）
    └── components/
        ├── <View>.tsx              # 【视图入口】原路径与导出名保留
        └── <viewCamel>/            # 视图实现（如 writerStudio/、fanqieRadar/、videoDramaStudio/、publishCenter/）
tests/
├── <name>.test.ts                  # ≤ 300 行的单文件测试
└── <domain>/                       # 超限测试按主题拆分：<topic>.test.ts + fixtures.ts
```

### 2.1 代码类别分类 `[必须]`

新增或拆分代码时，先判定类别，再放入对应位置；一个文件只承担一个类别。

| 类别 | 位置 | 判定标准 | 允许依赖 |
| --- | --- | --- | --- |
| 契约类型 | `shared/schema/` | 只有 `type` / `interface`，无运行时代码 | 同目录 schema |
| 默认值与预设 | `shared/defaults/` | 无副作用常量、预设表、元数据 | schema |
| 跨进程纯函数 | `shared/<tool>.ts` | 无 I/O、主进程与渲染层都会用 | schema、defaults |
| 装配与窗口 | `main/index.ts`、`main/app/` | Electron 生命周期、窗口、CSP、菜单 | services、ipc |
| 控制层 | `main/ipc/` | 校验 `unknown` 入参、委托服务、返回 `Result<T>`，不写业务逻辑 | services、shared |
| 领域逻辑 | `services/<domain>/` | 规则库、算法、提示词构造、结果规整；优先写成无 I/O 纯函数 | 同领域、llm、shared |
| 外部适配器 | `services/llm/`、`httpFetch.ts`、`comfyUiClient.ts`、`readerViewService.ts`、`creatorPortalService.ts` | 网络、子进程、`WebContentsView` 等 I/O | shared |
| 持久化 | `services/storage/` | 读写 `userData`、信封与迁移、密钥加解密 | shared |
| 内置数据 | `services/<domain>/` 下的 `snapshot*.ts`、`*Patterns*.ts`、`genreBlueprints*.ts` 等；渲染层也要展示的放 `shared/<tool>/`（如 `shared/writerSkills/`） | 大段静态表（套话库、榜单快照、题材蓝图、写作技能包） | schema |
| 外壳 | `renderer/App.tsx`、`renderer/app/` | 布局、导航、Toast、工作区状态 | hooks、components |
| 视图入口 | `components/<View>.tsx` | 只组合子组件与 Hook | 本视图目录 |
| 展示组件 | `components/<viewCamel>/<Section>.tsx` | 只收 Props 与回调，不直接调 `desktopApi` | 同目录、shared |
| 状态 Hook | `components/<viewCamel>/use<Xxx>.ts` | `useState`/`useEffect`、调用 `desktopApi`、异步四态 | hooks、shared |
| 视图纯函数 | `components/<viewCamel>/<view>Helpers.ts`、`constants.ts`、`types.ts` | 格式化、派生计算、本视图常量与类型 | shared |
| 通用组件库 | `components/ui/<Name>.tsx` | 按钮、输入框、标签页、弹窗等跨视图控件，一个文件一个组件；弹层与键盘操作用 Radix，样式只用主题色；不含业务文案，不调 `desktopApi` | 同目录、radix-ui 等界面库 |
| 测试 | `tests/`、`tests/<domain>/` | 每个领域一组 `*.test.ts` + `fixtures.ts` | 被测模块 |

- 跨视图复用的 Hook 或组件上移到 `renderer/hooks/` 或 `components/` 根下，不在多个视图目录里各留一份。
- 已有 `services/` 根下的小文件（`writerMemes.ts`、`offscreenPngRenderer.ts` 等）不足 300 行时不强行迁移；拆分超限文件时再归入对应领域目录。

- **双编译路径导入规则** `[必须]`：
  - `src/renderer` 与 `tests` 使用路径别名 `@shared/*`、`@renderer/*`（配置于 `tsconfig.json`、`vite.config.ts`、`vitest.config.ts`）。
  - `src/main` 与 `src/preload` 由 `tsconfig.main.json` 以 CommonJS 编译输出至 `dist-electron/`，**必须使用相对路径导入**（如 `../shared/ipc`），禁止在主进程源码中使用 `@shared/*` 别名。
- **契约先行与模块粒度** `[建议]`：新增跨进程功能时先更新 `src/shared/types.ts` 与 `src/shared/ipc.ts`；单函数 ≤ 60 行，复杂纯算法抽离为无 I/O 依赖的函数以便单测。
- **单文件行数上限** `[必须]`：`src/` 与 `tests/` 下每个源码文件 ≤ 300 行（`wc -l`），宜控制在 200–300 行内的高内聚模块。超出时按职责拆分：原文件路径保留为入口并继续导出原有名称（调用方无需改动），拆出的模块放入同级领域目录（如 `services/fanqie/`、`components/fanqieRadar/`、`shared/schema/`），子模块不得反向导入入口文件以免循环依赖。

---

## 3. TypeScript 编码规范

- **严格编译配置** `[必须]`：保持 `tsconfig.json` 与 `tsconfig.main.json` 中的 `strict: true`、`noUnusedLocals`、`noUnusedParameters`、`noFallthroughCasesInSwitch` 全量启用，不得以放宽配置规避报错。
- **类型安全红线** `[禁止]`：
  - 禁止显式或隐式 `any`；外部响应、JSON 解析结果、IPC 载荷与 `catch (err: unknown)` 统一使用 `unknown` 并通过类型守卫收窄。
  - 禁止无充分理由使用 `@ts-ignore`、`@ts-expect-error`、`as unknown as T` 双重断言或滥用非空断言 `!`。
- **显式导出签名** `[必须]`：所有 `export` 函数、服务方法与 IPC 处理器必须显式标注参数类型与返回类型。
- **统一错误模型 `Result<T>` 与异常收敛** `[必须]`：服务层边界与所有 IPC 响应统一返回判别联合类型，禁止跨进程抛出裸异常：

```ts
// code 为自由字符串；常用值：VALIDATION_ERROR、NETWORK_ERROR、TIMEOUT、IO_ERROR、LLM_ERROR、NOT_ELECTRON、UNKNOWN
export interface AppError {
  readonly code: string;
  readonly message: string;
  readonly retryable?: boolean;
}

export type Result<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: AppError };

export async function toSafeResult<T>(task: () => Promise<T> | T): Promise<Result<T>> {
  try {
    return { ok: true, data: await task() };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知服务异常';
    return { ok: false, error: { code: 'UNKNOWN', message, retryable: false } };
  }
}
```

- **不可变数据原则** `[必须]`：领域类型与 DTO 属性默认标注 `readonly`；禁止原地修改函数入参或 React State，使用展开语法或 `.map`/`.filter` 生成新引用。
- **命名约定** `[必须]`：

| 语法元素 | 命名风格 | 示例 |
| --- | --- | --- |
| 类型 / 接口 / React 组件 | `PascalCase` | `HotBookItem`、`FusionWorkspace.tsx` |
| 函数 / 变量 / Hook / 服务 | `camelCase` | `detectAiScore`、`useAsyncAction` |
| 常量 / IPC 频道键 | `UPPER_SNAKE_CASE` | `MAX_IMPORT_BYTES`、`IPC_CHANNELS.AI_DETECT` |
| 单元测试文件 | `<name>.test.ts` | `tests/deAiService.test.ts`、`tests/fanqie/ranking.test.ts` |
| 领域目录 / 视图目录 | `camelCase` | `services/titleCheck/`、`components/fanqieRadar/` |

---

## 4. Electron 安全与 IPC 通信规范

- **BrowserWindow 安全基线** `[必须]`：
  - 强制配置 `contextIsolation: true`、`nodeIntegration: false`、`webSecurity: true`；`[建议]` 启用 `sandbox: true`。
  - `[禁止]` 开启 `allowRunningInsecureContent`、`webSecurity: false` 或加载未信任远程页面。
  - 外链跳转（`shell.openExternal`）前必须解析 `new URL(raw)` 并校验协议仅为 `https:`。
- **频道白名单集中管理** `[必须]`：全部频道集中声明于 `src/shared/ipc.ts` 的 `IPC_CHANNELS`，采用 `领域:动作` 命名（如 `project:update`、`writer:saveChapters`、`fusion:generate`）；`DesktopApi` 接口是 `window.desktopApi` 的唯一类型定义，Preload 只暴露语义化桥接方法，`[禁止]` 暴露原始 `ipcRenderer` 或任意动态频道透传。
- **新增 IPC 调用五处同步** `[必须]`：`shared/types`（请求/响应类型）→ `shared/ipc.ts`（频道 + `DesktopApi` 方法）→ `preload/index.ts`（桥接）→ `main/ipc/channels/<domain>.ts`（`registerChannel` + `validators/<domain>.ts` 校验）→ `renderer/hooks/useDesktopApi.ts`（`FALLBACK_DESKTOP_API` 桩）。
- **薄控制层与运行时校验** `[必须]`：控制层仅负责校验 `unknown` 入参、委托 `services/` 与返回 `Result<T>`，禁止在控制层内编写业务逻辑或文件直写：

```ts
// src/main/ipc/channels/deai.ts
registerChannel<AiDetectionReport>(IPC_CHANNELS.DEAI_DETECT, async (_event, rawText, rawCustomCliches) => {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return validationError('请输入待检测的小说正文');
  }
  if (rawCustomCliches !== undefined && !isStringArray(rawCustomCliches)) {
    return validationError('自定义违禁词列表格式无效');
  }
  return toSafeResult(() => deAi.detectAiFlavor(rawText, rawCustomCliches), 'DEAI_DETECT_ERROR');
});
```

---

## 5. 业务服务层规范

### 5.1 番茄热门抓取服务
- **超时与有界重试** `[必须]`：网络抓取统一挂载 `AbortController`（单次超时 8s–12s）；仅针对网络异常、`429`、`5xx` 执行指数退避重试（最多 2 次，基础延迟 600ms）。
- **合规限频边界** `[必须]`：仅采集公开榜单与公开书目元数据；请求并发 ≤ 2、最小间隔 ≥ 500ms；`[禁止]` 绕过付费章节限制、登录态鉴权或人机验证。
- **可观测降级** `[必须]`：远端不可达或页面结构变更时平滑降级至本地缓存或内置榜单快照，结果必须携带 `source: 'live' | 'cache' | 'fallback'` 与 `fetchedAt` 时间戳供 UI 显式提示。

### 5.2 拆书与融书引擎
- **只由大模型生成内容** `[必须]`：
  - 拆书（核心卖点、金手指、主角人设、黄金三章与长线爽点节奏）与多书融合蓝图（主线、世界规则、金手指、主角人设、分章细纲与开篇样章）全部由大模型生成；本地代码只负责提供编号、权重矩阵、目标章数与分卷骨架，**严禁在未配置密钥、超时、调用异常或核心字段缺失时回退本地套路模板顶替**，必须直接返回清晰中文错误。
  - 次要可选字段（如试写开篇样章不足字数、玩梗技法列表）在大模型未提供时保持留空，不得填入固定模板句子污染后续写作提示词。
- **结构化输出契约** `[必须]`：拆书与融书结果必须映射为 `src/shared/types.ts` 严格 Schema（书名候选、融合公式、人物关系、分章细纲与钩子），便于二次编辑、对比与导出。

### 5.3 小说 AI 检测与一键去 AI 味
- **只由大模型完成** `[必须]`：检测、改写、复查都走大模型，没有本地规则兜底；未配置或调用失败时报错，正文保持原样。
- **检测报告** `[必须]`：综合得分 `aiScore`（0–100，`<35` 低、`35–64` 中、`≥65` 高）、多维指标、逐句点名（问题词、原因、改法）。作者自定义的违禁词由代码逐字查，不能漏。
- **可控改写** `[必须]`：只改点名的段落，台词原样还原，只动标点的改稿不要；改完由大模型和原文逐段比较，没变好的留用原文。满 4000 字的章不能改到 4000 字以下。
  - 输出：改写正文、前后评分、改了几段、留了几段、逐段对比及字数变化率。
  - `[建议]` 调整提示词后，用真实章节和 `DEFAULT_SAMPLE_DRAFT` 各跑一次：样稿应为高分，自然的章节应为低分。

---

## 6. React UI 与交互规范

- **组件职责与单向数据流** `[必须]`：统一采用 React 19 函数组件；状态 Hook 负责经 `useDesktopApi()` 调用主进程与维护异步状态，展示组件仅接收 Props 与事件回调，单组件文件超过 300 行须拆分为子组件、自定义 Hook 与纯函数模块；切页卸载时需忽略过期异步回调。
- **Tailwind 设计 Token** `[必须]`：样式严格复用 `tailwind.config.js` 定义的语义 Token，`[禁止]` 在 JSX 中硬编码散落的任意十六进制色值：
  - 语义 Token：`canvas`、`surface`、`panel`、`border`、`accent`（主按钮/热榜高亮）、`cyber`（AI 检测与数据指标）及重映射的 `slate-100..600`。
  - Token 解析为 `--nf-*` CSS 变量，按 `src/renderer/index.css` 中 `:root[data-theme=...]` 随主题切换，与 `THEME_PRESETS` 一一对应。
  - 字体规范：正文 `font-sans`，评分、字数、耗时等数字指标使用 `font-mono tabular-nums` 防抖动。
- **异步四态完备** `[必须]`：每个业务视图必须完整呈现：
  1. **空态（Empty）**：展示引导文案与一键填充示例/立即抓取入口。
  2. **加载态（Loading）**：禁用触发按钮防重复提交，展示阶段状态或骨架屏。
  3. **错误态（Error）**：展示友好中文原因与「重试」操作，不静默吞错。
  4. **成功态（Success）**：支持指标可视化、差异对照、一键复制与文件导出。
- **macOS 标题栏拖拽区规范** `[必须]`：配合 `titleBarStyle: 'hiddenInset'`，顶部栏左侧预留 `pl-20`（≥ 80px）避让交通灯按钮；统一使用样式工具类区分拖拽区与可交互元素：

```css
.app-drag { -webkit-app-region: drag; }
.app-no-drag { -webkit-app-region: no-drag; } /* 标题栏内所有按钮、输入框、Tab 必须挂载 */
```

- **大文本性能保障** `[建议]`：单章万字以上正文粘贴时显示实时字数与上限提醒，高开销分析或统计经由防抖或主进程异步执行，避免阻塞渲染线程。

---

## 7. 本地存储与文件安全规范

- **存储根路径与版本化** `[必须]`：应用设置、榜单缓存与融书工程统一保存在 `app.getPath('userData')` 子目录下；JSON 顶层携带 `schemaVersion` 字段，读取损坏数据时自动备份 `.corrupt` 并回退默认结构。
- **原子写入协议** `[必须]`：任何本地落盘必须遵循「建目录 -> 写同目录 `.tmp` -> `rename` 原子替换 -> 异常清理残留 `.tmp`」：

```ts
export async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmpPath, filePath);
  } catch (err: unknown) {
    await fs.rm(tmpPath, { force: true }).catch(() => undefined);
    throw err;
  }
}
```

- **密钥与日志脱敏** `[必须]`：
  - LLM API Key 优先使用 Electron `safeStorage` 加密持久化；项目导出或诊断打包时自动剥离密钥字段。
  - `[禁止]` 在控制台、本地日志文件或报错提示中输出 API Key、`Authorization` 请求头或完整用户小说正文。
- **导入导出路径校验** `[必须]`：
  - 导入稿件与导出文档必须经主进程 `dialog.showOpenDialog` / `dialog.showSaveDialog` 授权，`[禁止]` 接受渲染层传入的未授权任意路径直接读写。
  - 写入/读取前执行 `path.resolve` 路径规范化（拦截 `..` 路径穿越）、校验扩展名白名单（仅允许 `.txt`、`.md`、`.json`）并限制单文件体积（默认 ≤ 10 MB）。

---

## 8. 测试、构建与提交检查清单

- **标准工程脚本**（定义于 `package.json`）：
  - 类型检查：`npm run typecheck`（同步校验 Renderer/Tests 与 Main/Preload 双 tsconfig）
  - 单元测试：`npm run test`（Vitest 执行 `tests/**/*.test.ts`）
  - 生产构建：`npm run build`（主进程 `tsc` + 渲染层 `vite build`）
  - macOS 打包：`npm run package:mac`（经 `electron-builder` 输出 `.dmg` 与应用目录）
- **单元测试约束** `[必须]`：
  - 覆盖范围：AI 检测与去 AI 味流程（用假的大模型回复）、拆书融书与写作全链路 AI 校验与缺字段报错、本地结构骨架、IPC 入参守卫与原子存储服务。
  - 隔离性：单测严禁请求真实外网或真实 LLM 接口，统一通过依赖注入或 `vi.fn()` 覆盖正常、超时、缺字段报错与非法输入分支。
- **发布前冒烟验证** `[建议]`：
  - 未配置或断开大模型时，确认番茄热榜自动展示降级快照，而拆书、融书、写作、审稿、记账与去 AI 味全部明确提示先接入大模型，绝不静默写入本地模板内容。
  - 执行 `npm run start` 检查主进程与渲染进程控制台无未捕获异常与 CSP/安全警告。
  - 发版前执行 `npm run package:mac`，验证产物启动后 macOS 标题栏拖拽、交通灯避让及导入导出对话框正常。
- **提交信息规范** `[建议]`：采用 Conventional Commits，格式 `<type>(<scope>): <中文简述>`，如 `feat(humanizer): 增加深度网文化去AI味档位`、`fix(storage): 修复临时文件清理异常`。
- **PR / 提交前强制自查清单** `[必须]`：
  - [ ] `npm run typecheck`、`npm run test`、`npm run build` 均零错误通过。
  - [ ] 变更涉及的源码文件均 ≤ 300 行。
  - [ ] 变更中无新增 `any`、无敏感密钥/正文日志泄露、无越权 Node/IPC 暴露。
  - [ ] 新增 IPC 频道已按「五处同步」落到 types、ipc、preload、控制层与 `FALLBACK_DESKTOP_API`。
  - [ ] 新增或拆出的文件已按 §2.1 归入正确类别目录。
  - [ ] 新增业务服务均实现超时控制、可观测降级与 `Result<T>` 统一返回。
  - [ ] 新增页面严格使用 Tailwind Token，完整覆盖空态/加载态/错误态，且 macOS 标题栏拖拽区无点击失效。
  - [ ] 本地写盘全部走 `.tmp -> rename` 原子流程，导入导出均经原生对话框并校验扩展名与文件体积上限。
  - [ ] 如修改数据结构或配置格式，已同步递增 `schemaVersion` 并保留向后兼容与迁移测试。
