import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_FANQIE_CATEGORY_URL,
  DEFAULT_FANQIE_RANKING_URL,
  DEFAULT_FANQIE_SEARCH_URL,
  DEFAULT_PROJECT,
  DEFAULT_SETTINGS,
  LEGACY_FANQIE_RANKING_URL,
  PREVIOUS_FANQIE_RANKING_URL,
} from '../../shared/constants';
import type {
  AppSettings,
  ChapterItem,
  CharacterCard,
  CreateProjectRequest,
  DeconstructedBook,
  ForeshadowItem,
  FusionBlueprint,
  NovelProject,
  ProjectSummary,
  WorkspaceState,
} from '../../shared/types';

const SCHEMA_VERSION = 1;
const MAX_FUSION_HISTORY = 30;

export interface SecretCipher {
  readonly isAvailable: () => boolean;
  readonly encrypt: (plain: string) => string;
  readonly decrypt: (cipherText: string) => string;
}

interface PersistedLlmSettings {
  providerPreset: AppSettings['llm']['providerPreset'];
  baseUrl: string;
  apiKey: string;
  apiKeyEncrypted?: string;
  model: string;
  temperature: number;
  timeoutMs: number;
}

interface PersistedAppSettings {
  llm: PersistedLlmSettings;
  fanqie: AppSettings['fanqie'];
  appearance?: AppSettings['appearance'];
}

interface VersionedEnvelope<T> {
  schemaVersion: number;
  updatedAt: string;
  seeded?: boolean;
  data: T;
}

