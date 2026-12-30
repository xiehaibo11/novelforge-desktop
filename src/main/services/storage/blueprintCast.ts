import type { CharacterCard, FusionBlueprint, FusionGenreFocus } from '../../../shared/types';
import { extractAntagonistName, extractProtagonistName } from './blueprintNames';

export interface GenreSupportPair {
  readonly ally: {
    readonly name: string;
    readonly archetype: string;
    readonly traits: string[];
    readonly state: string;
  };
  readonly mentor: {
    readonly name: string;
    readonly archetype: string;
    readonly traits: string[];
    readonly state: string;
  };
}

/** 不配现成台词：每本书都一样的话，会被 AI 原样抄进正文。说话的样子由身份和性格标签来定 */
export const GENRE_SUPPORTING_CAST: Readonly<Record<FusionGenreFocus, GenreSupportPair>> = {
  xuanhuan: {
    ally: {
      name: '苏青禾',
      archetype: '同门务实杂役/药园消息通（头脑灵活、重情重义）',
      traits: ['消息灵通', '机警护短', '嘴碎心细'],
      state: '第1–2章在主角身边提供宗门暗线消息与照应',
    },
    mentor: {
      name: '沈长老',
      archetype: '藏经阁/外门幕后高人（识货惜才、不动声色护短）',
      traits: ['深不可测', '爱才如命', '看破不说破'],
      state: '第2–3章因主角展现异常天赋或破局异象而悄然现身关注',
    },
  },
  urban: {
    ally: {
      name: '许嘉言',
      archetype: '精明干练的早期合伙人/情报搭档',
      traits: ['执行力强', '算账极快', '忠诚靠谱'],
      state: '第1–2章协助主角核验底牌并对接关键人脉',
    },
    mentor: {
      name: '唐振邦',
      archetype: '隐居幕后的顶级资本/行业泰斗',
      traits: ['老辣毒辣', '惜才重诺', '不怒自威'],
      state: '第2–3章注意到主角搅动行业格局后主动下场试探',
    },
  },
  suspense: {
    ally: {
      name: '林小满',
      archetype: '细心敏锐的同行幸存者/线索记录员',
      traits: ['观察入微', '胆大心细', '关键时刻敢赌'],
      state: '第1–2章在诡异现场与主角互通细节线索',
    },
    mentor: {
      name: '周先生',
      archetype: '神秘的规则调查局/幕后引路人',
      traits: ['城府极深', '掌握禁忌档案', '言语留白'],
      state: '第2–3章暗中评估主角价值并抛出更大局势真相',
    },
  },
  history: {
    ally: {
      name: '阿砚',
      archetype: '机敏忠诚的随从/民间百事通',
      traits: ['腿脚勤快', '熟悉市井', '忠心护主'],
      state: '第1–2章为主角跑腿打探风声并落实初期布局',
    },
    mentor: {
      name: '裴尚书',
      archetype: '久经宦海的朝堂重臣/暗中考校者',
      traits: ['老谋深算', '爱惜实干之才', '喜怒不形于色'],
      state: '第2–3章听闻主角破局策论后暗中关注并抛出橄榄枝',
    },
  },
  scifi: {
    ally: {
      name: '程星野',
      archetype: '动手能力拉满的机械/数据改造搭档',
      traits: ['极客执着', '冷静靠谱', '关键时刻顶得住'],
      state: '第1–2章协助主角改装装备与守卫据点',
    },
    mentor: {
      name: '秦指挥',
      archetype: '先行者战区高层/铁血掌权者',
      traits: ['铁腕务实', '只认战力与结果', '格局宏大'],
      state: '第2–3章因主角刷新全服公告而主动联络',
    },
  },
  romance: {
    ally: {
      name: '温知意',
      archetype: '清醒毒舌的闺蜜/金牌公关搭档',
      traits: ['护短嘴利', '反应极快', '拎得清'],
      state: '第1–2章帮主角拆招并反手整理关键筹码',
    },
    mentor: {
      name: '傅砚深',
      archetype: '气场冷峻的顶层掌权人/双强博弈对手兼盟友',
      traits: ['克制深沉', '一眼看透人心', '反差偏爱'],
      state: '第2–3章在公开场合目睹主角反杀后主动入局试探',
    },
  },
  'coder-isekai': {
    ally: {
      name: '陆小川',
      archetype: '崇拜主角的外门小师弟/人形日志记录仪',
      traits: ['脑补拉满', '跑腿最快', '忠实捧哏'],
      state: '第1–2章紧跟主角打下手并把主角吐槽脑补成绝世大道',
    },
    mentor: {
      name: '墨渊老祖',
      archetype: '闭关千年的宗门/魔道顶级大佬（重度迪化）',
      traits: ['位高权重', '极致脑补', '护短大方'],
      state: '第2–3章感应到天道热更新日志后亲自出关抢着拜师/护短',
    },
  },
  auto: {
    ally: {
      name: '苏青禾',
      archetype: '务实机敏的早期知情搭档/消息通',
      traits: ['消息灵通', '机警靠谱', '嘴快心细'],
      state: '第1–2章在主角身侧递交关键线索并协助破局',
    },
    mentor: {
      name: '沈观澜',
      archetype: '坐镇高层的幕后见证人/惜才大佬',
      traits: ['深藏不露', '眼光毒辣', '暗中护短'],
      state: '第2–3章因主角连续破局而现身试探并牵出更大地图',
    },
  },
  'free-mix': {
    ally: {
      name: '林知夏',
      archetype: '头脑清醒的跨界搭档/情报支援',
      traits: ['反应快', '务实护短', '擅长补位'],
      state: '第1–2章与主角建立信任并补充外围视野',
    },
    mentor: {
      name: '顾长风',
      archetype: '高阶势力话事人/暗中观察的顶级棋手',
      traits: ['城府深沉', '惜才务实', '掌握核心规则'],
      state: '第2–3章因主角打破旧秩序而亲自下场接触',
    },
  },
};

