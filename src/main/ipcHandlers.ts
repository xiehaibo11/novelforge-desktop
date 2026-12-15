import fs from 'node:fs/promises';
import path from 'node:path';
import { BrowserWindow, dialog, ipcMain, shell } from 'electron';
import type { IpcMainInvokeEvent, OpenDialogOptions, SaveDialogOptions } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import type { IpcChannel } from '../shared/ipc';
import type {
  AccentColorId,
  AiDetectionReport,
  AppSettings,
  AppThemeId,
  AppearanceConfig,
  ChapterAiSummary,
  ChapterGenerateRequest,
  ChapterGenerateResponse,
  ChapterItem,
  ChapterStatus,
  CharacterCard,
  CharacterRole,
  CliAuthProvider,
  CliProviderAuthStatus,
  ContinuationDirection,
  CreateProjectRequest,
  DeAiGenreProfile,
  DeAiIntensity,
  DeAiOptions,
  DeAiResult,
  DeconstructRequest,
  DeconstructedBook,
  ExportFileRequest,
  FanqieApiMode,
  FanqieAuthSessionStatus,
  FanqieBatchRequest,
  FanqieBatchResponse,
  FanqieBookDirectoryResponse,
  FanqieChannel,
  FanqieFetchRequest,
  FanqieFetchResponse,
  FanqieRankType,
  ForeshadowItem,
  ForeshadowStatus,
  FusionBlueprint,
  FusionElementMapping,
  FusionGenreFocus,
  FusionRecommendRequest,
  FusionRecommendResponse,
  FusionRequest,
  ImportTextResult,
  LlmProviderPreset,
  NovelProject,
  OpenReaderRequest,
  ReaderBounds,
  Result,
  TargetPlatform,
  TitleGenerateRequest,
  TitleIdea,
  TitleReplaceRequest,
  TitleReplaceResponse,
  TitleUniquenessReport,
  WorkspaceState,
} from '../shared/types';
import type { DeAiService } from './services/deAiService';
import type { FanqieService } from './services/fanqieService';
import type { FusionService } from './services/fusionService';
import {
  getCliProviderAuthStatus,
  isCliAuthPreset,
  loginCliProvider,
  logoutCliProvider,
  testLlmConfig,
} from './services/llmClient';
import type { ReaderViewService } from './services/readerViewService';
import type { StorageService } from './services/storageService';
import type { TitleCheckService } from './services/titleCheckService';
import type { WriterService } from './services/writerService';

const MAX_TEXT_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMPORT_EXTENSIONS = new Set<string>(['.txt', '.md', '.json']);
const ALLOWED_EXPORT_EXTENSIONS = new Set<string>(['.txt', '.md', '.json', '.csv']);
const TARGET_PLATFORMS = new Set<TargetPlatform>(['fanqie', 'qidian', 'feilu', 'custom']);
const FANQIE_CHANNELS = new Set<FanqieChannel>(['male', 'female', 'featured']);
const FANQIE_RANK_TYPES = new Set<FanqieRankType>([
  'read',
  'new',
  'hot',
  'complete',
  'rising',
  'curated',
]);
const FANQIE_API_MODES = new Set<FanqieApiMode>(['ranking', 'category', 'search']);
const FUSION_GENRES = new Set<FusionGenreFocus>([
  'auto',
  'free-mix',
  'coder-isekai',
  'xuanhuan',
  'urban',
  'suspense',
  'history',
  'scifi',
  'romance',
]);
const DEAI_INTENSITIES = new Set<DeAiIntensity>(['light', 'medium', 'hardcore']);
const DEAI_GENRE_PROFILES = new Set<DeAiGenreProfile>([
  'general',
  'comedy',
  'xuanhuan',
  'urban',
  'suspense',
  'romance',
]);
const LLM_PRESETS = new Set<LlmProviderPreset>([
  'openai-oauth',
  'claude-code',
  'gemini',
  'anthropic',
  'deepseek',
  'openai',
  'siliconflow',
  'ollama',
  'custom',
]);
const CLI_AUTH_PROVIDERS = new Set<CliAuthProvider>(['openai-oauth', 'claude-code']);
const EXPORT_EXTENSIONS = new Set<ExportFileRequest['extension']>(['md', 'txt', 'json', 'csv']);
const CHAPTER_STATUSES = new Set<ChapterStatus>(['outline', 'draft', 'polished']);
const CHARACTER_ROLES = new Set<CharacterRole>(['protagonist', 'antagonist', 'ally', 'mentor', 'other']);
const FORESHADOW_STATUSES = new Set<ForeshadowStatus>(['open', 'resolved']);
const CONTINUATION_DIRECTIONS = new Set<ContinuationDirection>([
  'conflict',
  'comedy',
  'cliffhanger',
  'twist',
]);
const APP_THEMES = new Set<AppThemeId>([
  'daylight',
  'warm-paper',
  'mint-eye',
  'sakura-rose',
  'twilight',
  'obsidian',
]);
const ACCENT_COLORS = new Set<AccentColorId>([
  'theme-default',
  'orange',
  'sky',
  'emerald',
  'rose',
  'violet',
  'amber',
]);

export interface IpcHandlerDeps {
  readonly storage: StorageService;
  readonly fanqie: FanqieService;
  readonly fusion: FusionService;
  readonly deAi: DeAiService;
  readonly writer: WriterService;
  readonly readerView: ReaderViewService;
  readonly titleCheck: TitleCheckService;
  readonly getMainWindow: () => BrowserWindow | null;
}

function redactSensitiveText(raw: string, extraSecrets?: readonly string[]): string {
  let sanitized = raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_KEY]')
    .replace(
      /(api[_-]?key|authorization)\s*[:=]\s*["']?[^\s"',;}]+["']?/gi,
      '$1=[REDACTED]',
    );

  if (extraSecrets) {
    for (const secret of extraSecrets) {
      const trimmed = secret.trim();
      if (trimmed.length >= 4) {
        sanitized = sanitized.split(trimmed).join('[REDACTED]');
      }
    }
  }

  return sanitized.length > 500 ? `${sanitized.slice(0, 500)}...` : sanitized;
}

function validationError<T>(message: string): Result<T> {
  return { ok: false, error: { code: 'VALIDATION_ERROR', message } };
}

export async function toSafeResult<T>(
  fn: () => Promise<T> | T,
  errorCode: string,
  extraSecrets?: readonly string[],
): Promise<Result<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : '未知服务异常';
    const message = redactSensitiveText(rawMessage, extraSecrets);
    return { ok: false, error: { code: errorCode, message } };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isOneOf<T extends string>(value: unknown, allowed: ReadonlySet<T>): value is T {
  return typeof value === 'string' && allowed.has(value as T);
}

function parseProjectPatch(raw: unknown): Partial<NovelProject> | null {
  if (!isRecord(raw)) {
    return null;
  }
  const patch: Partial<NovelProject> = {};
  const stringKeys = [
    'id',
    'title',
    'subtitle',
    'premise',
    'goldenFinger',
    'draftText',
    'updatedAt',
  ] as const;

  for (const key of stringKeys) {
    const val = raw[key];
    if (val !== undefined) {
      if (typeof val !== 'string') {
        return null;
      }
      patch[key] = val;
    }
  }

  if (raw.styles !== undefined) {
    if (!isStringArray(raw.styles)) {
      return null;
    }
    patch.styles = [...raw.styles];
  }

  if (raw.targetPlatform !== undefined) {
    if (!isOneOf(raw.targetPlatform, TARGET_PLATFORMS)) {
      return null;
    }
    patch.targetPlatform = raw.targetPlatform;
  }

  return patch;
}

