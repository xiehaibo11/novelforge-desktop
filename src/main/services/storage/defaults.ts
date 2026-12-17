import { DEFAULT_PROJECT, DEFAULT_SETTINGS } from '../../../shared/constants';
import type { AppSettings, DeconstructedBook, NovelProject } from '../../../shared/types';
import { createEmptyStoryLedger } from '../writerQualityHelpers';
import type { ProjectAssetsData } from './types';

export const STARTER_DECONSTRUCTED_BOOKS: readonly DeconstructedBook[] = [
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

export function cloneDefaultProject(): NovelProject {
  return {
    ...DEFAULT_PROJECT,
    styles: [...DEFAULT_PROJECT.styles],
  };
}

export function cloneDefaultSettings(): AppSettings {
  return {
    llm: { ...DEFAULT_SETTINGS.llm },
    fanqie: { ...DEFAULT_SETTINGS.fanqie },
    appearance: {
      theme: DEFAULT_SETTINGS.appearance?.theme ?? 'daylight',
      accent: DEFAULT_SETTINGS.appearance?.accent ?? 'theme-default',
    },
  };
}

export function cloneStarterBooks(): DeconstructedBook[] {
  return STARTER_DECONSTRUCTED_BOOKS.map((book) => ({
    ...book,
    pacingBeats: [...book.pacingBeats],
    comedyAndMemeTechniques: [...book.comedyAndMemeTechniques],
    tags: [...book.tags],
  }));
}

export function buildStarterAssets(project: NovelProject): ProjectAssetsData {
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
      storyLedger: {
        currentTimeLocation: '青云宗 · 诛仙大殿',
        protagonistState: '刚穿进自己写的草稿，激活天道源码热更新终端 Lv.1，无伤',
        inventory: ['天道源码热更新终端（Lv.1）', '杂役弟子令牌'],
        worldRules: [
          '整个修仙界底层照搬主角当年写的草稿代码，所有大阵与法宝均可被检测出逻辑漏洞',
          '每次热更新提交都会留下公开变更日志，引起高阶大能迪化脑补',
        ],
        styleSample: '',
        chapterEvents: [],
        updatedAt: now,
      },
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
    storyLedger: createEmptyStoryLedger(now),
  };
}