const STARTER_DECONSTRUCTED_BOOKS: readonly DeconstructedBook[] = [
  {
    id: 'starter-decon-pr-heaven',
    bookId: 'fq-starter-9001',
    title: '《开局给天道提PR，修仙界全员热更新》',
    author: '熬夜改需求',
    category: '脑洞玄幻',
    coreHook: '全栈程序员穿进自己烂尾的修仙草稿，发现宗门大阵竟是死循环屎山，靠在线提交 Hotfix 反向掌控天道权限。',
    goldenFingerPattern: '可视化源码调试终端 + 天道权限增量提权（查注释/看堆栈报错/热更规则/Git回滚保命）',
    pacingBeats: [
      '第1章：穿书即遇宗门问责，靠一眼看穿护山大阵内存泄漏反杀长老，甩出硬核金手指。',
      '第2章：用几行空指针校验修复万年灵脉卡顿，收获全宗门震惊与第一笔算力灵石。',
      '第3章：魔道圣子上门挑衅，主角直接给对方本命法宝打上“降频限流补丁”，公开处刑立威。',
      '长线循环：发现世界新 Bug → 顺手热更新捞好处 → 高阶大能迪化脑补主角为远古道祖 → 触发更大版本迭代。',
    ],
    comedyAndMemeTechniques: [
      '用程序员黑话降维解构古老修仙法则（渡劫=线上压力测试、心魔=未捕获异常）',
      '反派一本正经念中二台词，主角像怼需求不清的产品经理一样淡定反吐槽',
      '短句快切+动作打断，避免长篇大论解释设定',
    ],
    protagonistArchetype: '表面想早点下班摆烂、实则护短且强迫症爆棚的毒舌架构师',
    dialogueRatio: 54,
    conflictDensity: 86,
    tags: ['程序员穿书', '搞笑', '硬核爽文', '对话玩梗', '热更新'],
    mode: 'local',
    analyzedAt: '2026-12-15T00:00:00.000Z',
  },
  {
    id: 'starter-decon-demon-review',
    bookId: 'fq-starter-9002',
    title: '《反派魔尊每天都在给我做代码评审》',
    author: '指针不迷路',
    category: '搞笑迪化',
    coreHook: '主角靠糊弄写出的测试脚本混成魔宗幕后高人，偏偏严谨偏执的灭世魔尊把他的随口吐槽全当无上大道疯狂迪化。',
    goldenFingerPattern: '信息差脑补变现 + 反派主动送人头/送资源型软系统（对方越信，补丁生效越离谱）',
    pacingBeats: [
      '第1章：穿成炮灰外门杂役，随手给炼丹炉写了段防死锁口诀，被微服私访的魔尊偷听当成上古丹道。',
      '第2章：正道围剿在即，主角吐槽“高并发扛不住就加缓存”，魔尊连夜建出十万分身阵反推正道。',
      '第3章：主角试图跑路却被奉为客卿长老，一边心里疯狂吐槽一边被迫接手魔宗架构重构。',
      '长线循环：主角随口摸鱼吐槽 → 魔尊深度脑补并超额执行 → 江湖传闻彻底失控 → 更大的反派主动上门求指点。',
    ],
    comedyAndMemeTechniques: [
      '双频道错位对话：主角聊“灰度发布与回滚”，魔尊听成“以杀证道与轮回因果”',
      '高频自我吐槽内心 OS 与外表淡定高人姿态形成极致反差',
      '每章结尾留一句让人笑喷的误解式悬念钩子',
    ],
    protagonistArchetype: '求生欲拉满、靠胡说八道精准踩中爽点的被动幕后黑手',
    dialogueRatio: 61,
    conflictDensity: 82,
    tags: ['迪化流', '幕后黑手', '搞笑', '反套路', '吐槽役'],
    mode: 'local',
    analyzedAt: '2026-12-15T00:00:00.000Z',
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cloneDefaultProject(): NovelProject {
  return {
    ...DEFAULT_PROJECT,
    styles: [...DEFAULT_PROJECT.styles],
  };
}

function cloneDefaultSettings(): AppSettings {
  return {
    llm: { ...DEFAULT_SETTINGS.llm },
    fanqie: { ...DEFAULT_SETTINGS.fanqie },
    appearance: {
      theme: DEFAULT_SETTINGS.appearance?.theme ?? 'daylight',
      accent: DEFAULT_SETTINGS.appearance?.accent ?? 'theme-default',
    },
  };
}

function cloneStarterBooks(): DeconstructedBook[] {
  return STARTER_DECONSTRUCTED_BOOKS.map((book) => ({
    ...book,
    pacingBeats: [...book.pacingBeats],
    comedyAndMemeTechniques: [...book.comedyAndMemeTechniques],
    tags: [...book.tags],
  }));
}

function normalizeSettings(raw: unknown, cipher?: SecretCipher): AppSettings {
  const defaults = cloneDefaultSettings();
  if (!isRecord(raw)) {
    return defaults;
  }
  const rawLlm = isRecord(raw.llm) ? raw.llm : {};
  const rawFanqie = isRecord(raw.fanqie) ? raw.fanqie : {};

  let resolvedApiKey = typeof rawLlm.apiKey === 'string' ? rawLlm.apiKey : defaults.llm.apiKey;
  if (
    typeof rawLlm.apiKeyEncrypted === 'string' &&
    rawLlm.apiKeyEncrypted.length > 0 &&
    cipher?.isAvailable()
  ) {
    try {
      resolvedApiKey = cipher.decrypt(rawLlm.apiKeyEncrypted);
    } catch {
      resolvedApiKey = '';
    }
  }

  const providerPreset =
    rawLlm.providerPreset === 'openai-oauth' ||
    rawLlm.providerPreset === 'claude-code' ||
    rawLlm.providerPreset === 'gemini' ||
    rawLlm.providerPreset === 'anthropic' ||
    rawLlm.providerPreset === 'deepseek' ||
    rawLlm.providerPreset === 'openai' ||
    rawLlm.providerPreset === 'siliconflow' ||
    rawLlm.providerPreset === 'ollama' ||
    rawLlm.providerPreset === 'custom'
      ? rawLlm.providerPreset
      : defaults.llm.providerPreset;

  const rawAppearance = isRecord(raw.appearance) ? raw.appearance : {};
  const theme =
    rawAppearance.theme === 'daylight' ||
    rawAppearance.theme === 'warm-paper' ||
    rawAppearance.theme === 'mint-eye' ||
    rawAppearance.theme === 'sakura-rose' ||
    rawAppearance.theme === 'twilight' ||
    rawAppearance.theme === 'obsidian'
      ? rawAppearance.theme
      : defaults.appearance?.theme ?? 'daylight';
  const accent =
    rawAppearance.accent === 'theme-default' ||
    rawAppearance.accent === 'orange' ||
    rawAppearance.accent === 'sky' ||
    rawAppearance.accent === 'emerald' ||
    rawAppearance.accent === 'rose' ||
    rawAppearance.accent === 'violet' ||
    rawAppearance.accent === 'amber'
      ? rawAppearance.accent
      : defaults.appearance?.accent ?? 'theme-default';

  return {
    llm: {
      providerPreset,
      baseUrl: typeof rawLlm.baseUrl === 'string' ? rawLlm.baseUrl : defaults.llm.baseUrl,
      apiKey: resolvedApiKey,
      model: typeof rawLlm.model === 'string' ? rawLlm.model : defaults.llm.model,
      temperature:
        typeof rawLlm.temperature === 'number' && Number.isFinite(rawLlm.temperature)
          ? Math.min(2, Math.max(0, rawLlm.temperature))
          : defaults.llm.temperature,
      timeoutMs:
        typeof rawLlm.timeoutMs === 'number' && Number.isFinite(rawLlm.timeoutMs)
          ? Math.min(300000, Math.max(1000, Math.round(rawLlm.timeoutMs)))
          : defaults.llm.timeoutMs,
    },
    fanqie: {
      rankingApiTemplate:
        typeof rawFanqie.rankingApiTemplate === 'string' && rawFanqie.rankingApiTemplate.trim().length > 0
          ? rawFanqie.rankingApiTemplate.trim() === LEGACY_FANQIE_RANKING_URL ||
            rawFanqie.rankingApiTemplate.trim() === PREVIOUS_FANQIE_RANKING_URL
            ? DEFAULT_FANQIE_RANKING_URL
            : rawFanqie.rankingApiTemplate.trim()
          : defaults.fanqie.rankingApiTemplate,
      categoryApiTemplate:
        typeof rawFanqie.categoryApiTemplate === 'string' && rawFanqie.categoryApiTemplate.trim().length > 0
          ? rawFanqie.categoryApiTemplate.trim()
          : DEFAULT_FANQIE_CATEGORY_URL,
      searchApiTemplate:
        typeof rawFanqie.searchApiTemplate === 'string' && rawFanqie.searchApiTemplate.trim().length > 0
          ? rawFanqie.searchApiTemplate.trim()
          : DEFAULT_FANQIE_SEARCH_URL,
      timeoutMs:
        typeof rawFanqie.timeoutMs === 'number' && Number.isFinite(rawFanqie.timeoutMs)
          ? Math.min(60000, Math.max(1000, Math.round(rawFanqie.timeoutMs)))
          : defaults.fanqie.timeoutMs,
      minIntervalMs:
        typeof rawFanqie.minIntervalMs === 'number' && Number.isFinite(rawFanqie.minIntervalMs)
          ? Math.min(30000, Math.max(0, Math.round(rawFanqie.minIntervalMs)))
          : defaults.fanqie.minIntervalMs,
      enableOfflineFallback:
        typeof rawFanqie.enableOfflineFallback === 'boolean'
          ? rawFanqie.enableOfflineFallback
          : defaults.fanqie.enableOfflineFallback,
    },
    appearance: {
      theme,
      accent,
    },
  };
}

function normalizeProject(raw: unknown): NovelProject {
  const defaults = cloneDefaultProject();
  if (!isRecord(raw)) {
    return defaults;
  }
  const targetPlatform =
    raw.targetPlatform === 'fanqie' ||
    raw.targetPlatform === 'qidian' ||
    raw.targetPlatform === 'feilu' ||
    raw.targetPlatform === 'custom'
      ? raw.targetPlatform
      : defaults.targetPlatform;

  const styles = Array.isArray(raw.styles)
    ? raw.styles.filter((item: unknown): item is string => typeof item === 'string' && item.trim().length > 0)
    : defaults.styles;

  return {
    id: typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id : defaults.id,
    title: typeof raw.title === 'string' ? raw.title : defaults.title,
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : defaults.subtitle,
    premise: typeof raw.premise === 'string' ? raw.premise : defaults.premise,
    styles: styles.length > 0 ? [...styles] : defaults.styles,
    targetPlatform,
    goldenFinger: typeof raw.goldenFinger === 'string' ? raw.goldenFinger : defaults.goldenFinger,
    draftText: typeof raw.draftText === 'string' ? raw.draftText : defaults.draftText,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : defaults.updatedAt,
  };
}

interface ProjectRegistryData {
  activeProjectId: string;
  projects: NovelProject[];
}

interface ProjectAssetsData {
  chapters: ChapterItem[];
  characters: CharacterCard[];
  foreshadows: ForeshadowItem[];
}

function sanitizeProjectId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length > 0 ? cleaned : 'default';
}

function countNonWhitespaceChars(text: string): number {
  return text.replace(/\s+/g, '').length;
}

function buildStarterAssets(project: NovelProject): ProjectAssetsData {
  const now = new Date().toISOString();
  if (project.id === DEFAULT_PROJECT.id) {
    return {
      chapters: [
        {
          id: 'ch-starter-1',
          chapterNo: 1,
          title: '第1章：刚穿进自己写的屎山，掌门就拿死循环大阵怼我脸？',
          outlineHook: '林默一睁眼正跪在诛仙大殿，掌门玄霄子开启护山大阵准备当场炼化他。',
          outlineConflict: '剑阵杀机四伏，视野里却弹出满屏红字报错：护山大阵第42行存在无限嵌套循环。',
          outlinePayoff: '林默当场指出内存泄漏漏洞并塞入校验补丁，大阵蓝屏熄火，掌门瞳孔地震。',
          memeLine: '“掌门，你这阵法连空指针校验都没写，真不怕天道把全宗门进程直接Kill掉？”',
          content: project.draftText,
          status: 'draft',
          updatedAt: now,
        },
      ],
      characters: [
        {
          id: 'char-starter-1',
          name: '林默',
          role: 'protagonist',
          archetype: '毒舌全栈架构师 × 烂尾作者',
          traits: ['代码洁癖', '护短', '情绪稳定', '死感吐槽'],
          catchphrase: '“这玩意儿也能跑通？上线前谁批的？”',
          currentState: '刚穿入青云宗诛仙大殿，激活天道源码热更新终端（Lv.1）',
          notes: '只想早点修完线上 Bug 回现代补觉，却总被各路大佬脑补成太上道祖。',
        },
        {
          id: 'char-starter-2',
          name: '玄霄子',
          role: 'antagonist',
          archetype: '严肃古板、极易迪化脑补的一宗掌门',
          traits: ['爱面子', '脑补大师', '护宗心切'],
          catchphrase: '“狂徒休得妄言……等等，此阵果真有缺？！”',
          currentState: '青云宗掌门，刚因护山大阵蓝屏陷入自我怀疑',
          notes: '前期担当送脸反派，中期转变为林默头号迷弟兼免费运维甲方。',
        },
      ],
      foreshadows: [
        {
          id: 'fs-starter-1',
          title: '当年草稿里留下的周二定时重启后门',
          detail: '灭世魔尊的本命魔剑代码是林默熬夜复制粘贴的半成品，每周二午时会触发强制黑屏重启。',
          plantedChapter: 1,
          status: 'open',
        },
        {
          id: 'fs-starter-2',
          title: '天道热更新日志全大陆公开播报',
          detail: '每次提交 P0 级 Hotfix，天道都会把 Commit Message 投屏到各大宗门玉简，引发正魔两道疯狂解读。',
          plantedChapter: 1,
          status: 'open',
        },
      ],
    };
  }

  return {
    chapters: [
      {
        id: `ch-${Date.now()}-1`,
        chapterNo: 1,
        title: '第1章：开局直入高冲突现场',
        outlineHook: '开篇 300 字内抛出主角困境与反差身份，亮出核心金手指。',
        outlineConflict: '反派或规则危机当面施压，常规手段完全无解。',
        outlinePayoff: '主角用独特外挂或信息差反手破局，收获首波爽点与震惊值。',
        memeLine: '“规则是你们定的，可漏洞是我先发现的。”',
        content: project.draftText || '',
        status: project.draftText ? 'draft' : 'outline',
        updatedAt: now,
      },
    ],
    characters: [],
    foreshadows: [],
  };
}

function normalizeChapterItem(raw: unknown, fallbackNo: number): ChapterItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.title !== 'string') {
    return null;
  }
  const status =
    raw.status === 'outline' || raw.status === 'draft' || raw.status === 'polished'
      ? raw.status
      : typeof raw.content === 'string' && raw.content.trim().length > 0
        ? 'draft'
        : 'outline';
  return {
    id: raw.id.trim() || `ch-${Date.now()}-${fallbackNo}`,
    chapterNo:
      typeof raw.chapterNo === 'number' && Number.isFinite(raw.chapterNo) && raw.chapterNo >= 1
        ? Math.floor(raw.chapterNo)
        : fallbackNo,
    title: raw.title.trim() || `第${fallbackNo}章`,
    outlineHook: typeof raw.outlineHook === 'string' ? raw.outlineHook : '',
    outlineConflict: typeof raw.outlineConflict === 'string' ? raw.outlineConflict : '',
    outlinePayoff: typeof raw.outlinePayoff === 'string' ? raw.outlinePayoff : '',
    memeLine: typeof raw.memeLine === 'string' ? raw.memeLine : '',
    content: typeof raw.content === 'string' ? raw.content : '',
    status,
    ...(typeof raw.aiScore === 'number' && Number.isFinite(raw.aiScore)
      ? { aiScore: Math.min(100, Math.max(0, Math.round(raw.aiScore))) }
      : {}),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

function normalizeCharacterCard(raw: unknown): CharacterCard | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null;
  }
  const role =
    raw.role === 'protagonist' ||
    raw.role === 'antagonist' ||
    raw.role === 'ally' ||
    raw.role === 'mentor' ||
    raw.role === 'other'
      ? raw.role
      : 'other';
  const traits = Array.isArray(raw.traits)
    ? raw.traits.filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0)
    : [];
  return {
    id: raw.id.trim() || `char-${Date.now()}`,
    name: raw.name.trim(),
    role,
    archetype: typeof raw.archetype === 'string' ? raw.archetype : '',
    traits,
    catchphrase: typeof raw.catchphrase === 'string' ? raw.catchphrase : '',
    currentState: typeof raw.currentState === 'string' ? raw.currentState : '',
    notes: typeof raw.notes === 'string' ? raw.notes : '',
  };
}