function parseTitleGenerateRequest(raw: unknown): TitleGenerateRequest | null {
  if (!isRecord(raw) || typeof raw.premise !== 'string') {
    return null;
  }
  if (!isStringArray(raw.styles) || !isStringArray(raw.keywords)) {
    return null;
  }
  if (
    raw.premise.trim().length === 0 &&
    raw.keywords.length === 0 &&
    raw.styles.length === 0
  ) {
    return null;
  }

  const req: TitleGenerateRequest = {
    premise: raw.premise,
    styles: [...raw.styles],
    keywords: [...raw.keywords],
  };

  if (raw.count !== undefined) {
    if (!isFiniteNumber(raw.count) || raw.count < 1 || raw.count > 30) {
      return null;
    }
    req.count = Math.floor(raw.count);
  }

  if (raw.useLlm !== undefined) {
    if (typeof raw.useLlm !== 'boolean') {
      return null;
    }
    req.useLlm = raw.useLlm;
  }

  return req;
}

function parseFanqieFetchRequest(raw: unknown): FanqieFetchRequest | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (!isOneOf(raw.channel, FANQIE_CHANNELS) || !isOneOf(raw.rankType, FANQIE_RANK_TYPES)) {
    return null;
  }

  const req: FanqieFetchRequest = {
    channel: raw.channel,
    rankType: raw.rankType,
  };

  if (raw.mode !== undefined) {
    if (!isOneOf(raw.mode, FANQIE_API_MODES)) {
      return null;
    }
    req.mode = raw.mode;
  }
  if (raw.categoryId !== undefined) {
    if (typeof raw.categoryId !== 'string') {
      return null;
    }
    req.categoryId = raw.categoryId;
  }
  if (raw.limit !== undefined) {
    if (!isFiniteNumber(raw.limit) || raw.limit < 1 || raw.limit > 100) {
      return null;
    }
    req.limit = Math.floor(raw.limit);
  }
  if (raw.offset !== undefined) {
    if (!isFiniteNumber(raw.offset) || raw.offset < 0 || raw.offset > 5000) {
      return null;
    }
    req.offset = Math.floor(raw.offset);
  }
  if (raw.pages !== undefined) {
    if (!isFiniteNumber(raw.pages) || raw.pages < 1 || raw.pages > 5) {
      return null;
    }
    req.pages = Math.floor(raw.pages);
  }
  if (raw.keyword !== undefined) {
    if (typeof raw.keyword !== 'string') {
      return null;
    }
    req.keyword = raw.keyword;
  }
  if (raw.forceRefresh !== undefined) {
    if (typeof raw.forceRefresh !== 'boolean') {
      return null;
    }
    req.forceRefresh = raw.forceRefresh;
  }

  return req;
}

function parseFanqieBatchRequest(raw: unknown): FanqieBatchRequest | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (!Array.isArray(raw.channels) || !Array.isArray(raw.rankTypes) || !Array.isArray(raw.categoryIds)) {
    return null;
  }
  const channels: FanqieChannel[] = [];
  for (const item of raw.channels) {
    if (!isOneOf(item, FANQIE_CHANNELS)) {
      return null;
    }
    channels.push(item);
  }
  const rankTypes: FanqieRankType[] = [];
  for (const item of raw.rankTypes) {
    if (!isOneOf(item, FANQIE_RANK_TYPES)) {
      return null;
    }
    rankTypes.push(item);
  }
  if (!isStringArray(raw.categoryIds)) {
    return null;
  }
  if (channels.length * rankTypes.length === 0 && raw.categoryIds.length === 0) {
    return null;
  }

  const req: FanqieBatchRequest = {
    channels,
    rankTypes,
    categoryIds: [...raw.categoryIds].slice(0, 40),
  };
  if (raw.pagesPerSource !== undefined) {
    if (!isFiniteNumber(raw.pagesPerSource) || raw.pagesPerSource < 1 || raw.pagesPerSource > 3) {
      return null;
    }
    req.pagesPerSource = Math.floor(raw.pagesPerSource);
  }
  if (raw.limitPerPage !== undefined) {
    if (!isFiniteNumber(raw.limitPerPage) || raw.limitPerPage < 5 || raw.limitPerPage > 50) {
      return null;
    }
    req.limitPerPage = Math.floor(raw.limitPerPage);
  }
  if (raw.keyword !== undefined) {
    if (typeof raw.keyword !== 'string') {
      return null;
    }
    req.keyword = raw.keyword;
  }
  if (raw.forceRefresh !== undefined) {
    if (typeof raw.forceRefresh !== 'boolean') {
      return null;
    }
    req.forceRefresh = raw.forceRefresh;
  }
  return req;
}

function parseDeconstructRequest(raw: unknown): DeconstructRequest | null {
  if (!isRecord(raw) || !isRecord(raw.book)) {
    return null;
  }
  const { book } = raw;
  if (
    typeof book.bookId !== 'string' ||
    typeof book.title !== 'string' ||
    book.title.trim().length === 0 ||
    typeof book.author !== 'string' ||
    typeof book.category !== 'string' ||
    !isStringArray(book.tags) ||
    typeof book.abstract !== 'string'
  ) {
    return null;
  }
  if (book.sampleText !== undefined && typeof book.sampleText !== 'string') {
    return null;
  }
  if (raw.useLlm !== undefined && typeof raw.useLlm !== 'boolean') {
    return null;
  }

  return {
    book: {
      bookId: book.bookId,
      title: book.title,
      author: book.author,
      category: book.category,
      tags: [...book.tags],
      abstract: book.abstract,
      sampleText: book.sampleText,
    },
    useLlm: raw.useLlm,
  };
}

function parseFusionRecommendRequest(raw: unknown): FusionRecommendRequest | null {
  if (!isRecord(raw) || !isRecord(raw.seedBook)) {
    return null;
  }
  const seed = raw.seedBook;
  if (
    typeof seed.bookId !== 'string' ||
    seed.bookId.trim().length === 0 ||
    typeof seed.title !== 'string' ||
    seed.title.trim().length === 0 ||
    typeof seed.author !== 'string' ||
    typeof seed.category !== 'string' ||
    !isStringArray(seed.tags) ||
    typeof seed.abstract !== 'string'
  ) {
    return null;
  }
  if (seed.channel !== undefined && !isOneOf(seed.channel, FANQIE_CHANNELS)) {
    return null;
  }
  const limit =
    raw.limit !== undefined && isFiniteNumber(raw.limit)
      ? Math.min(12, Math.max(4, Math.floor(raw.limit)))
      : undefined;

  const candidatePool: FusionRecommendRequest['candidatePool'] = Array.isArray(raw.candidatePool)
    ? raw.candidatePool
        .filter((item): item is NonNullable<FusionRecommendRequest['candidatePool']>[number] => {
          if (!isRecord(item)) return false;
          return (
            typeof item.bookId === 'string' &&
            typeof item.title === 'string' &&
            typeof item.author === 'string' &&
            typeof item.category === 'string' &&
            isStringArray(item.tags) &&
            typeof item.abstract === 'string' &&
            isFiniteNumber(item.score)
          );
        })
        .slice(0, 120)
    : undefined;

  return {
    seedBook: {
      bookId: seed.bookId.trim(),
      title: seed.title.trim(),
      author: seed.author.trim(),
      category: seed.category.trim(),
      tags: [...seed.tags],
      abstract: seed.abstract,
      ...(seed.channel ? { channel: seed.channel } : {}),
    },
    ...(candidatePool ? { candidatePool } : {}),
    ...(limit !== undefined ? { limit } : {}),
  };
}

