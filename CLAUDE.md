# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

穿书热更工坊 / NovelForge Desktop — a macOS Electron app for Chinese web-novel authors: Fanqie (番茄) ranking scraping, book deconstruction + multi-book fusion (拆书融书), AI-flavor detection and de-AI rewriting (去AI味), a chapter writer studio, and title uniqueness checks. UI text, error messages and comments are in Chinese; keep that convention.

## Commands

```bash
npm run dev          # Vite (port 5173, strict) + tsc main/preload + Electron with ELECTRON_DEV=1
npm run typecheck    # checks BOTH tsconfigs (renderer/shared/tests and main/preload/shared)
npm test             # vitest run, tests/**/*.test.ts, node environment
npx vitest run tests/deAiService.test.ts            # single file
npx vitest run tests/deAiService.test.ts -t "name"  # single test by name
npm run build        # tsc -> dist-electron/, vite build -> dist/
npm run start        # build + launch the production bundle
npm run package:mac  # electron-builder -> dmg + .app
```

- The Electron scripts run `env -u ELECTRON_RUN_AS_NODE`. VS Code and Claude Code terminals set that variable, and Electron then starts as plain Node. Launch Electron by hand the same way.
- Headless smoke check (after `npm run build`): `NOVELFORGE_SMOKE_TEST=1 env -u ELECTRON_RUN_AS_NODE npx electron .` prints `[SMOKE_OK]` or `[SMOKE_FAIL]` and exits 0 or 1. It checks that the renderer mounted and that `window.desktopApi` exists.
- Gate before finishing a change: `npm run typecheck && npm test && npm run build`.

## Architecture

The layers depend in one direction only: Renderer → Preload → Main → Shared.

- **`src/shared/`** holds pure types (`types.ts`), the IPC contract (`ipc.ts`: `IPC_CHANNELS` + the `DesktopApi` interface) and constants (`constants.ts`: `DEFAULT_SETTINGS`, `THEME_PRESETS`, etc.). It must not import `electron`, `node:*` or the DOM.
- **`src/main/`** is compiled by `tsconfig.main.json` to CommonJS in `dist-electron/`. **Main and preload must import with relative paths (`../shared/ipc`). Never use the `@shared/*` alias there.** The alias is only for the renderer and tests (configured in `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`).
  - `index.ts` builds every service on `app.whenReady()`, injects them into `registerIpcHandlers`, creates the window and sets the production CSP. The main window uses `sandbox: false` because the tsc-compiled preload calls `require('../shared/ipc')`.
  - `ipcHandlers.ts` is the thin controller layer. Every channel goes through `registerChannel<T>()`, which validates `unknown` args with hand-written type guards, delegates to a service and returns `Result<T>` (wrap the call in `toSafeResult`). Native open/save dialogs, file-extension allowlists, the 10 MB limit and `shell.openExternal` checks also live here.
  - `services/` holds the domain logic, one class per domain:
    - Services that use an LLM (`FusionService`, `DeAiService`, `WriterService`) take a `() => Promise<LlmConfig>` getter, so new settings apply without a restart.
    - Each LLM feature has a local rule-based path that works offline. `llmClient.ts` (`isLlmConfigured`, `callLlmChat`, `extractJsonFromLlmResponse`) calls an OpenAI-compatible `/chat/completions` endpoint and redacts the API key from errors. Unconfigured or failing LLM calls must fall back to the local path.
    - `WriterService` reuses `DeAiService`.
    - `FanqieService` rate-limits, retries, caches and falls back to built-in snapshots. Results carry `source`/`fetchedAt`. It also decodes Fanqie's private-use-area glyph obfuscation.
    - Directory fetches go through `ReaderViewService.fetchWithSession`, which reuses the logged-in `persist:fanqie-reader` session from the embedded `WebContentsView` reader (limited to Fanqie domains).
    - `TitleCheckService` matches titles against local project titles and the Fanqie search API.
  - `StorageService` keeps data in `userData/novelforge-data/`. Each JSON file (`settings.json`, `project.json`, `projects.json`, `deconstructed-books.json`, `fusion-history.json`) is an envelope `{ schemaVersion, data }` written with `writeJsonAtomic` (write `.tmp`, then rename). Corrupt files are backed up as `.corrupt.<ts>` and replaced with defaults. The API key is encrypted with Electron `safeStorage` through the injected `SecretCipher`.
- **`src/preload/index.ts`** exposes one typed object as `window.desktopApi` (not `window.novelforge` as the standards doc says). It never exposes raw `ipcRenderer`.
- **`src/renderer/`** uses React 19 + Tailwind. `App.tsx` owns the workspace/project state and the `NavTab` switch (`project | fanqie | fusion | writer | deai | settings`). Each tab is a large view component in `components/`. Components get the bridge through `useDesktopApi()`/`getDesktopApi()`, which return a `NOT_ELECTRON` fallback when running outside Electron.

### Adding an IPC call touches five places

1. `src/shared/types.ts`: request/response types
2. `src/shared/ipc.ts`: an `IPC_CHANNELS` entry (`domain:action`) and a `DesktopApi` method
3. `src/preload/index.ts`: the bridge method
4. `src/main/ipcHandlers.ts`: `registerChannel` with input validation
5. `src/renderer/hooks/useDesktopApi.ts`: the `FALLBACK_DESKTOP_API` stub (typecheck fails without it)

## Conventions

`docs/CODING_STANDARDS.md` (Chinese) is the project rulebook: strict TS with no `any`, `unknown` plus type guards at every boundary, explicit return types on exports, `readonly` DTOs, no in-place mutation, atomic writes only, no logging of API keys or novel text, and async views that show empty/loading/error/success states. Parts of it have drifted from the code. Where they disagree, follow the code:

- `AppError.code` is a free-form `string` (for example `VALIDATION_ERROR`, `NOT_ELECTRON`), not the closed union shown in the doc.
- Services are `deAiService.ts`, `writerService.ts`, `titleCheckService.ts` and `readerViewService.ts`. `aiDetector.ts` and `humanizer.ts` do not exist.
- Colors are theme tokens (`canvas`, `surface`, `panel`, `border`, `accent`, `cyber`, and a remapped `slate-100..600`). They resolve to CSS variables (`--nf-*`) per `:root[data-theme=...]` in `src/renderer/index.css`, which match `THEME_PRESETS`. Don't hard-code hex colors in JSX.
- The macOS title bar uses `hiddenInset`. Drag regions use `.app-drag`, and interactive elements inside them need `.app-no-drag`.

Tests must never hit the real network or a real LLM. Stub `fetch` with `vi.stubGlobal('fetch', ...)`, or inject through constructor options such as `FanqieServiceOptions.directoryFetcher`. Pass an unconfigured `LlmConfig` getter to exercise the local fallback paths. Tests import main-process code by relative path (`../src/main/services/...`) and shared code through `@shared/*`.
