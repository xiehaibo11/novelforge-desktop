# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

穿书热更工坊 / NovelForge Desktop — a macOS Electron app for Chinese web-novel authors: AI project-setup chat (作品设定), Fanqie (番茄) ranking scraping & in-app reader, book deconstruction + multi-book fusion (拆书融书), 4-act 4000-word chapter writer studio, AI-flavor detection & de-AI rewriting (去AI味), title uniqueness checks, novel-to-short-drama video (视频短剧), and serialization & publishing center (连载与发布中心). UI text, error messages and comments are in Chinese; keep that convention.

## Commands

```bash
npm run dev          # Vite (port 5173, strict) + tsc main/preload + Electron with ELECTRON_DEV=1
npm run typecheck    # checks BOTH tsconfigs (renderer/shared/tests and main/preload/shared)
npm test             # vitest run, tests/**/*.test.ts, node environment
npx vitest run tests/deAi/detect.test.ts            # single file
npx vitest run tests/deAi/detect.test.ts -t "name"  # single test by name
npx vitest run tests/writer                         # one domain
npm run build        # tsc -> dist-electron/, vite build -> dist/
npm run start        # build + launch the production bundle
npm run package:mac  # electron-builder -> release/ (dmg + .app), ad-hoc signed; keep mac.identity null, or it signs with whatever personal certificate is in the keychain
```

- The Electron scripts run `env -u ELECTRON_RUN_AS_NODE`. VS Code and Claude Code terminals set that variable, and Electron then starts as plain Node. Launch Electron by hand the same way.
- Headless smoke check (after `npm run build`): `NOVELFORGE_SMOKE_TEST=1 env -u ELECTRON_RUN_AS_NODE npx electron .` prints `[SMOKE_OK]` or `[SMOKE_FAIL]` and exits 0 or 1. It checks that the renderer mounted and that `window.desktopApi` exists.
- Gate before finishing a change: `npm run typecheck && npm test && npm run build`.

## Architecture

The layers depend in one direction only: Renderer → Preload → Main → Shared.