function parseFusionRequest(raw: unknown): FusionRequest | null {
  if (!isRecord(raw) || !isRecord(raw.weights)) {
    return null;
  }
  if (
    !isStringArray(raw.sourceIds) ||
    typeof raw.projectTitle !== 'string' ||
    typeof raw.premise !== 'string' ||
    !isStringArray(raw.styles) ||
    typeof raw.useLlm !== 'boolean'
  ) {
    return null;
  }

  const { worldBuilding, goldenFinger, pacingAndCoolPoints, comedyAndMemes } = raw.weights;
  if (
    !isFiniteNumber(worldBuilding) ||
    !isFiniteNumber(goldenFinger) ||
    !isFiniteNumber(pacingAndCoolPoints) ||
    !isFiniteNumber(comedyAndMemes)
  ) {
    return null;
  }

  const req: FusionRequest = {
    sourceIds: [...raw.sourceIds],
    projectTitle: raw.projectTitle,
    premise: raw.premise,
    styles: [...raw.styles],
    weights: { worldBuilding, goldenFinger, pacingAndCoolPoints, comedyAndMemes },
    useLlm: raw.useLlm,
  };

  if (raw.genreFocus !== undefined) {
    if (!isOneOf(raw.genreFocus, FUSION_GENRES)) {
      return null;
    }
    req.genreFocus = raw.genreFocus;
  }
  if (raw.chapterCount !== undefined) {
    if (!isFiniteNumber(raw.chapterCount) || raw.chapterCount < 3 || raw.chapterCount > 10) {
      return null;
    }
    req.chapterCount = Math.floor(raw.chapterCount);
  }
  if (raw.elementMapping !== undefined) {
    if (!isRecord(raw.elementMapping)) {
      return null;
    }
    const mapping: FusionElementMapping = {};
    const mapKeys = [
      'worldSourceId',
      'goldenFingerSourceId',
      'pacingSourceId',
      'comedySourceId',
    ] as const;
    for (const key of mapKeys) {
      const val = raw.elementMapping[key];
      if (val !== undefined) {
        if (typeof val !== 'string') {
          return null;
        }
        if (val.trim().length > 0) {
          mapping[key] = val.trim();
        }
      }
    }
    req.elementMapping = mapping;
  }
  if (raw.sourceDrivenOnly !== undefined) {
    if (typeof raw.sourceDrivenOnly !== 'boolean') {
      return null;
    }
    req.sourceDrivenOnly = raw.sourceDrivenOnly;
  }

  return req;
}

function parseDeAiOptions(raw: unknown): DeAiOptions | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (raw.mode !== 'local' && raw.mode !== 'llm') {
    return null;
  }
  if (!isOneOf(raw.intensity, DEAI_INTENSITIES)) {
    return null;
  }
  if (
    typeof raw.preserveDialogue !== 'boolean' ||
    typeof raw.injectCoderMemes !== 'boolean' ||
    !isStringArray(raw.styleTags)
  ) {
    return null;
  }

  const parsed: DeAiOptions = {
    mode: raw.mode,
    intensity: raw.intensity,
    preserveDialogue: raw.preserveDialogue,
    injectCoderMemes: raw.injectCoderMemes,
    styleTags: [...raw.styleTags],
  };

  if (raw.genreProfile !== undefined) {
    if (!isOneOf(raw.genreProfile, DEAI_GENRE_PROFILES)) {
      return null;
    }
    parsed.genreProfile = raw.genreProfile;
  }
  if (raw.customCliches !== undefined) {
    if (!isStringArray(raw.customCliches)) {
      return null;
    }
    parsed.customCliches = [...raw.customCliches];
  }
  if (raw.chunkLongText !== undefined) {
    if (typeof raw.chunkLongText !== 'boolean') {
      return null;
    }
    parsed.chunkLongText = raw.chunkLongText;
  }

  return parsed;
}

function parseAppSettings(raw: unknown): AppSettings | null {
  if (!isRecord(raw) || !isRecord(raw.llm) || !isRecord(raw.fanqie)) {
    return null;
  }
  const { llm, fanqie } = raw;

  if (
    !isOneOf(llm.providerPreset, LLM_PRESETS) ||
    typeof llm.baseUrl !== 'string' ||
    typeof llm.apiKey !== 'string' ||
    typeof llm.model !== 'string' ||
    !isFiniteNumber(llm.temperature) ||
    llm.temperature < 0 ||
    llm.temperature > 2 ||
    !isFiniteNumber(llm.timeoutMs) ||
    llm.timeoutMs < 1000 ||
    llm.timeoutMs > 300000
  ) {
    return null;
  }

  if (
    typeof fanqie.rankingApiTemplate !== 'string' ||
    (fanqie.categoryApiTemplate !== undefined && typeof fanqie.categoryApiTemplate !== 'string') ||
    (fanqie.searchApiTemplate !== undefined && typeof fanqie.searchApiTemplate !== 'string') ||
    !isFiniteNumber(fanqie.timeoutMs) ||
    fanqie.timeoutMs < 1000 ||
    fanqie.timeoutMs > 120000 ||
    !isFiniteNumber(fanqie.minIntervalMs) ||
    fanqie.minIntervalMs < 0 ||
    fanqie.minIntervalMs > 60000 ||
    typeof fanqie.enableOfflineFallback !== 'boolean'
  ) {
    return null;
  }

  let appearance: AppearanceConfig | undefined;
  if (raw.appearance !== undefined) {
    if (!isRecord(raw.appearance)) {
      return null;
    }
    if (
      !isOneOf(raw.appearance.theme, APP_THEMES) ||
      !isOneOf(raw.appearance.accent, ACCENT_COLORS)
    ) {
      return null;
    }
    appearance = {
      theme: raw.appearance.theme,
      accent: raw.appearance.accent,
    };
  }

  return {
    llm: {
      providerPreset: llm.providerPreset,
      baseUrl: llm.baseUrl.trim(),
      apiKey: llm.apiKey.trim(),
      model: llm.model.trim(),
      temperature: llm.temperature,
      timeoutMs: Math.floor(llm.timeoutMs),
    },
    fanqie: {
      rankingApiTemplate: fanqie.rankingApiTemplate.trim(),
      ...(typeof fanqie.categoryApiTemplate === 'string' && fanqie.categoryApiTemplate.trim().length > 0
        ? { categoryApiTemplate: fanqie.categoryApiTemplate.trim() }
        : {}),
      ...(typeof fanqie.searchApiTemplate === 'string' && fanqie.searchApiTemplate.trim().length > 0
        ? { searchApiTemplate: fanqie.searchApiTemplate.trim() }
        : {}),
      timeoutMs: Math.floor(fanqie.timeoutMs),
      minIntervalMs: Math.floor(fanqie.minIntervalMs),
      enableOfflineFallback: fanqie.enableOfflineFallback,
    },
    ...(appearance ? { appearance } : {}),
  };
}

