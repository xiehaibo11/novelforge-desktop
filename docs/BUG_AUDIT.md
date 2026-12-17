# Bug 审计清单（2026-12-16）

> 来源：5 个只读审计子代理，基于 `gov/baseline`。行号对应拆分前的文件，拆分后按函数名定位。
> 状态：2026-12-16 修复完成，58 条中 55 条已修，3 条留待决定（E5、C7、B12）。修复分支合并在 `fix/integrate`：128 个测试全过。

## 用户报告

| # | 严重度 | 问题 | 位置 | 修复方案 | 状态 |
| --- | --- | --- | --- | --- | --- |
| U1 | 高 | 蓝图开新书时，第 1 章填的是融书时生成的 `openingSample` 旧样稿，AI 不写开篇 | storage `buildChaptersFromBlueprint`（种子 content）、`launchFromBlueprint`（draftText）；WriterStudioView 蓝图同步（约 866 行）；LaunchNovelModal `autoStartWrite` 默认 false | 第 1 章只保留细纲（status `outline`、content 空），样稿只作为文风参考（fusionDna.styleSample）；新开书默认勾选自动写满第 1 章 | 已修（F1 624c29a 存储；F2 92e4f1d 立项弹窗默认自动写满） |

## D 去AI味 / LLM / 设置

| # | 严重度 | 问题 | 位置 | 修复方案 | 状态 |
| --- | --- | --- | --- | --- | --- |
| D1 | 高 | 设置页保存会把 ComfyUI 配置（含 authToken）重置为默认 | SettingsView `normalizeDraftSettings`；ipc `parseAppSettings`；storage `saveSettings` | `saveSettings` 遇到缺失的 `comfyui`/`publishing` 时沿用磁盘上的原值 | 已修 F1 |
| D2 | 高 | safeStorage 解密失败时 Key 被当成空值，再保存就会永久丢失密文 | storage `normalizeSettings`、`decryptSecretField`、`saveSettings` | 解密失败时保留原密文；`apiKey` 为空且磁盘有密文时不覆盖；UI 提示重新输入 | 已修 F1（只在密文无法解密时保留，避免清不掉 Key） |
| D3 | 高 | 去AI味等待期间切换章节，结果会被写回另一章 | DeAiLabView `handleRewrite`、`handleAdoptRewritten` | 结果记录 `sourceChapterId`，写回前校验一致 | 已修 F3 |
| D4 | 中 | 切换 LLM 预设时旧 API Key 保留，被发给新厂商 | SettingsView `handleSelectPreset` | 切到不同的非 CLI 预设时清空 apiKey | 已修 F4 |
| D5 | 中 | CLI 子进程忽略 SIGTERM 时永不结束（`child.killed` 误判），IPC 一直挂起 | llm `runCliProcess` | 用 `exitCode`/`signalCode` 判断是否已退出；SIGKILL 定时器直接 resolve | 已修 F4 |
| D6 | 中 | safeStorage 不可用时 Key 静默以明文写入 settings.json | storage `encryptOptionalSecret` | 不可加密时拒绝保存密钥并提示 | 已修 F1 |
| D7 | 中 | Codex 登录状态的正则会把 “Not logged in” 判成已登录 | llm `getCliProviderAuthStatus` | 排除 `not\s+logged in` | 已修 F4 |
| D8 | 中 | 本地改写不识别半角 `"…"` 对话，台词被改写或断句 | deAi `splitDialogueSegments` | 正则增加 `"[^"\n]+"` | 已修 F4 |
| D9 | 低 | LLM 改写只校验字数下限，超长或台词被改都会直接采用 | deAi `rewriteDeAi` LLM 分支 | 加字数上限与引号计数校验，不通过则回退本地 | 已修 F4 |
| D10 | 低 | 规则“心中不由得一沉”向旁白插入中文引号，形成伪对话 | deAi `buildNarrationRules` | 替换文本去掉引号 | 已修 F4 |
| D11 | 低 | 差异视图在单行与多行输入时切分粒度不一致，导致错位 | deAi `buildLineDiff`/`splitUnits` | 两侧使用同一种切分粒度 | 已修 F4 |
| D12 | 低 | 本地改写 `trim()` 去掉段首全角缩进 | deAi `rewriteLocally` | 只裁剪半角空白 | 已修 F4 |

## B 项目 / 工作区 / 跨书状态

共同根因：异步请求回来时不校验发起时的 `project.id`；多数写接口不带 `projectId`，后端写入「执行时的 active 书」。
统一修法：发起时记录 `originProjectId`，`await` 后若已不是当前书则丢弃结果；所有写接口都传 `projectId`（与 WriterStudioView 的 `projectIdRef` + `persistChapterList` 做法一致）。