- **`src/shared/`** holds pure types (`types.ts`, a barrel over `schema/<domain>.ts`), the IPC contract (`ipc.ts`: `IPC_CHANNELS` + the `DesktopApi` interface) and constants (`constants.ts`, a barrel over `defaults/<domain>.ts`: `DEFAULT_SETTINGS`, `THEME_PRESETS`, etc.). It must not import `electron`, `node:*` or the DOM.
- **`src/main/`** is compiled by `tsconfig.main.json` to CommonJS in `dist-electron/`. **Main and preload must import with relative paths (`../shared/ipc`). Never use the `@shared/*` alias there.** The alias is only for the renderer and tests (configured in `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`).
  - `index.ts` builds every service on `app.whenReady()` and injects them into `registerIpcHandlers`. Window creation, the production CSP, the menu, the media protocol and the smoke test live in `app/`. The main window uses `sandbox: false` because the tsc-compiled preload calls `require('../shared/ipc')`.
  - `ipcHandlers.ts` is the entry of the thin controller layer in `ipc/`: it calls one `registerXxxChannels(deps)` per domain in `ipc/channels/<domain>.ts`. Every channel goes through `registerChannel<T>()`, validates `unknown` args with the guards in `ipc/validators/<domain>.ts`, delegates to a service and returns `Result<T>` (wrap the call in `toSafeResult`). Native open/save dialogs, file-extension allowlists, the 10 MB limit and `shell.openExternal` checks live in `ipc/` too.
  - `services/` holds the domain logic, one class per domain. Each `<domain>Service.ts` (and `llmClient.ts`) is an entry that keeps the public names; the code lives in `services/<domain>/` (`fanqie/ fusion/ deAi/ titleCheck/ llm/ storage/ writer/ projectAgent/ videoDrama/ publish/`), where class methods delegate to functions that take their dependencies explicitly:
    - Services that use an LLM (`FusionService`, `DeAiService`, `WriterService`, `VideoDramaService`) take a `() => Promise<LlmConfig>` getter, so new settings apply without a restart. `ProjectAgentService` reads settings from `StorageService` on each turn.
    - Each LLM feature has a local rule-based path that works offline. `llmClient.ts` (`isLlmConfigured`, `callLlmChat`, `streamLlmChat`, `extractJsonFromLlmResponse`, `getCliProviderAuthStatus`, `loginCliProvider`, `logoutCliProvider`) supports OpenAI-compatible `/chat/completions`, native Google Gemini & Anthropic Messages APIs, plus official membership CLI OAuth (`openai-oauth` Codex, `claude-code` Claude, `gemini-oauth` Gemini through the `agy` CLI, or the legacy `gemini` CLI if `agy` is missing; Google retires `agy` model names without notice, so never hard-code one as a default or fallback: use `auto`). No provider's model names are hard-coded: every preset defaults to `auto`, `llm/modelCatalog.ts` asks the vendor for its live list (`/models`, `agy models`, Codex's `models_cache.json`) and picks the newest model in the preset's `autoLines`, `llm/modelFollow.ts` swaps a retired model for its successor and retries, and `llm/paramCompat.ts` drops request parameters a new model rejects. Calls come with task-aware timeouts and Electron `net.fetch` proxy inheritance via `httpFetch.ts`. Unconfigured or failing LLM calls must fall back to the local path. The configured-or-not rule lives only in `src/shared/llmReady.ts`, shared by main and renderer.
    - `WriterService` reuses `DeAiService` and generates 4000-word chapters via a 4-act relay pipeline with live `writer:progress` IPC updates and next-chapter outline planning. The `writer:generate` handler also saves the result itself, under the project ID captured when the job started, so switching books mid-generation can't write into the wrong one. 「写下一章」 runs without a confirmation dialog: it syncs the ledger, plans an untitled chapter (`planBlankChapter.ts`), then writes. In this automatic path a configured LLM that fails is an error (`requireLlm`), not a fallback to the local template, so boilerplate never lands in the book unseen. `continuityRules.ts` is the shared self-check injected into the outline, scene-beat and chapter prompts. The per-book writing skill pack (`src/shared/writerSkills/`, distilled from Fanqie's 作家课堂, toggled in the bible pane's 技能 tab, saved as `NovelProject.writerSkillIds`) is injected by `writer/skillBlock.ts` into the writer, fusion and de-AI prompts. User-defined skills and globally disabled ones live in `AppSettings.skills`. `skillBlock.ts` caches them in a module variable, so any code that saves settings must call `syncMainSkillSettings()` afterwards.
    - `ProjectAgentService` runs the streaming 作品设定 chat. `projectAgent/agentLoop.ts` allows at most 2 tool rounds per message. Tools are not provider-native function calls: the model writes `<tool_call>` JSON in its text, and `toolProtocol.ts` parses it and hides it from the visible stream, so every provider works, including the CLIs. Events go out on `projectChat:stream`, tagged with `requestId`. Without an LLM, or if it fails before any visible text, `localWizard.ts` answers instead, using the per-genre templates in `localWizardKits.ts`. A new tool needs its name in `ProjectAgentToolName` and `PROJECT_AGENT_TOOLS_SET`, a case in both `executeProjectAgentTool` and `describeToolStart`, and a line in `systemPrompt.ts`.
    - `FanqieService` rate-limits, retries, caches and falls back to built-in snapshots. Results carry `source`/`fetchedAt`. It also decodes Fanqie's private-use-area glyph obfuscation.
    - Directory fetches go through `ReaderViewService.fetchWithSession`, which reuses the logged-in `persist:fanqie-reader` session from the embedded `WebContentsView` reader (limited to Fanqie domains).
    - `CreatorPortalService` manages a separate sandboxed `WebContentsView` (`persist:creator-portal`) limited to official HTTPS creator portal domains (Fanqie / Qidian / Qimao / Zongheng / Faloo). `PublishService` handles pre-publish quality gates, formatting via `src/shared/textFormat.ts`, bundle exports, and open-standard Webhook / WordPress REST / GitHub Contents publishing.
    - `VideoDramaService` turns chapters into storyboards (`dramaStoryboardService.ts`), then renders shots with one of two `DramaRenderEngine`s: `comfyui` (`comfyUiClient.ts` + workflow presets in `src/shared/comfyuiPresets.ts`) or `local-storyboard` (HTML rendered to PNG offscreen in Chromium, `offscreenPngRenderer.ts`, injected as `htmlToPng`). Composing the episode shells out to the system `ffmpeg`/`say` when they are installed and reports progress over IPC.
    - `TitleCheckService` matches titles against local project titles, Fanqie, Zongheng, Baike, and web index sources.
  - `StorageService` keeps data in `userData/novelforge-data/`. Shared files are `settings.json`, `project.json` (active book), `projects.json` (registry), `deconstructed-books.json` and `fusion-history.json`. Each book also has `project-assets-<id>.json` (chapters, characters, foreshadows, story ledger, drama episodes) and `project-chat-<id>.json`. Every file is an envelope `{ schemaVersion, updatedAt, data }` written with `writeJsonAtomic` (write `.tmp`, fsync, then rename). Public methods run one at a time through `enqueue`, so code inside `storage/` must call the `*Ops` functions directly: awaiting a public method from inside a queued task deadlocks. Corrupt files are backed up as `.corrupt.<ts>` and replaced with defaults. LLM and publishing secrets are encrypted with Electron `safeStorage` through the injected `SecretCipher`.