function parseExportFileRequest(raw: unknown): ExportFileRequest | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    typeof raw.defaultFileName !== 'string' ||
    typeof raw.content !== 'string' ||
    !isOneOf(raw.extension, EXPORT_EXTENSIONS)
  ) {
    return null;
  }

  return {
    defaultFileName: raw.defaultFileName,
    content: raw.content,
    extension: raw.extension,
  };
}

function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeFileName(rawName: string, extension: ExportFileRequest['extension']): string {
  const withoutDirs = rawName.replace(/[\\/]+/g, '-').replace(/\.\.+/g, '.');
  const cleaned = withoutDirs
    .replace(/[\x00-\x1f:*?"<>|]/g, '')
    .trim()
    .replace(/^\.+/, '');
  const base = cleaned.length > 0 ? cleaned : 'novelforge-export';
  const expectedExt = `.${extension}`;
  return base.toLowerCase().endsWith(expectedExt) ? base : `${base}${expectedExt}`;
}

async function writeTextAtomic(filePath: string, content: string): Promise<void> {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fs.writeFile(tmpPath, content, 'utf8');
    await fs.rename(tmpPath, filePath);
  } catch (err: unknown) {
    await fs.rm(tmpPath, { force: true }).catch(() => undefined);
    throw err;
  }
}

function registerChannel<T>(
  channel: IpcChannel,
  handler: (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<Result<T>>,
): void {
  ipcMain.removeHandler(channel);
  ipcMain.handle(channel, handler);
}

async function handleImportTextFile(
  getMainWindow: () => BrowserWindow | null,
): Promise<Result<ImportTextResult | null>> {
  const options: OpenDialogOptions = {
    title: '导入小说稿件或设定文本',
    properties: ['openFile'],
    filters: [{ name: '文本与小说稿件', extensions: ['txt', 'md', 'json'] }],
  };
  const win = getMainWindow();
  const dialogResult =
    win && !win.isDestroyed()
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);

  if (dialogResult.canceled || dialogResult.filePaths.length === 0) {
    return { ok: true, data: null };
  }

  const resolvedPath = path.resolve(dialogResult.filePaths[0]);
  const ext = path.extname(resolvedPath).toLowerCase();
  if (!ALLOWED_IMPORT_EXTENSIONS.has(ext)) {
    return validationError(`仅支持导入 .txt、.md、.json 文件，当前格式不受支持: ${ext || '无扩展名'}`);
  }

  const stat = await fs.stat(resolvedPath);
  if (!stat.isFile()) {
    return validationError('所选路径不是有效文件');
  }
  if (stat.size > MAX_TEXT_FILE_BYTES) {
    return {
      ok: false,
      error: { code: 'FILE_TOO_LARGE', message: '导入文件不能超过 10 MB' },
    };
  }

  const content = await fs.readFile(resolvedPath, 'utf8');
  return {
    ok: true,
    data: {
      filePath: resolvedPath,
      fileName: path.basename(resolvedPath),
      content,
    },
  };
}

async function handleExportTextFile(
  req: ExportFileRequest,
  getMainWindow: () => BrowserWindow | null,
): Promise<Result<{ savedPath: string } | null>> {
  if (Buffer.byteLength(req.content, 'utf8') > MAX_TEXT_FILE_BYTES) {
    return {
      ok: false,
      error: { code: 'FILE_TOO_LARGE', message: '导出内容超过 10 MB 限制' },
    };
  }

  const filterNames: Record<ExportFileRequest['extension'], string> = {
    md: 'Markdown 文档',
    txt: '纯文本文档',
    json: 'JSON 数据文件',
    csv: 'CSV 表格文件',
  };
  const safeName = sanitizeFileName(req.defaultFileName, req.extension);
  const options: SaveDialogOptions = {
    title: '导出文档',
    defaultPath: safeName,
    filters: [{ name: filterNames[req.extension], extensions: [req.extension] }],
  };

  const win = getMainWindow();
  const saveResult =
    win && !win.isDestroyed()
      ? await dialog.showSaveDialog(win, options)
      : await dialog.showSaveDialog(options);

  if (saveResult.canceled || !saveResult.filePath) {
    return { ok: true, data: null };
  }

  let targetPath = path.resolve(saveResult.filePath);
  const ext = path.extname(targetPath).toLowerCase();
  if (!ext) {
    targetPath = `${targetPath}.${req.extension}`;
  } else if (!ALLOWED_EXPORT_EXTENSIONS.has(ext)) {
    return validationError(
      `仅支持导出 .txt、.md、.json、.csv 格式文件，当前格式不受支持: ${ext}`,
    );
  }

  await writeTextAtomic(targetPath, req.content);
  return { ok: true, data: { savedPath: targetPath } };
}

function parseCreateProjectRequest(raw: unknown): CreateProjectRequest | null {
  if (!isRecord(raw) || typeof raw.title !== 'string' || raw.title.trim().length === 0) {
    return null;
  }
  const req: CreateProjectRequest = { title: raw.title.trim() };
  if (raw.subtitle !== undefined) {
    if (typeof raw.subtitle !== 'string') return null;
    req.subtitle = raw.subtitle;
  }
  if (raw.premise !== undefined) {
    if (typeof raw.premise !== 'string') return null;
    req.premise = raw.premise;
  }
  if (raw.goldenFinger !== undefined) {
    if (typeof raw.goldenFinger !== 'string') return null;
    req.goldenFinger = raw.goldenFinger;
  }
  if (raw.styles !== undefined) {
    if (!isStringArray(raw.styles)) return null;
    req.styles = [...raw.styles];
  }
  if (raw.targetPlatform !== undefined) {
    if (!isOneOf(raw.targetPlatform, TARGET_PLATFORMS)) return null;
    req.targetPlatform = raw.targetPlatform;
  }
  return req;
}

function parseChapterItem(raw: unknown): ChapterItem | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    !isFiniteNumber(raw.chapterNo) ||
    typeof raw.title !== 'string' ||
    typeof raw.outlineHook !== 'string' ||
    typeof raw.outlineConflict !== 'string' ||
    typeof raw.outlinePayoff !== 'string' ||
    typeof raw.memeLine !== 'string' ||
    typeof raw.content !== 'string' ||
    !isOneOf(raw.status, CHAPTER_STATUSES) ||
    typeof raw.updatedAt !== 'string'
  ) {
    return null;
  }
  const parsed: ChapterItem = {
    id: raw.id,
    chapterNo: Math.max(1, Math.floor(raw.chapterNo)),
    title: raw.title,
    outlineHook: raw.outlineHook,
    outlineConflict: raw.outlineConflict,
    outlinePayoff: raw.outlinePayoff,
    memeLine: raw.memeLine,
    content: raw.content,
    status: raw.status,
    updatedAt: raw.updatedAt,
  };
  if (raw.aiScore !== undefined) {
    if (!isFiniteNumber(raw.aiScore)) return null;
    parsed.aiScore = Math.min(100, Math.max(0, Math.round(raw.aiScore)));
  }
  return parsed;
}