function normalizeForeshadowItem(raw: unknown): ForeshadowItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.title !== 'string') {
    return null;
  }
  const status = raw.status === 'resolved' ? 'resolved' : 'open';
  return {
    id: raw.id.trim() || `fs-${Date.now()}`,
    title: raw.title.trim(),
    detail: typeof raw.detail === 'string' ? raw.detail : '',
    plantedChapter:
      typeof raw.plantedChapter === 'number' && Number.isFinite(raw.plantedChapter)
        ? Math.max(1, Math.floor(raw.plantedChapter))
        : 1,
    ...(typeof raw.resolvedChapter === 'number' && Number.isFinite(raw.resolvedChapter)
      ? { resolvedChapter: Math.max(1, Math.floor(raw.resolvedChapter)) }
      : {}),
    status,
  };
}

function isErrnoException(err: unknown): err is NodeJS.ErrnoException {
  return err instanceof Error && 'code' in err;
}

export async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  const dir = path.dirname(filePath);
  const nonce = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const tmpPath = `${filePath}.${nonce}.tmp`;
  await fs.mkdir(dir, { recursive: true });
  try {
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmpPath, filePath);
  } catch (err: unknown) {
    await fs.rm(tmpPath, { force: true }).catch(() => undefined);
    throw err;
  }
}