| # | 严重度 | 问题 | 位置 | 修复方案 | 状态 |
| --- | --- | --- | --- | --- | --- |
| B1 | 高 | 去AI味改写/检测/全书扫描、标题生成的结果在切书后进入新书，写回会把 A 的正文写进 B（与 D3 同类） | DeAiLabView `handleRewrite`/`handleDetect`/`handleScanEntireBook`/`handleWriteBackChapter`；ProjectTitleView `handleGenerateTitles` | 记录 origin project.id，不一致丢弃 | 已修 F3 |
| B2 | 高 | 短剧长任务完成后，A 的分集被并入 B 并整表持久化，覆盖 B 的分集 | VideoDramaStudioView `upsertEpisodeLocal`、`handleSaveShotEdits`、`handleDeleteEpisode`；App `handleDramaEpisodesUpdated` | 仅 `ep.projectId === project.id` 时更新；保存传 `project.id` | 已修 F5 + F1 |
| B3 | 高 | `updateProject`/`saveCharacters`/`saveForeshadows`/`saveDramaEpisodes` 等不带 projectId，切书窗口内写进新书（如改掉 B 的书名） | storage 各 save 方法 + `resolveProjectFromRegistry`；调用点在 WriterStudio、PublishCenter、VideoDrama、ProjectTitle、DeAiLab | `updateProject` 加可选 `projectId`（五处同步）；所有调用点传当前 `project.id` | 已修（bdb315b 接口 + F2/F3/F5 调用点） |
| B4 | 中 | 写回成功后 `handleChaptersSaved` 不校验项目，B 的章节列表被 A 替换 | App `handleWriteBackToChapter` → `handleChaptersSaved` | origin 不一致时只提示、不替换 | 已修 F3 |
| B5 | 中 | 删除非当前书时，当前书的视图被整体重置，未保存内容丢失 | App `handleDeleteProject` → `applyNewWorkspaceSnapshot` | 删的不是当前书时只刷新 projects 列表 | 已修 F3 |
| B6 | 中 | 切书/新建/删书不受后台四幕生成约束，写作页「生成中」状态串到新书，未保存草稿被覆盖 | App `handleSwitchProject`/`handleCreateProject`/`handleDeleteProject`；WriterStudioView 重置 effect 不重置 `generatingMode` | 三个 handler 加 `writerBgStatus?.active` 守卫；切书前保存脏草稿 | 已修 F3（守卫；切书前不自动保存草稿） |
| B7 | 中 | projects.json 损坏或读取报 EACCES/EIO 时注册表退化成一本书，其他书「消失」；好文件也会被改名为 .corrupt | storage `readEnvelope`、`loadOrSeedProjectRegistry` | 只在解析或结构失败时备份，其他错误直接抛出；回退时扫描 `project-assets-*.json` 重建条目 | 已修 F1 |
| B8 | 中低 | 缺 id 的注册表条目被回退成默认书 id，两本书共享同一份 assets | storage `normalizeProject` | 无合法 id 返回 null 并过滤 | 已修 F1 |
| B9 | 低 | 目标项目已删除时保存接口静默成功，实际什么也没写 | storage `saveChapters` 等 | `!target` 时抛错 | 已修 F1 |
| B10 | 低 | ProjectTitleView 的 `useEffect([project])` 会覆盖未保存的书名/简介输入 | ProjectTitleView 表单同步 effect | 只在 `project.id`/`resetVersion` 变化时重置 | 已修 F3 |
| B11 | 低 | 生成兜底写回的「读-改-写」分两次入队，可能丢失更新 | ipc `WRITER_GENERATE` 兜底写回 | storage 增加 `updateChapter(projectId, chapterId, patchFn)`，在单个 enqueue 内完成 | 已修 F1 |
| B12 | 低 | 「替换式」立项清空短剧分集，磁盘产物变成孤儿 | storage `launchFromBlueprint` apply-current/replace | 保留 dramaEpisodes，或在确认框写明 | 不修（A3 备份可恢复） |

## E 短剧视频 / 发布中心