export function extractCharactersFromBlueprint(blueprint: FusionBlueprint): CharacterCard[] {
  const protagName = extractProtagonistName(blueprint.protagonistCard, blueprint.openingSample);
  const rivalName = extractAntagonistName(blueprint, protagName);
  const firstMeme = blueprint.goldenThreeChapters[0]?.memeLine?.trim() ?? '';
  const firstConflict = blueprint.goldenThreeChapters[0]?.conflict?.trim() ?? '';
  const secondConflict = blueprint.goldenThreeChapters[1]?.conflict?.trim() ?? '';
  const nowTs = Date.now();

  const traitMatches = blueprint.protagonistCard
    .split(/[，,、；;。！!\s+＋]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 8 && !/^主角|^人设|^表面|^【/.test(s))
    .slice(0, 4);

  const protagCard: CharacterCard = {
    id: `char-bp-protag-${nowTs}`,
    name: protagName,
    role: 'protagonist',
    archetype: blueprint.protagonistCard.trim().slice(0, 80) || '冷静反套路破局主角',
    traits: traitMatches.length > 0 ? traitMatches : ['反差感强', '冷静破局', '行动力足'],
    catchphrase: firstMeme,
    currentState: `第1章切入主线：${blueprint.goldenThreeChapters[0]?.hook?.slice(0, 40) || '危机开局'}`,
    notes: blueprint.protagonistCard.trim(),
  };

  const rivalCard: CharacterCard = {
    id: `char-bp-antag-${nowTs + 1}`,
    name: rivalName,
    role: 'antagonist',
    archetype: '初期高位压迫者 / 规则既得利益者',
    traits: ['轻敌自负', '步步紧逼', '爱立威'],
    catchphrase: '',
    currentState: (firstConflict || secondConflict || '企图在开局直接压制主角').slice(0, 60),
    notes: `由融书蓝图首卷冲突自动建立，可在右侧随时修改姓名与背景。冲突线索：${firstConflict}`,
  };

  const usedNames = new Set<string>([protagName, rivalName]);
  const supportPack =
    GENRE_SUPPORTING_CAST[blueprint.genreApplied ?? 'free-mix'] ?? GENRE_SUPPORTING_CAST['free-mix'];

  const pickSafeName = (preferred: string, backup: string): string => {
    if (!usedNames.has(preferred)) {
      usedNames.add(preferred);
      return preferred;
    }
    usedNames.add(backup);
    return backup;
  };

  const allyCard: CharacterCard = {
    id: `char-bp-ally-${nowTs + 2}`,
    name: pickSafeName(supportPack.ally.name, '齐小安'),
    role: 'ally',
    archetype: supportPack.ally.archetype,
    traits: [...supportPack.ally.traits],
    catchphrase: '',
    currentState: supportPack.ally.state,
    notes: '由融书蓝图自动配置的前期群像伙伴，后续写作中也会自动吸收新出场的具名角色。',
  };

  const mentorCard: CharacterCard = {
    id: `char-bp-mentor-${nowTs + 3}`,
    name: pickSafeName(supportPack.mentor.name, '季怀安'),
    role: 'mentor',
    archetype: supportPack.mentor.archetype,
    traits: [...supportPack.mentor.traits],
    catchphrase: '',
    currentState: supportPack.mentor.state,
    notes: '由融书蓝图自动配置的高位见证人/上位人物，负责撑起第2–3章格局跃迁。',
  };

  return [protagCard, rivalCard, allyCard, mentorCard];
}