export class StorageService {
  private readonly dataDir: string;
  private readonly secretCipher?: SecretCipher;
  private writeQueue: Promise<void> = Promise.resolve();

  public constructor(dataDir: string, secretCipher?: SecretCipher) {
    this.dataDir = path.resolve(dataDir);
    this.secretCipher = secretCipher;
  }

  private toPersistedSettings(settings: AppSettings): PersistedAppSettings {
    const trimmedKey = settings.llm.apiKey.trim();
    if (trimmedKey.length > 0 && this.secretCipher?.isAvailable()) {
      try {
        const encrypted = this.secretCipher.encrypt(trimmedKey);
        return {
          llm: {
            ...settings.llm,
            apiKey: '',
            apiKeyEncrypted: encrypted,
          },
          fanqie: { ...settings.fanqie },
          appearance: settings.appearance ? { ...settings.appearance } : undefined,
        };
      } catch {
        // Fall through to plain storage if OS keychain encryption fails unexpectedly
      }
    }
    return {
      llm: { ...settings.llm },
      fanqie: { ...settings.fanqie },
      appearance: settings.appearance ? { ...settings.appearance } : undefined,
    };
  }

  public getDataDir(): string {
    return this.dataDir;
  }

  private filePath(fileName: string): string {
    return path.join(this.dataDir, fileName);
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(task, task);
    this.writeQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async readEnvelope<T>(fileName: string): Promise<VersionedEnvelope<T> | null> {
    const targetPath = this.filePath(fileName);
    try {
      const content = await fs.readFile(targetPath, 'utf8');
      const parsed: unknown = JSON.parse(content);
      if (!isRecord(parsed) || typeof parsed.schemaVersion !== 'number' || !('data' in parsed)) {
        await this.backupCorruptFile(targetPath);
        return null;
      }
      return {
        schemaVersion: parsed.schemaVersion,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        seeded: typeof parsed.seeded === 'boolean' ? parsed.seeded : undefined,
        data: parsed.data as T,
      };
    } catch (err: unknown) {
      if (isErrnoException(err) && err.code === 'ENOENT') {
        return null;
      }
      await this.backupCorruptFile(targetPath);
      return null;
    }
  }

  private async backupCorruptFile(targetPath: string): Promise<void> {
    const backupPath = `${targetPath}.corrupt.${Date.now()}`;
    await fs.rename(targetPath, backupPath).catch(() => undefined);
  }

  private async writeEnvelope<T>(fileName: string, data: T, seeded?: boolean): Promise<void> {
    const envelope: VersionedEnvelope<T> = {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      ...(seeded !== undefined ? { seeded } : {}),
      data,
    };
    await writeJsonAtomic(this.filePath(fileName), envelope);
  }

  private async loadOrSeedProject(): Promise<NovelProject> {
    const existing = await this.readEnvelope<unknown>('project.json');
    if (existing) {
      return normalizeProject(existing.data);
    }
    const seeded = cloneDefaultProject();
    await this.writeEnvelope('project.json', seeded);
    return seeded;
  }

  private async loadOrSeedDeconstructedBooks(): Promise<DeconstructedBook[]> {
    const existing = await this.readEnvelope<unknown>('deconstructed-books.json');
    if (existing && Array.isArray(existing.data)) {
      const books = existing.data.filter((item: unknown): item is DeconstructedBook => isRecord(item) && typeof item.id === 'string' && typeof item.title === 'string');
      if (books.length > 0 || existing.seeded === true) {
        return books;
      }
    }
    const starters = cloneStarterBooks();
    await this.writeEnvelope('deconstructed-books.json', starters, true);
    return starters;
  }

  private async loadFusionHistory(): Promise<FusionBlueprint[]> {
    const existing = await this.readEnvelope<unknown>('fusion-history.json');
    if (existing && Array.isArray(existing.data)) {
      return existing.data
        .filter((item: unknown): item is FusionBlueprint => isRecord(item) && typeof item.id === 'string' && typeof item.logline === 'string')
        .slice(0, MAX_FUSION_HISTORY);
    }
    return [];
  }

  private assetsFileName(projectId: string): string {
    return `project-assets-${sanitizeProjectId(projectId)}.json`;
  }

  private async loadOrSeedProjectRegistry(): Promise<ProjectRegistryData> {
    const existing = await this.readEnvelope<unknown>('projects.json');
    if (existing && isRecord(existing.data)) {
      const rawData = existing.data;
      if (Array.isArray(rawData.projects)) {
        const normalizedProjects = rawData.projects
          .map((item: unknown) => normalizeProject(item))
          .filter((item) => item.id.trim().length > 0);
        if (normalizedProjects.length > 0) {
          const candidateActiveId =
            typeof rawData.activeProjectId === 'string' ? rawData.activeProjectId : '';
          const activeId =
            candidateActiveId.length > 0 &&
            normalizedProjects.some((p) => p.id === candidateActiveId)
              ? candidateActiveId
              : normalizedProjects[0].id;
          return { activeProjectId: activeId, projects: normalizedProjects };
        }
      }
    }

    const legacyProject = await this.loadOrSeedProject();
    const seededRegistry: ProjectRegistryData = {
      activeProjectId: legacyProject.id,
      projects: [legacyProject],
    };
    await this.writeEnvelope('projects.json', seededRegistry);
    return seededRegistry;
  }

  private async loadOrSeedProjectAssets(project: NovelProject): Promise<ProjectAssetsData> {
    const fileName = this.assetsFileName(project.id);
    const existing = await this.readEnvelope<unknown>(fileName);
    if (existing && isRecord(existing.data)) {
      const rawChapters = Array.isArray(existing.data.chapters) ? existing.data.chapters : [];
      const rawCharacters = Array.isArray(existing.data.characters) ? existing.data.characters : [];
      const rawForeshadows = Array.isArray(existing.data.foreshadows) ? existing.data.foreshadows : [];
      const chapters = rawChapters
        .map((item, idx) => normalizeChapterItem(item, idx + 1))
        .filter((item): item is ChapterItem => item !== null)
        .map((item, idx) => ({ ...item, chapterNo: idx + 1 }));
      const characters = rawCharacters
        .map((item) => normalizeCharacterCard(item))
        .filter((item): item is CharacterCard => item !== null);
      const foreshadows = rawForeshadows
        .map((item) => normalizeForeshadowItem(item))
        .filter((item): item is ForeshadowItem => item !== null);
      return { chapters, characters, foreshadows };
    }
    const seeded = buildStarterAssets(project);
    await this.writeEnvelope(fileName, seeded, true);
    return seeded;
  }

  private async buildProjectSummaries(projects: readonly NovelProject[]): Promise<ProjectSummary[]> {
    return Promise.all(
      projects.map(async (proj) => {
        const assets = await this.loadOrSeedProjectAssets(proj);
        const totalWordCount = assets.chapters.reduce(
          (sum, ch) => sum + countNonWhitespaceChars(ch.content),
          0,
        );
        return {
          id: proj.id,
          title: proj.title,
          subtitle: proj.subtitle,
          targetPlatform: proj.targetPlatform,
          chapterCount: assets.chapters.length,
          totalWordCount,
          updatedAt: proj.updatedAt,
        };
      }),
    );
  }

  private async assembleWorkspaceState(): Promise<WorkspaceState> {
    await fs.mkdir(this.dataDir, { recursive: true });
    const [registry, settings, deconstructedBooks, fusionHistory] = await Promise.all([
      this.loadOrSeedProjectRegistry(),
      this.readOrSeedSettings(),
      this.loadOrSeedDeconstructedBooks(),
      this.loadFusionHistory(),
    ]);

    const activeProject =
      registry.projects.find((p) => p.id === registry.activeProjectId) ?? registry.projects[0];
    const [assets, projectSummaries] = await Promise.all([
      this.loadOrSeedProjectAssets(activeProject),
      this.buildProjectSummaries(registry.projects),
    ]);

    return {
      project: activeProject,
      projects: projectSummaries,
      chapters: assets.chapters,
      characters: assets.characters,
      foreshadows: assets.foreshadows,
      deconstructedBooks,
      fusionHistory,
      settings,
      dataDir: this.dataDir,
    };
  }

  public async loadWorkspace(): Promise<WorkspaceState> {
    return this.enqueue(async () => this.assembleWorkspaceState());
  }

  private async readOrSeedSettings(): Promise<AppSettings> {
    const existing = await this.readEnvelope<unknown>('settings.json');
    if (existing) {
      const normalized = normalizeSettings(existing.data, this.secretCipher);
      // 若磁盘上仍为旧版明文密钥且当前支持 safeStorage，自动平滑迁移加密落盘
      if (
        isRecord(existing.data) &&
        isRecord(existing.data.llm) &&
        typeof existing.data.llm.apiKey === 'string' &&
        existing.data.llm.apiKey.trim().length > 0 &&
        this.secretCipher?.isAvailable()
      ) {
        await this.writeEnvelope('settings.json', this.toPersistedSettings(normalized));
      }
      return normalized;
    }
    const defaults = cloneDefaultSettings();
    await this.writeEnvelope('settings.json', this.toPersistedSettings(defaults));
    return defaults;
  }

  public async updateProject(patch: Partial<NovelProject>): Promise<NovelProject> {
    return this.enqueue(async () => {
      const registry = await this.loadOrSeedProjectRegistry();
      const current =
        registry.projects.find((p) => p.id === registry.activeProjectId) ?? registry.projects[0];
      const merged: NovelProject = normalizeProject({
        ...current,
        ...patch,
        id: current.id,
        styles: patch.styles ? [...patch.styles] : [...current.styles],
        updatedAt: new Date().toISOString(),
      });
      const updatedProjects = registry.projects.map((p) => (p.id === merged.id ? merged : p));
      await Promise.all([
        this.writeEnvelope('project.json', merged),
        this.writeEnvelope('projects.json', {
          activeProjectId: merged.id,
          projects: updatedProjects,
        }),
      ]);
      return merged;
    });
  }

  public async createProject(req: CreateProjectRequest): Promise<WorkspaceState> {
    return this.enqueue(async () => {
      const registry = await this.loadOrSeedProjectRegistry();
      const now = new Date().toISOString();
      const newProject = normalizeProject({
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: req.title.trim() || '《未命名新作》',
        subtitle: req.subtitle?.trim() || '番茄原创爆款新作工程',
        premise: req.premise?.trim() || '',
        goldenFinger: req.goldenFinger?.trim() || '',
        styles: req.styles && req.styles.length > 0 ? [...req.styles] : ['爽文', '反套路'],
        targetPlatform: req.targetPlatform ?? 'fanqie',
        draftText: '',
        updatedAt: now,
      });

      const nextProjects = [newProject, ...registry.projects];
      await Promise.all([
        this.writeEnvelope('project.json', newProject),
        this.writeEnvelope('projects.json', {
          activeProjectId: newProject.id,
          projects: nextProjects,
        }),
        this.writeEnvelope(this.assetsFileName(newProject.id), buildStarterAssets(newProject), true),
      ]);
      return this.assembleWorkspaceState();
    });
  }

  public async switchProject(projectId: string): Promise<WorkspaceState> {
    return this.enqueue(async () => {
      const registry = await this.loadOrSeedProjectRegistry();
      const target = registry.projects.find((p) => p.id === projectId);
      if (!target) {
        throw new Error('目标项目不存在，请刷新工作区后重试');
      }
      await Promise.all([
        this.writeEnvelope('project.json', target),
        this.writeEnvelope('projects.json', {
          activeProjectId: target.id,
          projects: registry.projects,
        }),
      ]);
      return this.assembleWorkspaceState();
    });
  }

  public async deleteProject(projectId: string): Promise<WorkspaceState> {
    return this.enqueue(async () => {
      const registry = await this.loadOrSeedProjectRegistry();
      if (registry.projects.length <= 1) {
        throw new Error('至少需要保留 1 个创作项目，无法删除最后一个工程');
      }
      const remaining = registry.projects.filter((p) => p.id !== projectId);
      if (remaining.length === registry.projects.length) {
        throw new Error('未找到待删除的项目');
      }
      const nextActive =
        registry.activeProjectId === projectId
          ? remaining[0]
          : remaining.find((p) => p.id === registry.activeProjectId) ?? remaining[0];
      await Promise.all([
        this.writeEnvelope('project.json', nextActive),
        this.writeEnvelope('projects.json', {
          activeProjectId: nextActive.id,
          projects: remaining,
        }),
        fs.rm(this.filePath(this.assetsFileName(projectId)), { force: true }).catch(() => undefined),
      ]);
      return this.assembleWorkspaceState();
    });
  }

  public async getActiveChapters(): Promise<ChapterItem[]> {
    return this.enqueue(async () => {
      const registry = await this.loadOrSeedProjectRegistry();
      const active =
        registry.projects.find((p) => p.id === registry.activeProjectId) ?? registry.projects[0];
      const assets = await this.loadOrSeedProjectAssets(active);
      return assets.chapters;
    });
  }

  public async saveChapters(chapters: ChapterItem[]): Promise<ChapterItem[]> {
    return this.enqueue(async () => {
      const registry = await this.loadOrSeedProjectRegistry();
      const active =
        registry.projects.find((p) => p.id === registry.activeProjectId) ?? registry.projects[0];
      const assets = await this.loadOrSeedProjectAssets(active);
      const normalized = chapters
        .map((ch, idx) => normalizeChapterItem(ch, idx + 1))
        .filter((ch): ch is ChapterItem => ch !== null)
        .map((ch, idx) => ({ ...ch, chapterNo: idx + 1 }));
      await this.writeEnvelope(
        this.assetsFileName(active.id),
        { ...assets, chapters: normalized },
        true,
      );
      return normalized;
    });
  }

  public async saveCharacters(characters: CharacterCard[]): Promise<CharacterCard[]> {
    return this.enqueue(async () => {
      const registry = await this.loadOrSeedProjectRegistry();
      const active =
        registry.projects.find((p) => p.id === registry.activeProjectId) ?? registry.projects[0];
      const assets = await this.loadOrSeedProjectAssets(active);
      const normalized = characters
        .map((c) => normalizeCharacterCard(c))
        .filter((c): c is CharacterCard => c !== null);
      await this.writeEnvelope(
        this.assetsFileName(active.id),
        { ...assets, characters: normalized },
        true,
      );
      return normalized;
    });
  }

  public async saveForeshadows(foreshadows: ForeshadowItem[]): Promise<ForeshadowItem[]> {
    return this.enqueue(async () => {
      const registry = await this.loadOrSeedProjectRegistry();
      const active =
        registry.projects.find((p) => p.id === registry.activeProjectId) ?? registry.projects[0];
      const assets = await this.loadOrSeedProjectAssets(active);
      const normalized = foreshadows
        .map((f) => normalizeForeshadowItem(f))
        .filter((f): f is ForeshadowItem => f !== null);
      await this.writeEnvelope(
        this.assetsFileName(active.id),
        { ...assets, foreshadows: normalized },
        true,
      );
      return normalized;
    });
  }

  public async getSettings(): Promise<AppSettings> {
    return this.enqueue(async () => this.readOrSeedSettings());
  }

  public async saveSettings(settings: AppSettings): Promise<AppSettings> {
    return this.enqueue(async () => {
      const normalized = normalizeSettings(settings, this.secretCipher);
      await this.writeEnvelope('settings.json', this.toPersistedSettings(normalized));
      return normalized;
    });
  }

  public async getDeconstructedBooks(): Promise<DeconstructedBook[]> {
    return this.enqueue(async () => this.loadOrSeedDeconstructedBooks());
  }

  public async addDeconstructedBook(book: DeconstructedBook): Promise<DeconstructedBook[]> {
    return this.enqueue(async () => {
      const current = await this.loadOrSeedDeconstructedBooks();
      const filtered = current.filter(
        (item) => item.bookId !== book.bookId && item.id !== book.id,
      );
      const next: DeconstructedBook[] = [
        {
          ...book,
          pacingBeats: [...book.pacingBeats],
          comedyAndMemeTechniques: [...book.comedyAndMemeTechniques],
          tags: [...book.tags],
        },
        ...filtered,
      ];
      await this.writeEnvelope('deconstructed-books.json', next, true);
      return next;
    });
  }

  public async removeDeconstructedBook(id: string): Promise<DeconstructedBook[]> {
    return this.enqueue(async () => {
      const current = await this.loadOrSeedDeconstructedBooks();
      const next = current.filter((item) => item.id !== id && item.bookId !== id);
      await this.writeEnvelope('deconstructed-books.json', next, true);
      return next;
    });
  }

  public async addFusionBlueprint(blueprint: FusionBlueprint): Promise<FusionBlueprint[]> {
    return this.enqueue(async () => {
      const current = await this.loadFusionHistory();
      const deduped = current.filter((item) => item.id !== blueprint.id);
      const next = [blueprint, ...deduped].slice(0, MAX_FUSION_HISTORY);
      await this.writeEnvelope('fusion-history.json', next);
      return next;
    });
  }

  public async replaceBlueprintTitleIdea(
    blueprintId: string,
    targetIdeaId: string,
    nextIdea: FusionBlueprint['recommendedTitles'][number],
  ): Promise<FusionBlueprint | null> {
    return this.enqueue(async () => {
      const current = await this.loadFusionHistory();
      let updatedTarget: FusionBlueprint | null = null;
      const next = current.map((item) => {
        if (item.id !== blueprintId) {
          return item;
        }
        updatedTarget = {
          ...item,
          recommendedTitles: item.recommendedTitles.map((t) =>
            t.id === targetIdeaId ? { ...nextIdea, id: targetIdeaId } : t,
          ),
        };
        return updatedTarget;
      });
      if (!updatedTarget) {
        return null;
      }
      await this.writeEnvelope('fusion-history.json', next);
      return updatedTarget;
    });
  }

  public async getKnownLocalTitles(): Promise<
    Array<{ title: string; category?: string; author?: string; label: string }>
  > {
    return this.enqueue(async () => {
      const [registry, deconstructed] = await Promise.all([
        this.loadOrSeedProjectRegistry(),
        this.loadOrSeedDeconstructedBooks(),
      ]);
      const entries: Array<{ title: string; category?: string; author?: string; label: string }> = [];
      for (const book of deconstructed) {
        entries.push({
          title: book.title,
          category: book.category,
          author: book.author,
          label: '拆书参考库',
        });
      }
      for (const proj of registry.projects) {
        if (proj.id !== registry.activeProjectId) {
          entries.push({
            title: proj.title,
            category: proj.styles.slice(0, 2).join('/'),
            label: '本地已有作品工程',
          });
        }
      }
      return entries;
    });
  }
}
