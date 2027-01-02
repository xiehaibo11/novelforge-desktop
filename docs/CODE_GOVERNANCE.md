# 代码治理：单文件 ≤ 300 行

> 当前开发、升级和更新统一使用 **Tauri 1.0.47** 及后续桌面端版本，禁止使用 Electron。下文的 2026 年拆分记录保留作历史参考，当前工作区与交付命令见[开发约定](../AGENTS.md)。

> 依据：`docs/CODING_STANDARDS.md` §2「单文件行数上限」与 §2.1「代码类别分类」。
> `src/`、`tests/`、`src-tauri/src/` 下每个源码文件不超过 300 行（`wc -l`）。拆分时保留原有行为与导入路径。

## 1. 基线

- 分支 `gov/baseline`：`main`（6b91eb9）+ 2026-12-16 工作区全部未提交改动的快照。快照时 `npm run typecheck` 通过、`vitest` 12 个文件 67 个用例全过。
- 超限文件 37 个，合计约 45,000 行（不含 `node_modules`）。
- 旧拆分：分支 `integrate-split` 基于 6b91eb9 拆过一轮，但之后工作区又新增约 13,000 行改动，大部分已过期。它的目录结构就是 §2.1 的类别分类，本轮沿用。

## 2. 处置方式

| 处置 | 含义 | 做法 |
| --- | --- | --- |
| **采用** | 文件自 6b91eb9 起未改 | 直接取 `integrate-split` 中该文件的入口与子模块 |
| **移植** | 改动小（约 ≤ 200 行） | 取 `integrate-split` 的拆分结果，再把 `git diff 6b91eb9 gov/baseline -- <文件>` 的改动落到对应子模块 |
| **重拆** | 改动大或新文件 | 以当前版本为准重新拆分；有旧拆分时沿用其模块划分与命名 |

移植不顺（冲突多、改动散）时可改为重拆，结果一致即可。

## 3. 批次

每批由一个子代理在独立 worktree（`.claude/worktrees/gov-<批次>`，分支 `gov/<批次>`，基于 `gov/baseline`）完成。各批文件互不重叠。

| 批次 | 类别 | 文件（行数 · 处置） | 目标目录 |
| --- | --- | --- | --- |
| **M1** 契约与控制层 | 契约类型、默认值、控制层、装配 | `shared/types.ts`（1115 · 重拆）、`shared/constants.ts`（674 · 重拆）、`main/ipcHandlers.ts`（3249 · 重拆）、`main/index.ts`（452 · 移植） | `shared/schema/`、`shared/defaults/`、`main/ipc/{validators,channels}/`、`main/app/` |
| **M2** 存储与 LLM | 持久化、外部适配器 | `services/storageService.ts`（2504 · 重拆）、`services/llmClient.ts`（1679 · 重拆）、`tests/llmClient.test.ts`（326 · 重拆） | `services/storage/`、`services/llm/`、`tests/llm/` |
| **M3** 文本分析服务 | 领域逻辑、内置数据 | `services/deAiService.ts`（2193 · 移植/重拆）、`tests/deAiService.test.ts`（332 · 重拆）、`services/titleCheckService.ts`（715 · 移植）、`services/fanqieService.ts` + `tests/fanqieService.test.ts`（2146 + 760 · 采用）、`services/fusion/{fusionService,titleContext,extendedChapters}.ts`（372/323/573 · 重拆） | `services/deAi/`、`tests/deAi/`、`services/titleCheck/`、`services/fanqie/`、`tests/fanqie/`、`services/fusion/` |
| **M4** 写作服务 | 领域逻辑 | `services/writerService.ts`（1514 · 重拆）、`services/writerQualityHelpers.ts`（975 · 重拆）、`tests/writerService.test.ts`（846 · 重拆） | `services/writer/`、`tests/writer/` |
| **M5** 视频短剧与发布服务 | 领域逻辑、外部适配器 | `services/videoDramaService.ts`（1033）、`services/dramaStoryboardService.ts`（543）、`services/comfyUiClient.ts`（536）、`shared/comfyuiPresets.ts`（727）、`services/publishService.ts`（798）、`services/creatorPortalService.ts`（308）、`tests/videoDramaService.test.ts`（399），均重拆 | `services/videoDrama/`、`services/publish/`、`shared/comfyui/`、`tests/videoDrama/` |
| **R1** 写作工作室 UI | 视图 | `WriterStudioView.tsx`（3095 · 重拆）、`WriterQualityPanels.tsx`（577 · 重拆）、`LaunchNovelModal.tsx`（404 · 重拆） | `components/writerStudio/`、`components/launchNovel/` |
| **R2** 融书与选题 UI | 视图 | `FusionStudioView.tsx`（2693 · 重拆）、`FusionCompanionModal.tsx`（549 · 采用）、`ProjectTitleView.tsx`（1026 · 移植） | `components/fusionStudio/`、`components/fusionCompanion/`、`components/projectTitle/` |
| **R3** 番茄与设置 UI | 视图 | `FanqieRadarView.tsx`（2257 · 移植）、`FanqieBookDrawer.tsx`（1551 · 移植/重拆）、`SettingsView.tsx`（1402 · 移植） | `components/fanqieRadar/`、`components/fanqieBookDrawer/`、`components/settings/` |
| **R4** 视频与发布 UI | 视图 | `VideoDramaStudioView.tsx`（2032 · 重拆）、`PublishCenterView.tsx`（1936 · 重拆） | `components/videoDramaStudio/`、`components/publishCenter/` |
| **R5** 外壳与去 AI 味 UI | 外壳、视图 | `renderer/App.tsx`（1748 · 重拆）、`DeAiLabView.tsx`（1561 · 移植） | `renderer/app/`、`components/deAiLab/` |