- **`src/preload/index.ts`** exposes one typed object as `window.desktopApi`. It never exposes raw `ipcRenderer`.
- **`src/renderer/`** uses React 19 + Tailwind. `App.tsx` composes the shell in `app/` (title bar, sidebar, toasts, workspace hooks, `TabContent` with the lazy-loaded `NavTab` views `project | fanqie | fusion | writer | deai | video | publish | settings`). Each view `components/<View>.tsx` is an entry over `components/<viewCamel>/` (presentational sections, `use<Xxx>.ts` state hooks, helpers). Components get the bridge through `useDesktopApi()`/`getDesktopApi()`, which return a `NOT_ELECTRON` fallback when running outside Electron.

### Adding an IPC call touches five places

1. `src/shared/schema/<domain>.ts`: request/response types (re-exported by `types.ts`)
2. `src/shared/ipc.ts`: an `IPC_CHANNELS` entry (`domain:action`) and a `DesktopApi` method
3. `src/preload/index.ts`: the bridge method
4. `src/main/ipc/channels/<domain>.ts`: `registerChannel`, with input validation in `ipc/validators/<domain>.ts`
5. `src/renderer/hooks/useDesktopApi.ts`: the `FALLBACK_DESKTOP_API` stub (typecheck fails without it)

Main → renderer events (`writer:progress`, `video:progress`, `projectChat:stream`) are sent with `webContents.send` and exposed as `onXxx(listener)`, which returns an unsubscribe function.

## Conventions

`docs/CODING_STANDARDS.md` (Chinese) is the project rulebook: strict TS with no `any`, `unknown` plus type guards at every boundary, explicit return types on exports, `readonly` DTOs, no in-place mutation, atomic writes only, no logging of API keys or novel text, and async views that show empty/loading/error/success states. Where it disagrees with the code, follow the code. `docs/CODE_GOVERNANCE.md` and `docs/BUG_AUDIT.md` are records of the December 2026 split and bug fixes. Locations in the audit predate the split, so search by function name.

- Every file in `src/` and `tests/` must be ≤ 300 lines (`wc -l`); §2.1 of the doc says which category directory new code belongs in. When a file outgrows the limit, keep its path as an entry that re-exports the old names and move the code into the domain directory. A submodule must never import its own entry file.
- `.claude/worktrees/` holds old full checkouts of this repo (gitignored). Exclude it when searching from the root with `grep -r` or `find`, and don't edit files there by mistake.
- For writing or reviewing novel text (not code), use the project skill `.claude/skills/fanqie-writing/`. Its `select.ts` reads the skill pack in `src/shared/writerSkills/`, so keep it working when that API changes.
- Colors are theme tokens (`canvas`, `surface`, `panel`, `border`, `accent`, `cyber`, and a remapped `slate-100..600`). They resolve to CSS variables (`--nf-*`) per `:root[data-theme=...]` in `src/renderer/index.css`, which match `THEME_PRESETS`. Don't hard-code hex colors in JSX.
- The macOS title bar uses `hiddenInset`. Drag regions use `.app-drag`, and interactive elements inside them need `.app-no-drag`.

Tests must never hit the real network or a real LLM. Stub `fetch` with `vi.stubGlobal('fetch', ...)`, or inject through constructor options such as `FanqieServiceOptions.directoryFetcher`. Pass an unconfigured `LlmConfig` getter to exercise the local fallback paths. Small test files sit in `tests/`; split ones live in `tests/<domain>/<topic>.test.ts` with a shared `fixtures.ts`. Tests import main-process code by relative path (`../../src/main/services/...`) and shared code through `@shared/*`.