| # | 严重度 | 问题 | 位置 | 修复方案 | 状态 |
| --- | --- | --- | --- | --- | --- |
| E1 | 高 | 发布结束时用发布开始时的整书章节快照回写，覆盖期间的编辑；切书时写进另一本书 | publish `publishChapters`（开头取快照、末尾 `saveChapters`） | 末尾重新读取 `project.id` 的章节，只合并发布结果字段，再 `saveChapters(merged, project.id)` | 已修 F5 |
| E2 | 高 | 一键出片运行中切书，A 的分集进入 B 并被保存（同 B2） | VideoDramaStudioView `handleRunOneClick`/`handleRenderSingleShot`/`handleComposeOnly`；storage `saveDramaEpisodes` | 回调校验 `res.data.projectId`；`saveDramaEpisodes` 过滤 `ep.projectId !== target.id` | 已修 F5 + F1 |
| E3 | 中 | 渲染途中点「保存分镜」，用旧快照整表覆盖，已渲染镜头的 mediaPath 丢失，合成时变成占位图 | VideoDramaStudioView `handleSaveShotEdits` | 只提交正在编辑的那一集，走 `upsertDramaEpisode`；`busy` 时禁用保存按钮 | 已修 F5（渲染/合成中禁用保存） |
| E4 | 中 | 创作者门户白名单可被 30x 重定向和 iframe 导航绕过 | creatorPortal `ensureView`（只监听了 `will-navigate`） | 增加 `will-redirect`、`will-frame-navigate` 校验 | 已修 F5 |
| E5 | 中 | 白名单按主域后缀匹配，qq.com/taobao.com/weibo.com 等整域放行 | constants `SHARED_WECHAT_QQ_QR_DOMAINS`、`CREATOR_PLATFORMS.allowedDomains` | 收窄到具体的登录与扫码主机名 | 未修（需逐平台验证扫码登录） |
| E6 | 中 | ComfyUI 图片上传没有超时、不响应取消，流水线可能永久挂起 | comfyUi `uploadImage`；videoDrama `renderSingleShotInternal` | 传入 signal 并加超时；`/view` 下载同样处理 | 已修 F5 |
| E7 | 中 | 没有 say/ffmpeg 或 TTS 出错时静默变成无配音；缺 ffmpeg 要等全部渲染完才报错 | videoDrama `synthesizeShotAudio`、`composeEpisode`、`runOneClickWorkflow` | 降级信息经 onProgress 上报；开跑前先检查 ffmpeg | 已修 F5 |
| E8 | 中 | 分集超过 30 条时最旧的一集被静默丢弃 | storage `upsertDramaEpisode`/`saveDramaEpisodes` `.slice(0, 30)` | 去掉截断，或超限时报错提示 | 已修 F1 |
| E9 | 中 | 质检未通过（AI 味超阈值、标题未定）的章节仍可直接发布 | publish `checkChaptersQuality` vs `publishChapters`；PublishCenterView 发布按钮 | 非 bypass 时 `publishChapters` 复用质检规则 | 已修 F5 |
| E10 | 中 | Webhook/WordPress/ComfyUI 允许远程 `http://`，令牌明文传输 | publish `isValidHttpUrl`；comfyUi `normalizeComfyServerUrl` | 非 loopback 地址必须 https | 已修 F5 |
| E11 | 低 | 失败后再跑一键流水线不会跳过已完成镜头（与注释不符）；合成和单镜渲染无法取消 | videoDrama `runOneClickWorkflow`、`composeEpisode`、`renderSingleShot` | 跳过 done 且有 mediaPath 的镜头；合成接入 signal | 已修 F5 |
| E12 | 低 | 逐章发布的错误信息没有脱敏就返回渲染端 | publish `publishChapters` catch | 对 message 做 `redactSecrets` | 已修 F5 |

## C 拆书融书 / 番茄雷达 / 书名查重