## 4. 拆分规则

1. **入口不动**：原文件路径保留为入口，继续导出原有名称（含默认导出）；调用方与测试的 import 一律不改。
2. **单向依赖**：子模块不得导入自己的入口文件；同领域子模块之间不得循环导入。
3. **只搬不改**：不改逻辑、文案、类型签名、IPC 频道名与默认值；不顺手修 bug、不重命名公开 API。发现问题记入交付说明。
4. **类拆分**：超限的服务类保留类外壳与公开方法签名，方法体委托给同领域的函数模块，依赖（`getLlmConfig`、`storage` 等）以参数显式传入。
5. **组件拆分**：视图入口只组合；JSX 区块拆成只收 Props 的展示组件；成组的 `useState`/`useEffect`/异步动作拆成 `use<Xxx>.ts`，返回原有变量名；纯函数与常量放 `<view>Helpers.ts`/`constants.ts`。不改渲染顺序、条件分支与副作用依赖数组。
6. **测试拆分**：按主题拆到 `tests/<domain>/<topic>.test.ts`，共享夹具放 `fixtures.ts`，删除原超限测试文件；用例数只增不减。
7. **业务核心与 preload 用相对路径**，渲染层与测试可用 `@shared/*`。
8. **只动本批文件**：不在本批目标目录之外新建共享文件；跨视图可复用的部分先就地放置，在交付说明里标注，由整合阶段统一上移。

## 5. 验收

在 Tauri 工作区执行以下检查。

```bash
npm run typecheck && npm test && cargo test --manifest-path src-tauri/Cargo.toml
npm run build:renderer && npm run smoke
find src tests src-tauri/src \( -name '*.ts' -o -name '*.tsx' -o -name '*.rs' \) -print0 | xargs -0 wc -l | awk '$1>300 && $2!="total"'
```

发布时用 `npm run package:tauri` 打包，按[工程规范](CODING_STANDARDS.md)核对版本和产物。

## 6. 进度（2026-12-16 完成）

| 批次 | 状态 | 提交 | 备注 |
| --- | --- | --- | --- |
| M1 | 完成 | 5440436 | types → schema/（15 个文件），constants → defaults/（10），ipcHandlers → ipc/（34），index → app/；消除 project↔writer 类型循环 |
| M2 | 完成 | 66d1608 | storage/（20 个文件），llm/（15），tests/llm/ |
| M3 | 完成 | 6005870 | fanqie 采用旧拆分；deAi/、titleCheck/、fusion 残留重拆；tests/fanqie/、tests/deAi/ |
| M4 | 完成 | 8f8299f | writer/（22 个文件），tests/writer/ |
| M5 | 完成 | b816ef1 | videoDrama/、publish/、shared/comfyui/、tests/videoDrama/；creatorPortal 的类本体仍在入口（260 行） |
| R1 | 完成 | 28f5fc5 | writerStudio/（28 个文件，含质量面板），launchNovel/（8） |
| R2 | 完成 | 10599a0 | fusionStudio/（28 个文件），fusionCompanion/ 采用旧拆分，projectTitle/ 移植；effect 注册顺序有调整，需要手测 |
| R3 | 完成 | f06f3d8 | fanqieRadar/（23 个文件），fanqieBookDrawer/（19），settings/（15） |
| R4 | 完成 | 5b9c36e | videoDramaStudio/（29 个文件），publishCenter/（25） |
| R5 | 完成 | 6ff53f5 | renderer/app/（23 个文件），deAiLab/ 移植 |

整合分支 `gov/integrate`：typecheck 通过，vitest 29 个文件 67 个用例全过，build 通过，`[SMOKE_OK]`，`src/`、`tests/` 下没有超过 300 行的文件。

### 遗留（可后续整理）
- 重复件待上移：`countWords`（writerStudio 与 publishCenter）、`isMountedRef`/`useMountedRef`（多个视图）、`DeconstructTarget` 类型（fanqieRadar 与 fanqieBookDrawer）、LLM 就绪判断（app/appHelpers 与 settings）。
- `WriterStudioView` 的编辑器面板约 100 个 props 透传，可以按领域分组。
- 渲染层没有单测，本轮只验证了挂载；融书台、选题页、写作台建议手测一遍。