function parseCharacterCard(raw: unknown): CharacterCard | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.name !== 'string' ||
    !isOneOf(raw.role, CHARACTER_ROLES) ||
    typeof raw.archetype !== 'string' ||
    !isStringArray(raw.traits) ||
    typeof raw.catchphrase !== 'string' ||
    typeof raw.currentState !== 'string' ||
    typeof raw.notes !== 'string'
  ) {
    return null;
  }
  return {
    id: raw.id,
    name: raw.name,
    role: raw.role,
    archetype: raw.archetype,
    traits: [...raw.traits],
    catchphrase: raw.catchphrase,
    currentState: raw.currentState,
    notes: raw.notes,
  };
}

function parseForeshadowItem(raw: unknown): ForeshadowItem | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.title !== 'string' ||
    typeof raw.detail !== 'string' ||
    !isFiniteNumber(raw.plantedChapter) ||
    !isOneOf(raw.status, FORESHADOW_STATUSES)
  ) {
    return null;
  }
  const parsed: ForeshadowItem = {
    id: raw.id,
    title: raw.title,
    detail: raw.detail,
    plantedChapter: Math.max(1, Math.floor(raw.plantedChapter)),
    status: raw.status,
  };
  if (raw.resolvedChapter !== undefined) {
    if (!isFiniteNumber(raw.resolvedChapter)) return null;
    parsed.resolvedChapter = Math.max(1, Math.floor(raw.resolvedChapter));
  }
  return parsed;
}

function parseChapterGenerateRequest(raw: unknown): ChapterGenerateRequest | null {
  if (!isRecord(raw) || !isRecord(raw.project)) return null;
  if (raw.mode !== 'expand' && raw.mode !== 'continue') return null;
  if (typeof raw.useLlm !== 'boolean') return null;
  const chapter = parseChapterItem(raw.chapter);
  if (!chapter) return null;
  if (
    typeof raw.project.title !== 'string' ||
    typeof raw.project.premise !== 'string' ||
    typeof raw.project.goldenFinger !== 'string' ||
    !isStringArray(raw.project.styles)
  ) {
    return null;
  }
  if (!Array.isArray(raw.characters) || !Array.isArray(raw.openForeshadows)) return null;
  const characters: CharacterCard[] = [];
  for (const c of raw.characters) {
    const parsed = parseCharacterCard(c);
    if (!parsed) return null;
    characters.push(parsed);
  }
  const openForeshadows: ForeshadowItem[] = [];
  for (const f of raw.openForeshadows) {
    const parsed = parseForeshadowItem(f);
    if (!parsed) return null;
    openForeshadows.push(parsed);
  }

  const req: ChapterGenerateRequest = {
    mode: raw.mode,
    chapter,
    project: {
      title: raw.project.title,
      premise: raw.project.premise,
      goldenFinger: raw.project.goldenFinger,
      styles: [...raw.project.styles],
    },
    characters,
    openForeshadows,
    useLlm: raw.useLlm,
  };
  if (raw.direction !== undefined) {
    if (!isOneOf(raw.direction, CONTINUATION_DIRECTIONS)) return null;
    req.direction = raw.direction;
  }
  if (raw.targetWords !== undefined) {
    if (!isFiniteNumber(raw.targetWords) || raw.targetWords < 200 || raw.targetWords > 5000) {
      return null;
    }
    req.targetWords = Math.floor(raw.targetWords);
  }
  return req;
}

function parseReaderBounds(raw: unknown): ReaderBounds | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isFiniteNumber(raw.x) ||
    !isFiniteNumber(raw.y) ||
    !isFiniteNumber(raw.width) ||
    !isFiniteNumber(raw.height)
  ) {
    return null;
  }
  if (raw.width < 1 || raw.height < 1 || raw.width > 10000 || raw.height > 10000) {
    return null;
  }
  return {
    x: raw.x,
    y: raw.y,
    width: raw.width,
    height: raw.height,
  };
}

function parseOpenReaderRequest(raw: unknown): OpenReaderRequest | null {
  if (!isRecord(raw) || typeof raw.url !== 'string' || raw.url.trim().length === 0) {
    return null;
  }
  const bounds = parseReaderBounds(raw.bounds);
  if (!bounds) {
    return null;
  }
  return {
    url: raw.url.trim(),
    bounds,
  };
}

function parseTitleReplaceRequest(raw: unknown): TitleReplaceRequest | null {
  if (!isRecord(raw) || typeof raw.conflictTitle !== 'string' || raw.conflictTitle.trim().length === 0) {
    return null;
  }
  if (raw.sourceIds !== undefined && !isStringArray(raw.sourceIds)) {
    return null;
  }
  if (raw.premise !== undefined && typeof raw.premise !== 'string') {
    return null;
  }
  if (raw.styles !== undefined && !isStringArray(raw.styles)) {
    return null;
  }
  if (raw.avoidTitles !== undefined && !isStringArray(raw.avoidTitles)) {
    return null;
  }
  if (raw.blueprintId !== undefined && typeof raw.blueprintId !== 'string') {
    return null;
  }
  if (raw.titleIdeaId !== undefined && typeof raw.titleIdeaId !== 'string') {
    return null;
  }
  return {
    conflictTitle: raw.conflictTitle.trim(),
    ...(raw.sourceIds ? { sourceIds: [...raw.sourceIds] } : {}),
    ...(raw.premise !== undefined ? { premise: raw.premise } : {}),
    ...(raw.styles ? { styles: [...raw.styles] } : {}),
    ...(raw.avoidTitles ? { avoidTitles: [...raw.avoidTitles] } : {}),
    ...(raw.blueprintId ? { blueprintId: raw.blueprintId.trim() } : {}),
    ...(raw.titleIdeaId ? { titleIdeaId: raw.titleIdeaId.trim() } : {}),
  };
}