| # | 严重度 | 问题 | 位置 | 修复方案 | 状态 |
| --- | --- | --- | --- | --- | --- |
| C1 | 高 | 内置快照书的 5 章伪造目录被当作真实目录写入拆书资产，融书蓝图因此只生成 5 章 | ipc `FUSION_DECONSTRUCT`、`FUSION_GENERATE` 的 missingCatalog 分支；fanqie `buildOfflineSnapshotDirectory`；FanqieBookDrawer `handleDeconstructWithDirectory` | 只在 `dir.source` 为 `live-api`/`cached` 时写入 sourceChapters | 已修 F6（旧污染数据融书时剥离） |
| C2 | 中 | 推荐搭档弹窗在父组件重渲染时重新请求，并清空用户勾选 | FusionCompanionModal `loadRecommendations` 依赖；FanqieRadarView 内联 `seedBook` | 父组件 `useMemo` seedBook；effect 只依赖 `seedBook.bookId` | 已修 F6 |
| C3 | 中 | 替换候选全部查重失败时，仍把重名书名写入蓝图，并可能被用来立项 | ipc `findVerifiedUniqueReplacement`、`FUSION_GENERATE` | 没有 unique 候选时返回 null，调用方丢弃该书名 | 已修 F6 |
| C4 | 中 | 无 book_id 的书目 fallback ID 只含频道、榜单与序号，跨分类合并时串书 | fanqie `parseBookItems`、`fetchAllPublicApis` | fallback ID 加入分类或搜索前缀 | 已修 F6 |
| C5 | 低 | 快照降级回退到其他榜单的书目时，被标成当前榜单 | fanqie `getSnapshotBooks` | 不覆盖 rankType，回退书目单独标注 | 已修 F6 |
| C6 | 低 | 融书时 `getLlmConfig()` 在 try 之外，读取失败时不回退本地 | fusion `generateFusion` | 移入 try，失败按未配置处理 | 已修 F6 |
| C7 | 低 | 书名查重的本地库默认排除当前工程 | main index `getKnownLocalTitles()` 默认参数 | 视产品意图传 true，或加注释说明 | 未修（产品意图待确认） |
| C8 | 低 | 书名替换逐个候选串行查重，最坏要等数分钟 | ipc `findVerifiedUniqueReplacement` | 每轮用 `checkTitlesBatch` 批量查重，找到 unique 即停 | 已修 F6 |
| C9 | 低 | 推荐搭档批量拆书时单本失败被静默丢弃 | FusionCompanionModal `handleConfirm` | 收集失败书名并汇总提示 | 已修 F6 |

## A 写作链路

| # | 严重度 | 问题 | 位置 | 修复方案 | 状态 |
| --- | --- | --- | --- | --- | --- |
| A1 | 高 | 「四幕写满」「按细纲扩写」在章节已有正文时整章覆盖，无确认，主进程已先落盘 | WriterStudioView `handleGenerate` expand 分支；ipc `WRITER_GENERATE` 兜底落盘 | 已有正文时先确认覆盖；主进程兜底不覆盖非空正文（除非显式确认） | 已修 F2（两步确认） |
| A2 | 高 | 主编精修、拆解分场、同步账本期间在编辑器里的输入，请求返回后被点击时的快照覆盖 | WriterStudioView `handleReviseByReview`、`handlePlanSceneBeats`、`handleExtractLedger` | 保存前取最新草稿，只替换变更字段；或请求期间禁用编辑器 | 已修 F2 |
| A3 | 高 | 蓝图立项默认「替换」模式，清空旧书全部章节、角色、伏笔、账本、短剧，无二次确认 | LaunchNovelModal 默认 `chapterMergeMode='replace'`；storage `launchFromBlueprint` | replace 且旧书有正文时二次确认；覆盖前把旧 assets 写到 `.bak` | 已修（F1 备份 + F2 弹窗确认 + d477bde 融书台接线） |
| A4 | 中 | 后台写作时切书/新建/删书不受限，UI 状态错位（同 B6） | App 三个 handler | 与 B6 合并 | 已修（同 B6） |
| A5 | 中 | 目标字数按钮只改本地状态，切书后串到另一本书 | WriterStudioView 目标字数按钮与 preferred 同步 effect | project.id 变化时重置为项目目标字数，或改选项时写回项目 | 已修 F2 |
| A6 | 中 | 目标 2200–2999 字时四幕 expand 只生成约 34% | writer `buildActPlan` `<3000` 分支 `ratio: 0.34` | 改为 `ratio: 1`，补一条测试 | 已修 F2 |
| A7 | 中 | 切章（含「写下一章」）时保存失败仍然切章，未保存草稿丢失 | WriterStudioView `handleSwitchChapter` | `persistChapterList` 返回失败时不切章 | 已修 F2 |
| A8 | 低 | 「一键补满」标签字数与实际请求量不符（下限 800 字） | WriterStudioView `handleGenerate` `requestedWords` | 剩余不足时不强制 800 下限 | 已修 F2 |
| A9 | 低 | append 模式用新蓝图覆盖项目前提和样稿，并残留旧 sourceBookIds | storage `launchFromBlueprint` apply-current | append 保留 current 的 premise/draftText；无新来源时清空 sourceBookIds | 已修 F1 |
| A10 | 低 | 账本防抖被 storyLedger 同步 effect 清掉，保存图标可能一直转 | WriterStudioView `[storyLedger]` effect | 清 timer 时同时 `setSavingLedger(false)` | 已修 F2 |
| A11 | 低 | 超长章精修第二段失败时丢弃已成功的第一段，整章回退本地 | writer `reviseChapterByReview` | 第二段失败只回退后半段并给 warning | 已修 F2 |
| A12 | 低 | `cleanChapterChunk` 首行正则可能误删以「第二段路…」开头的正文 | writer `cleanChapterChunk` | 只删整行像标题的短行 | 已修 F2 |