export function registerIpcHandlers(deps: IpcHandlerDeps): void {
  const { storage, fanqie, fusion, deAi, writer, readerView, titleCheck, getMainWindow } = deps;

  async function findVerifiedUniqueReplacement(opts: {
    conflictTitle: string;
    premise: string;
    styles: readonly string[];
    sources: readonly DeconstructedBook[];
    avoidTitles: readonly string[];
  }): Promise<TitleReplaceResponse> {
    const avoidPool = new Set<string>([opts.conflictTitle, ...opts.avoidTitles]);
    let bestIdea: TitleIdea | null = null;
    let bestReport: TitleUniquenessReport | null = null;

    for (let salt = 1; salt <= 3; salt += 1) {
      const candidates = fusion.generateReplacementCandidates({
        premise: opts.premise,
        styles: opts.styles,
        sources: opts.sources,
        avoidTitles: Array.from(avoidPool),
        salt,
        count: 6,
      });
      for (const candidate of candidates) {
        avoidPool.add(candidate.title);
        const report = await titleCheck.checkTitleUniqueness(candidate.title, false);
        const enriched: TitleIdea = { ...candidate, uniqueness: report };
        if (report.status === 'unique') {
          return { idea: enriched, report };
        }
        if (
          !bestReport ||
          (bestReport.status === 'duplicate' && report.status !== 'duplicate') ||
          report.maxSimilarity < bestReport.maxSimilarity
        ) {
          bestIdea = enriched;
          bestReport = report;
        }
      }
    }

    if (bestIdea && bestReport) {
      return { idea: bestIdea, report: bestReport };
    }
    const fallbackTitle = `《万象破局：${Date.now().toString(36).slice(-4).toUpperCase()}新章》`;
    const fallbackReport = await titleCheck.checkTitleUniqueness(fallbackTitle, false);
    const fallbackIdea: TitleIdea = {
      id: `title-uniq-${Date.now()}`,
      title: fallbackTitle,
      angle: '全网去重原创',
      hookScore: 88,
      reason: '自动生成全网差异化替代书名。',
      uniqueness: fallbackReport,
    };
    return { idea: fallbackIdea, report: fallbackReport };
  }

  registerChannel<WorkspaceState>(IPC_CHANNELS.WORKSPACE_LOAD, async () =>
    toSafeResult(() => storage.loadWorkspace(), 'WORKSPACE_LOAD_ERROR'),
  );

  registerChannel<NovelProject>(IPC_CHANNELS.PROJECT_UPDATE, async (_event, rawPatch) => {
    const patch = parseProjectPatch(rawPatch);
    if (!patch) {
      return validationError('工程更新参数无效');
    }
    return toSafeResult(() => storage.updateProject(patch), 'PROJECT_UPDATE_ERROR');
  });

  registerChannel<WorkspaceState>(IPC_CHANNELS.PROJECT_CREATE, async (_event, rawReq) => {
    const req = parseCreateProjectRequest(rawReq);
    if (!req) {
      return validationError('新建项目参数无效，请提供作品书名');
    }
    return toSafeResult(() => storage.createProject(req), 'PROJECT_CREATE_ERROR');
  });

  registerChannel<WorkspaceState>(IPC_CHANNELS.PROJECT_SWITCH, async (_event, rawId) => {
    if (typeof rawId !== 'string' || rawId.trim().length === 0) {
      return validationError('项目 ID 不能为空');
    }
    return toSafeResult(() => storage.switchProject(rawId.trim()), 'PROJECT_SWITCH_ERROR');
  });

  registerChannel<WorkspaceState>(IPC_CHANNELS.PROJECT_DELETE, async (_event, rawId) => {
    if (typeof rawId !== 'string' || rawId.trim().length === 0) {
      return validationError('待删除的项目 ID 不能为空');
    }
    return toSafeResult(() => storage.deleteProject(rawId.trim()), 'PROJECT_DELETE_ERROR');
  });

  registerChannel<ChapterItem[]>(IPC_CHANNELS.CHAPTERS_SAVE, async (_event, rawList) => {
    if (!Array.isArray(rawList)) {
      return validationError('章节列表格式无效');
    }
    const chapters: ChapterItem[] = [];
    for (const item of rawList) {
      const parsed = parseChapterItem(item);
      if (!parsed) {
        return validationError('章节数据字段不完整或格式错误');
      }
      chapters.push(parsed);
    }
    return toSafeResult(() => storage.saveChapters(chapters), 'CHAPTERS_SAVE_ERROR');
  });

  registerChannel<CharacterCard[]>(IPC_CHANNELS.CHARACTERS_SAVE, async (_event, rawList) => {
    if (!Array.isArray(rawList)) {
      return validationError('角色设定列表格式无效');
    }
    const characters: CharacterCard[] = [];
    for (const item of rawList) {
      const parsed = parseCharacterCard(item);
      if (!parsed) {
        return validationError('角色卡片字段格式错误');
      }
      characters.push(parsed);
    }
    return toSafeResult(() => storage.saveCharacters(characters), 'CHARACTERS_SAVE_ERROR');
  });

  registerChannel<ForeshadowItem[]>(IPC_CHANNELS.FORESHADOWS_SAVE, async (_event, rawList) => {
    if (!Array.isArray(rawList)) {
      return validationError('伏笔台账列表格式无效');
    }
    const foreshadows: ForeshadowItem[] = [];
    for (const item of rawList) {
      const parsed = parseForeshadowItem(item);
      if (!parsed) {
        return validationError('伏笔条目字段格式错误');
      }
      foreshadows.push(parsed);
    }
    return toSafeResult(() => storage.saveForeshadows(foreshadows), 'FORESHADOWS_SAVE_ERROR');
  });

  registerChannel<ChapterGenerateResponse>(IPC_CHANNELS.WRITER_GENERATE, async (_event, rawReq) => {
    const req = parseChapterGenerateRequest(rawReq);
    if (!req) {
      return validationError('写作扩写/续写请求参数无效');
    }
    return toSafeResult(() => writer.generateChapterText(req), 'WRITER_GENERATE_ERROR');
  });

  registerChannel<ChapterAiSummary[]>(
    IPC_CHANNELS.WRITER_SCAN_BOOK_AI,
    async (_event, rawCustomCliches) => {
      if (rawCustomCliches !== undefined && !isStringArray(rawCustomCliches)) {
        return validationError('自定义违禁词列表格式无效');
      }
      return toSafeResult(async () => {
        const chapters = await storage.getActiveChapters();
        return writer.scanBookAiHealth(chapters, rawCustomCliches);
      }, 'WRITER_SCAN_ERROR');
    },
  );

  registerChannel<TitleIdea[]>(IPC_CHANNELS.TITLE_GENERATE, async (_event, rawReq) => {
    const req = parseTitleGenerateRequest(rawReq);
    if (!req) {
      return validationError('书名生成参数无效，请提供核心设定、关键词或风格标签');
    }
    return toSafeResult(() => fusion.generateTitles(req), 'TITLE_GENERATE_ERROR');
  });

  registerChannel<TitleUniquenessReport[]>(
    IPC_CHANNELS.TITLE_CHECK_UNIQUENESS,
    async (_event, rawTitles, rawForceRefresh) => {
      if (!isStringArray(rawTitles) || rawTitles.length === 0 || rawTitles.length > 20) {
        return validationError('请提供 1–20 个待查重的书名');
      }
      if (rawForceRefresh !== undefined && typeof rawForceRefresh !== 'boolean') {
        return validationError('forceRefresh 参数必须为布尔值');
      }
      return toSafeResult(
        () => titleCheck.checkTitlesBatch(rawTitles, Boolean(rawForceRefresh)),
        'TITLE_CHECK_ERROR',
      );
    },
  );

  registerChannel<TitleReplaceResponse>(
    IPC_CHANNELS.TITLE_REPLACE_DUPLICATE,
    async (_event, rawReq) => {
      const req = parseTitleReplaceRequest(rawReq);
      if (!req) {
        return validationError('替换重名书名参数无效');
      }
      return toSafeResult(async () => {
        const allBooks = await storage.getDeconstructedBooks();
        const idSet = new Set(req.sourceIds ?? []);
        const matchedSources =
          idSet.size > 0
            ? allBooks.filter((b) => idSet.has(b.id) || idSet.has(b.bookId))
            : [];
        const replacement = await findVerifiedUniqueReplacement({
          conflictTitle: req.conflictTitle,
          premise: req.premise ?? '',
          styles: req.styles ?? [],
          sources: matchedSources,
          avoidTitles: req.avoidTitles ?? [],
        });
        if (req.blueprintId && req.titleIdeaId) {
          const syncedIdea: TitleIdea = {
            ...replacement.idea,
            id: req.titleIdeaId,
          };
          await storage.replaceBlueprintTitleIdea(req.blueprintId, req.titleIdeaId, syncedIdea);
          return { idea: syncedIdea, report: replacement.report };
        }
        return replacement;
      }, 'TITLE_REPLACE_ERROR');
    },
  );

  registerChannel<FanqieFetchResponse>(
    IPC_CHANNELS.FANQIE_FETCH_RANKING,
    async (_event, rawReq) => {
      const req = parseFanqieFetchRequest(rawReq);
      if (!req) {
        return validationError('番茄榜单请求参数无效');
      }
      return toSafeResult(() => fanqie.fetchRanking(req), 'FANQIE_FETCH_ERROR');
    },
  );

  registerChannel<FanqieBatchResponse>(
    IPC_CHANNELS.FANQIE_BATCH_FETCH,
    async (_event, rawReq) => {
      const req = parseFanqieBatchRequest(rawReq);
      if (!req) {
        return validationError('番茄批量聚合请求参数无效，请至少选择一个榜单或题材分类');
      }
      return toSafeResult(() => fanqie.fetchAllPublicApis(req), 'FANQIE_BATCH_FETCH_ERROR');
    },
  );

  registerChannel<FanqieBookDirectoryResponse>(
    IPC_CHANNELS.FANQIE_FETCH_DIRECTORY,
    async (_event, rawBookId, rawForceRefresh) => {
      if (typeof rawBookId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(rawBookId.trim())) {
        return validationError('无效的书籍 ID，无法查询公开章节目录');
      }
      if (rawForceRefresh !== undefined && typeof rawForceRefresh !== 'boolean') {
        return validationError('forceRefresh 参数必须为布尔值');
      }
      const bookId = rawBookId.trim();
      return toSafeResult(
        () => fanqie.fetchBookDirectory(bookId, Boolean(rawForceRefresh)),
        'FANQIE_DIRECTORY_ERROR',
      );
    },
  );

  registerChannel<FanqieAuthSessionStatus>(IPC_CHANNELS.FANQIE_AUTH_STATUS, async () =>
    toSafeResult(() => readerView.getAuthStatus(), 'FANQIE_AUTH_STATUS_ERROR'),
  );

  registerChannel<FanqieAuthSessionStatus>(IPC_CHANNELS.FANQIE_AUTH_LOGOUT, async () =>
    toSafeResult(async () => {
      fanqie.clearDirectoryCache();
      return readerView.clearAuthSession();
    }, 'FANQIE_AUTH_LOGOUT_ERROR'),
  );

  registerChannel<FusionRecommendResponse>(
    IPC_CHANNELS.FANQIE_RECOMMEND_FUSION,
    async (_event, rawReq) => {
      const req = parseFusionRecommendRequest(rawReq);
      if (!req) {
        return validationError('智能推荐融书参数无效，请先选择一本主书');
      }
      return toSafeResult(async () => {
        const existingBooks = await storage.getDeconstructedBooks();
        const existingIds = new Set(existingBooks.map((b) => b.bookId));
        return fanqie.recommendFusionCompanions(req, existingIds);
      }, 'FANQIE_RECOMMEND_ERROR');
    },
  );

  registerChannel<DeconstructedBook>(IPC_CHANNELS.FUSION_DECONSTRUCT, async (_event, rawReq) => {
    const req = parseDeconstructRequest(rawReq);
    if (!req) {
      return validationError('拆书参数无效，请提供完整的书名与作品元数据');
    }
    return toSafeResult(async () => {
      const book = await fusion.deconstructBook(req);
      await storage.addDeconstructedBook(book);
      return book;
    }, 'FUSION_DECONSTRUCT_ERROR');
  });

  registerChannel<DeconstructedBook[]>(IPC_CHANNELS.FUSION_REMOVE_BOOK, async (_event, rawId) => {
    if (typeof rawId !== 'string' || rawId.trim().length === 0) {
      return validationError('拆书记录 ID 不能为空');
    }
    const id = rawId.trim();
    return toSafeResult(() => storage.removeDeconstructedBook(id), 'FUSION_REMOVE_ERROR');
  });

  registerChannel<FusionBlueprint>(IPC_CHANNELS.FUSION_GENERATE, async (_event, rawReq) => {
    const req = parseFusionRequest(rawReq);
    if (!req) {
      return validationError('融书参数无效，请检查参考书目与融合权重设置');
    }
    const booksResult = await toSafeResult(
      () => storage.getDeconstructedBooks(),
      'FUSION_GENERATE_ERROR',
    );
    if (!booksResult.ok) {
      return booksResult;
    }
    const allBooks = booksResult.data;
    if (allBooks.length === 0) {
      return validationError('拆书基因库为空，请先拆解至少一本参考作品后再执行融书');
    }
    const idSet = new Set(req.sourceIds);
    const matched =
      req.sourceIds.length > 0
        ? allBooks.filter((item) => idSet.has(item.id) || idSet.has(item.bookId))
        : allBooks;

    if (matched.length === 0) {
      return validationError('未匹配到已选拆书样本，请重新勾选参考书目后再生成融书蓝图');
    }

    return toSafeResult(async () => {
      const blueprint = await fusion.generateFusion(req, matched);
      // 拆书融书完成后自动执行全网书名查重，遇到重名自动替换并复检，绝不推荐全网重名书名
      const initialReports = await titleCheck.checkTitlesBatch(
        blueprint.recommendedTitles.map((t) => t.title),
        false,
      );
      const avoidTitles = new Set<string>([
        ...matched.map((b) => b.title),
        ...blueprint.recommendedTitles.map((t) => t.title),
      ]);
      const verifiedTitles: TitleIdea[] = [];
      for (let i = 0; i < blueprint.recommendedTitles.length; i += 1) {
        const idea = blueprint.recommendedTitles[i];
        const report = initialReports[i];
        if (report && report.status === 'duplicate') {
          const replaced = await findVerifiedUniqueReplacement({
            conflictTitle: idea.title,
            premise: req.sourceDrivenOnly ? '' : req.premise,
            styles: req.styles,
            sources: matched,
            avoidTitles: Array.from(avoidTitles),
          });
          avoidTitles.add(replaced.idea.title);
          verifiedTitles.push({
            ...replaced.idea,
            id: idea.id,
            uniqueness: replaced.report,
          });
        } else {
          verifiedTitles.push({
            ...idea,
            ...(report ? { uniqueness: report } : {}),
          });
        }
      }
      const verifiedBlueprint: FusionBlueprint = {
        ...blueprint,
        recommendedTitles: verifiedTitles,
      };
      await storage.addFusionBlueprint(verifiedBlueprint);
      return verifiedBlueprint;
    }, 'FUSION_GENERATE_ERROR');
  });

  registerChannel<AiDetectionReport>(
    IPC_CHANNELS.DEAI_DETECT,
    async (_event, rawText, rawCustomCliches) => {
      if (typeof rawText !== 'string' || rawText.trim().length === 0) {
        return validationError('请输入待检测的小说正文');
      }
      if (rawCustomCliches !== undefined && !isStringArray(rawCustomCliches)) {
        return validationError('自定义违禁词列表格式无效');
      }
      return toSafeResult(
        () => deAi.detectAiFlavor(rawText, rawCustomCliches),
        'DEAI_DETECT_ERROR',
      );
    },
  );

  registerChannel<DeAiResult>(
    IPC_CHANNELS.DEAI_REWRITE,
    async (_event, rawText, rawOptions) => {
      if (typeof rawText !== 'string' || rawText.trim().length === 0) {
        return validationError('请输入待去 AI 味改写的小说正文');
      }
      const options = parseDeAiOptions(rawOptions);
      if (!options) {
        return validationError('去 AI 味改写配置无效');
      }
      return toSafeResult(() => deAi.rewriteDeAi(rawText, options), 'DEAI_REWRITE_ERROR');
    },
  );

  registerChannel<AppSettings>(IPC_CHANNELS.SETTINGS_SAVE, async (_event, rawSettings) => {
    const settings = parseAppSettings(rawSettings);
    if (!settings) {
      return validationError('应用设置格式无效，请检查数值范围与字段完整性');
    }
    return toSafeResult(
      () => storage.saveSettings(settings),
      'SETTINGS_SAVE_ERROR',
      [settings.llm.apiKey],
    );
  });

  registerChannel<{ latencyMs: number; model: string; preview: string }>(
    IPC_CHANNELS.SETTINGS_TEST_LLM,
    async (_event, rawSettings) => {
      const settings = parseAppSettings(rawSettings);
      if (!settings) {
        return validationError('模型设置格式无效');
      }
      if (!isCliAuthPreset(settings.llm.providerPreset)) {
        if (!isValidHttpUrl(settings.llm.baseUrl)) {
          return validationError('模型 API Base URL 无效，仅支持 http:// 或 https:// 地址');
        }
        if (settings.llm.model.length === 0) {
          return validationError('请填写模型名称后再测试连通性');
        }
      }
      return toSafeResult(
        () => testLlmConfig(settings.llm),
        'LLM_TEST_ERROR',
        [settings.llm.apiKey],
      );
    },
  );

  registerChannel<CliProviderAuthStatus>(
    IPC_CHANNELS.LLM_CLI_AUTH_STATUS,
    async (_event, rawProvider) => {
      if (!isOneOf(rawProvider, CLI_AUTH_PROVIDERS)) {
        return validationError('不支持的会员登录提供方');
      }
      return toSafeResult(
        () => getCliProviderAuthStatus(rawProvider),
        'LLM_CLI_AUTH_STATUS_ERROR',
      );
    },
  );

  registerChannel<CliProviderAuthStatus>(
    IPC_CHANNELS.LLM_CLI_AUTH_LOGIN,
    async (_event, rawProvider) => {
      if (!isOneOf(rawProvider, CLI_AUTH_PROVIDERS)) {
        return validationError('不支持的会员登录提供方');
      }
      return toSafeResult(
        () => loginCliProvider(rawProvider),
        'LLM_CLI_AUTH_LOGIN_ERROR',
      );
    },
  );

  registerChannel<CliProviderAuthStatus>(
    IPC_CHANNELS.LLM_CLI_AUTH_LOGOUT,
    async (_event, rawProvider) => {
      if (!isOneOf(rawProvider, CLI_AUTH_PROVIDERS)) {
        return validationError('不支持的会员登录提供方');
      }
      return toSafeResult(
        () => logoutCliProvider(rawProvider),
        'LLM_CLI_AUTH_LOGOUT_ERROR',
      );
    },
  );

  registerChannel<ImportTextResult | null>(IPC_CHANNELS.FILE_IMPORT_TEXT, async () => {
    try {
      return await handleImportTextFile(getMainWindow);
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : '导入文件失败';
      return {
        ok: false,
        error: { code: 'FILE_IMPORT_ERROR', message: redactSensitiveText(rawMessage) },
      };
    }
  });

  registerChannel<{ savedPath: string } | null>(
    IPC_CHANNELS.FILE_EXPORT_TEXT,
    async (_event, rawReq) => {
      const req = parseExportFileRequest(rawReq);
      if (!req) {
        return validationError('导出参数无效，仅支持 md / txt / json / csv 格式');
      }
      try {
        return await handleExportTextFile(req, getMainWindow);
      } catch (err: unknown) {
        const rawMessage = err instanceof Error ? err.message : '导出文件失败';
        return {
          ok: false,
          error: { code: 'FILE_EXPORT_ERROR', message: redactSensitiveText(rawMessage) },
        };
      }
    },
  );

  registerChannel<string>(IPC_CHANNELS.SHELL_OPEN_DATA_DIR, async () =>
    toSafeResult(async () => {
      const dataDir = storage.getDataDir();
      await fs.mkdir(dataDir, { recursive: true });
      const openErr = await shell.openPath(dataDir);
      if (openErr) {
        throw new Error(`无法打开数据目录: ${openErr}`);
      }
      return dataDir;
    }, 'SHELL_OPEN_ERROR'),
  );

  registerChannel<string>(IPC_CHANNELS.SHELL_OPEN_EXTERNAL, async (_event, rawUrl) => {
    if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
      return validationError('请提供有效的外部链接地址');
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      return validationError('外部链接格式无效');
    }
    if (parsed.protocol !== 'https:') {
      return validationError('出于安全限制，仅允许打开 https:// 协议的正版网页');
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== 'fanqienovel.com' && !host.endsWith('.fanqienovel.com')) {
      return validationError('仅支持跳转至番茄小说官网（fanqienovel.com）正版页面');
    }
    return toSafeResult(async () => {
      await shell.openExternal(parsed.toString());
      return parsed.toString();
    }, 'SHELL_OPEN_EXTERNAL_ERROR');
  });

  registerChannel<string>(IPC_CHANNELS.READER_OPEN, async (_event, rawReq) => {
    const req = parseOpenReaderRequest(rawReq);
    if (!req) {
      return validationError('内嵌阅读器参数无效');
    }
    const win = getMainWindow();
    if (!win || win.isDestroyed()) {
      return validationError('主窗口尚未就绪，无法打开内嵌阅读器');
    }
    return toSafeResult(
      () => readerView.open(win, req.url, req.bounds),
      'READER_OPEN_ERROR',
    );
  });

  registerChannel<void>(IPC_CHANNELS.READER_RESIZE, async (_event, rawBounds) => {
    const bounds = parseReaderBounds(rawBounds);
    if (!bounds) {
      return validationError('阅读器视图尺寸无效');
    }
    const win = getMainWindow();
    if (!win || win.isDestroyed()) {
      return { ok: true, data: undefined };
    }
    return toSafeResult(() => readerView.resize(win, bounds), 'READER_RESIZE_ERROR');
  });

  registerChannel<void>(IPC_CHANNELS.READER_RELOAD, async () =>
    toSafeResult(() => readerView.reload(), 'READER_RELOAD_ERROR'),
  );

  registerChannel<void>(IPC_CHANNELS.READER_CLOSE, async () =>
    toSafeResult(() => readerView.close(), 'READER_CLOSE_ERROR'),
  );
}
