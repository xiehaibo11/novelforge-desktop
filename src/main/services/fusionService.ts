import { DEFAULT_PROJECT } from '../../shared/constants';
import type {
  ChapterBeat,
  DeconstructRequest,
  DeconstructedBook,
  FusionBlueprint,
  FusionElementMapping,
  FusionGenreFocus,
  FusionMatrixRow,
  FusionRequest,
  FusionWeights,
  LlmConfig,
  TitleGenerateRequest,
  TitleIdea,
} from '../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, isLlmConfigured } from './llmClient';
import { normalizeBookTitle } from './titleCheckService';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function toStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) {
    return [...fallback];
  }
  const cleaned = value
    .filter((item: unknown): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());
  return cleaned.length > 0 ? cleaned : [...fallback];
}

const CODER_SIGNAL_REGEX =
  /程序员|代码|Bug|PR|热更新|热更|源码|屎山|空指针|内存泄漏|架构师|调试终端|单元测试|开源|404/i;

function isStarterCoderProject(title: string, premise: string): boolean {
  const t = title.trim();
  const p = premise.trim();
  if (p === DEFAULT_PROJECT.premise.trim() || t === DEFAULT_PROJECT.title.trim()) {
    return true;
  }
  return (
    /穿进自己写的屎山网文|天道报错404|源码热更新终端|全栈程序员林默/.test(`${t} ${p}`)
  );
}

const TITLE_STOP_PHRASES = new Set<string>([
  '我的',
  '你的',
  '他的',
  '这个',
  '那个',
  '怎么',
  '什么',
  '一个',
  '开始',
  '之后',
  '以后',
  '第一季',
  '第二季',
  '全本',
  '免费',
  '无女主',
  '单女主',
  '多女主',
  '无系统',
  '系统',
  '爽文',
  '小说',
  '故事',
  '脑洞',
  '热榜',
  '男频',
  '女频',
  '热门',
  '完结',
  '连载',
]);

function extractCleanTokensFromText(raw: string): string[] {
  const cleaned = raw
    .replace(/[《》【】\[\]()（）<>「」『』]/g, ' ')
    .replace(/第[一二三四五六七八九十\d]+[季部卷章]/g, ' ')
    .replace(/[，。！？：；、,.!?:;“”‘’'"~—…·\-_+/\\|]/g, ' ');
  const parts = cleaned
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && !TITLE_STOP_PHRASES.has(s));

  const out: string[] = [];
  const seen = new Set<string>();
  const push = (tok: string): void => {
    const trimmed = tok.replace(/^(我在|我靠|我把|我是|你怎么|你居然|刚想|开局|穿越|穿书)/, '').trim();
    const candidate = trimmed.length >= 2 && trimmed.length <= 8 ? trimmed : tok.slice(0, 6);
    if (
      candidate.length >= 2 &&
      !TITLE_STOP_PHRASES.has(candidate) &&
      !seen.has(candidate)
    ) {
      seen.add(candidate);
      out.push(candidate);
    }
  };

  for (const part of parts) {
    if (part.length <= 8) {
      push(part);
    } else {
      // 从较长子句中截取核心动作/实体片段
      const segments = part.split(/(?:的|了|里|中|后|前|成|把|被|在|是|就|却|竟|都)/);
      for (const seg of segments) {
        if (seg.length >= 2 && seg.length <= 7) {
          push(seg);
        }
      }
    }
  }
  return out;
}

interface DynamicTitleContext {
  readonly domainLabel: string;
  readonly secondDomainLabel: string;
  readonly primaryMotif: string;
  readonly secondaryMotif: string;
  readonly hookConcept: string;
  readonly cheatLabel: string;
  readonly stageLabel: string;
  readonly protagonistLabel: string;
  readonly styles: readonly string[];
  readonly isCoder: boolean;
  readonly isUrbanBiz: boolean;
  readonly isGameData: boolean;
  readonly isHorrorSuspense: boolean;
  readonly isXuanhuanFolk: boolean;
  readonly isHistoryFarm: boolean;
  readonly isRomance: boolean;
  readonly isScifiApoc: boolean;
  readonly avoidNormalized: ReadonlySet<string>;
}

function extractDynamicTitleContext(
  premise: string,
  keywords: readonly string[],
  styles: readonly string[],
  sources: readonly DeconstructedBook[] = [],
  extraAvoidTitles: readonly string[] = [],
): DynamicTitleContext {
  const sourceTitleTokens = sources.flatMap((s) => extractCleanTokensFromText(s.title));
  const sourceCategories = Array.from(
    new Set(
      sources
        .map((s) => s.category.trim())
        .filter((c) => c.length > 0 && c !== '脑洞热榜'),
    ),
  );
  const sourceTags = Array.from(
    new Set(
      sources
        .flatMap((s) => s.tags)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2 && !TITLE_STOP_PHRASES.has(t)),
    ),
  );
  const cleanKeywords = keywords
    .map((k) => k.trim())
    .filter((k) => k.length >= 2 && !TITLE_STOP_PHRASES.has(k));
  const cleanStyles = styles.map((s) => s.trim()).filter((s) => s.length > 0);

  const combined = [
    ...sources.map((s) => `${s.title} ${s.category} ${s.tags.join(' ')} ${s.coreHook}`),
    premise,
    ...cleanKeywords,
    ...cleanStyles,
  ].join(' ');

  const isCoder = CODER_SIGNAL_REGEX.test(combined);
  const isUrbanBiz = /都市|福布斯|商战|神豪|暴富|职场|首富|金融|创业|毕业|资本|资产|高武|异能|鉴宝|神医/.test(
    combined,
  );
  const isGameData = /游戏|挖矿|副本|刷级|成神|面板|词条|数据化|网游|掉落|爆率|玩家|职业|攻略|升级/.test(
    combined,
  );
  const isHorrorSuspense = /恐怖|诡异|灵异|怪谈|骇夜|惊悚|鬼|凶宅|禁区|无限流|规则|悬疑|探案|推理/.test(
    combined,
  );
  const isXuanhuanFolk = /玄幻|仙侠|修仙|神通|野神|香火|宗门|灵气|妖|魔|道|剑|飞升|秘境|炼丹|凡人/.test(
    combined,
  );
  const isHistoryFarm = /历史|古代|朝堂|皇帝|种田|基建|村庄|致富|大宋|大明|大唐|三国|年代|七零|八零|赶海/.test(
    combined,
  );
  const isRomance = /现言|古言|甜宠|豪门|总裁|宫斗|宅斗|先婚后爱|离婚|读心|快穿|白月光|大女主|言情/.test(
    combined,
  );
  const isScifiApoc = /科幻|末世|废土|星际|机甲|丧尸|囤货|灾变|赛博|庇护所/.test(combined);

  const motifPool = Array.from(
    new Set([
      ...sourceTitleTokens,
      ...cleanKeywords,
      ...sourceTags,
      ...sourceCategories,
      ...extractCleanTokensFromText(premise).slice(0, 4),
    ]),
  ).filter((m) => m.length >= 2 && m.length <= 8);

  const primaryMotif =
    motifPool[0] ??
    (isHorrorSuspense
      ? '惊悚禁区'
      : isUrbanBiz
        ? '商业风云'
        : isGameData
          ? '秘境神格'
          : isXuanhuanFolk
            ? '大道神通'
            : isHistoryFarm
              ? '盛世谋局'
              : isRomance
                ? '命运剧本'
                : isScifiApoc
                  ? '废土纪元'
                  : '万界奇遇');

  const secondaryMotif =
    motifPool.find((m) => m !== primaryMotif && !m.includes(primaryMotif) && !primaryMotif.includes(m)) ??
    sourceCategories[1] ??
    sourceCategories[0] ??
    (isGameData
      ? '法则词条'
      : isUrbanBiz
        ? '万亿版图'
        : isHorrorSuspense
          ? '诡异法则'
          : isXuanhuanFolk
            ? '山河香火'
            : isHistoryFarm
              ? '天下大势'
              : isRomance
                ? '深情棋局'
                : '未知彼岸');

  const domainLabel =
    sourceCategories[0] ??
    (isHorrorSuspense
      ? '诡异副本'
      : isUrbanBiz
        ? '都市江湖'
        : isGameData
          ? '异界网游'
          : isXuanhuanFolk
            ? '玄幻天下'
            : isHistoryFarm
              ? '风起乱世'
              : isRomance
                ? '红尘情局'
                : isScifiApoc
                  ? '星海废土'
                  : '新世界');

  const secondDomainLabel =
    sourceCategories[1] ??
    (isGameData && !domainLabel.includes('游戏')
      ? '游戏世界'
      : isUrbanBiz && !domainLabel.includes('都市')
        ? '现代都市'
        : isHorrorSuspense && !domainLabel.includes('灵异')
          ? '诡秘禁区'
          : isXuanhuanFolk && !domainLabel.includes('玄幻')
            ? '修行界'
            : secondaryMotif);

  const stageLabel = isHorrorSuspense
    ? '禁区深处'
    : isGameData && isUrbanBiz
      ? '双界之间'
      : isGameData
        ? '全服秘境'
        : isUrbanBiz
          ? '现代都市'
          : isXuanhuanFolk
            ? '苍茫九州'
            : isHistoryFarm
              ? '乱世山河'
              : isRomance
                ? '名利场中'
                : isScifiApoc
                  ? '终末废土'
                  : '风起云涌的异界';

  const cheatLabel = /挖矿/.test(combined)
    ? '神级矿脉词条'
    : /香火|野神|庇护/.test(combined)
      ? '香火愿力神格'
      : /福布斯|商战|首富|致富|暴富/.test(combined)
        ? '点石成金的财富视野'
        : /规则|诡异|恐怖/.test(combined)
          ? '规则破绽推演'
          : /面板|词条|刷级|系统/.test(combined)
            ? '进化面板'
            : /读心|弹幕/.test(combined)
              ? '心声弹幕'
              : /神通|悟性/.test(combined)
                ? '逆天神通悟性'
                : isCoder
                  ? '源码热更新权限'
                  : '专属奇遇底牌';

  const protagonistLabel = /大学|毕业|学生/.test(combined)
    ? '大四少年'
    : /野神|香火|神通/.test(combined)
      ? '无名野神'
      : /玩家|挖矿|副本/.test(combined)
        ? '隐藏玩家'
        : /女主|千金|娘娘|王妃/.test(combined)
          ? '清醒大女主'
          : isHistoryFarm
            ? '寒门谋士'
            : isHorrorSuspense
              ? '守夜旅人'
              : isCoder
                ? '全栈架构师'
                : '破局者';

  const hookConcept =
    motifPool[2] ??
    (isUrbanBiz && isGameData
      ? '跨界变现'
      : isHorrorSuspense
        ? '规则反杀'
        : isUrbanBiz
          ? '白手登顶'
          : isGameData
            ? '隐藏成神'
            : isXuanhuanFolk
              ? '香火封神'
              : isHistoryFarm
                ? '逆天改命'
                : isRomance
                  ? '反向拿捏'
                  : '改写终局');

  const avoidNormalized = new Set<string>(
    [...sources.map((s) => s.title), ...extraAvoidTitles]
      .map((t) => normalizeBookTitle(t))
      .filter((t) => t.length > 0),
  );

  return {
    domainLabel,
    secondDomainLabel,
    primaryMotif,
    secondaryMotif,
    hookConcept,
    cheatLabel,
    stageLabel,
    protagonistLabel,
    styles: cleanStyles,
    isCoder,
    isUrbanBiz,
    isGameData,
    isHorrorSuspense,
    isXuanhuanFolk,
    isHistoryFarm,
    isRomance,
    isScifiApoc,
    avoidNormalized,
  };
}

function buildDynamicTitlesFromContext(
  ctx: DynamicTitleContext,
  count: number,
  salt = 0,
): TitleIdea[] {
  const styleLabel =
    ctx.styles.length > 0 ? ctx.styles.slice(0, 3).join(' · ') : `${ctx.domainLabel}自由混搭`;
  const candidates: Array<Omit<TitleIdea, 'id'>> = [];

  // 仅当输入明确包含程序员内容时才生成极客代码风候选，绝不强行绑架其他题材
  if (ctx.isCoder) {
    candidates.push(
      {
        title: `《穿进草稿异界后，我拿${ctx.primaryMotif}重构了底层法则》`,
        angle: '硬核跨界 + 强行动钩子',
        hookScore: 96,
        reason: `围绕「${ctx.primaryMotif}」与技术降维反差，精准契合 ${styleLabel} 读者爽点。`,
      },
      {
        title: `《法则异常404？别慌，我随身带着${ctx.primaryMotif}全套文档》`,
        angle: '极客爽文 + 悬念反差',
        hookScore: 94,
        reason: '高认知门槛零负担，一句话交代危机与主角底牌。',
      },
      {
        title: `《全界都在渡劫，只有我蹲在后台给${ctx.secondaryMotif}打补丁》`,
        angle: '群体对比 + 轻松玩梗',
        hookScore: 92,
        reason: '“所有人都在X，只有我在Y”反差结构，画面感强。',
      },
      {
        title: `《我一个${ctx.protagonistLabel}，把${ctx.stageLabel}改成热更新版本很合理吧？》`,
        angle: '吐槽役反问',
        hookScore: 90,
        reason: '自带轻喜剧对话节奏，点击转化稳定。',
      },
    );
  }

  // 双题材跨界专属融合（如 都市商战 + 游戏/穿越）
  if (ctx.isUrbanBiz && ctx.isGameData) {
    candidates.push(
      {
        title: `《双界掘金：从${ctx.primaryMotif}到万亿现实财阀》`,
        angle: '双书基因直融 · 高概念精品',
        hookScore: 97,
        reason: `无缝融合「${ctx.domainLabel}」与「${ctx.secondDomainLabel}」，既有游戏刷宝爽感又有现实登顶成就感。`,
      },
      {
        title: `《别人进副本拼命，我靠${ctx.primaryMotif}在现实买下半座城》`,
        angle: '群体对比 · 强反差钩子',
        hookScore: 95,
        reason: '双界资产变现反差拉满，第一眼就给足“暴富+开挂”阅读期待。',
      },
      {
        title: `《当异常游戏照进现实，我的${ctx.secondaryMotif}每天翻十倍》`,
        angle: '强数值反馈 · 节奏直给',
        hookScore: 93,
        reason: '量化成长+现实映射双引擎，契合快节奏追读习惯。',
      },
      {
        title: `《还没走出校门，我的${ctx.primaryMotif}资产已经藏不住了》`,
        angle: '身份反差 · 悬念拉满',
        hookScore: 92,
        reason: '低起点身份与顶级财富实力形成强张力，代入感极强。',
      },
    );
  }

  // 恐怖/悬疑/诡异/规则怪谈 专属候选
  if (ctx.isHorrorSuspense) {
    candidates.push(
      {
        title: `《永夜禁区：我在${ctx.primaryMotif}里反向收割法则》`,
        angle: '暗黑悬疑 · 智斗破局',
        hookScore: 96,
        reason: `紧扣「${ctx.primaryMotif}」惊悚压迫感与反向破局爽感，适配 ${styleLabel} 调性。`,
      },
      {
        title: `《深夜守则第七条：绝不能惹那个掌握${ctx.secondaryMotif}的疯子》`,
        angle: '规则悬念 · 氛围感拉满',
        hookScore: 94,
        reason: '用一条反常守则直接立住诡谲氛围与主角高智商压迫感。',
      },
      {
        title: `《百诡夜行时，我靠${ctx.primaryMotif}把禁区改成了自家后院》`,
        angle: '反套路恐怖 · 爽感反转',
        hookScore: 92,
        reason: '打破“纯逃生憋屈感”，让惊悚与反杀掌控感并行。',
      },
    );
  }

  // 都市商战/暴富/职场 专属候选
  if (ctx.isUrbanBiz) {
    candidates.push(
      {
        title: `《从零撬动时代：我在${ctx.stageLabel}铸就${ctx.primaryMotif}传奇》`,
        angle: '都市正剧 · 大气格局',
        hookScore: 95,
        reason: '不限于搞笑玩梗，兼具商业爽感与厚重时代感。',
      },
      {
        title: `《谁说${ctx.protagonistLabel}不能掀桌？我的${ctx.primaryMotif}帝国刚起步》`,
        angle: '热血逆袭 · 强情绪钩子',
        hookScore: 93,
        reason: '直面阶层偏见，强反问开局拉高点击欲。',
      },
      {
        title: `《醒来回到关键一年，我用${ctx.secondaryMotif}改写全球富豪榜》`,
        angle: '重生/先知商战 · 暴富直给',
        hookScore: 91,
        reason: '目标清晰明确，商业博弈与现实打脸节奏利落。',
      },
    );
  }

  // 游戏/副本/数据化 专属候选
  if (ctx.isGameData) {
    candidates.push(
      {
        title: `《异界神格录：从${ctx.primaryMotif}肝到终极主宰》`,
        angle: '游戏异界 · 硬核成长',
        hookScore: 95,
        reason: `放大「${ctx.primaryMotif}」数值进化与唯一路线，适合全服刷屏爽感。`,
      },
      {
        title: `《这个世界藏着隐藏版本，而我握着${ctx.secondaryMotif}钥匙》`,
        angle: '悬念探索 · 高概念设定',
        hookScore: 92,
        reason: '自带探索神秘感，既可走热血冒险也可走智斗幕后。',
      },
      {
        title: `《全服还在新手村挣扎，我已经靠${ctx.primaryMotif}单刷终局神殿》`,
        angle: '领先版本 · 碾压对比',
        hookScore: 90,
        reason: '进度碾压对比鲜明，开篇即建立强烈追读预期。',
      },
    );
  }

  // 玄幻/仙侠/民俗/神通 专属候选
  if (ctx.isXuanhuanFolk) {
    candidates.push(
      {
        title: `《人间香火劫：我以${ctx.primaryMotif}重塑九州神坛》`,
        angle: '东方奇幻 · 大气史诗',
        hookScore: 96,
        reason: '古韵与高概念兼备，适合传统玄幻、民俗神道或热血仙侠。',
      },
      {
        title: `《山海无名客，一念${ctx.primaryMotif}镇压万古神通》`,
        angle: '意境短句 · 精品男频风',
        hookScore: 94,
        reason: '节奏凝练有力，不靠口水梗也能抓人眼球。',
      },
      {
        title: `《众神皆弃苍生日，我靠${ctx.secondaryMotif}自成新道》`,
        angle: '宿命热血 · 破局立道',
        hookScore: 92,
        reason: '宏大冲突起手，天然适配长篇大格局升级流。',
      },
    );
  }

  // 历史/种田/基建/年代 专属候选
  if (ctx.isHistoryFarm) {
    candidates.push(
      {
        title: `《风起寒门：从${ctx.primaryMotif}开始缔造盛世》`,
        angle: '历史正剧 · 基建种田',
        hookScore: 95,
        reason: '踏实扎实、有烟火气又有大格局，契合历史与种田读者审美。',
      },
      {
        title: `《乱世烟火：我凭${ctx.secondaryMotif}让荒村变作天下第一城》`,
        angle: '建设爽感 · 逆转乾坤',
        hookScore: 92,
        reason: '从荒村到第一城的成长弧光一目了然，极易留存追读。',
      },
    );
  }

  // 言情/古言/情感拉扯 专属候选
  if (ctx.isRomance) {
    candidates.push(
      {
        title: `《撕掉既定剧本后，我在${ctx.primaryMotif}里独美封神》`,
        angle: '清醒大女主 · 反套路爽感',
        hookScore: 95,
        reason: '事业线与反差拉扯并行，精准击中当代高粘性读者偏好。',
      },
      {
        title: `《步步为营：他以为掌控全局，却早落入我的${ctx.secondaryMotif}》`,
        angle: '强强拉扯 · 宿命悬念',
        hookScore: 93,
        reason: '双强博弈张力十足，适合甜虐、宅斗或现代情感悬疑。',
      },
    );
  }

  // 科幻/末世/星际 专属候选
  if (ctx.isScifiApoc) {
    candidates.push(
      {
        title: `《终末纪元：我在废土之上重燃${ctx.primaryMotif}火种》`,
        angle: '硬核科幻 · 废土史诗',
        hookScore: 95,
        reason: '画面宏大冷峻，既有生存紧迫感又有文明重建爽点。',
      },
      {
        title: `《灾变倒计时，我带着${ctx.secondaryMotif}提前建好末日方舟》`,
        angle: '先知囤货 · 高效破局',
        hookScore: 92,
        reason: '三秒抛出倒计时悬念与外挂准备，末世频道转化率极高。',
      },
    );
  }

  // 通用自由风格与跨界变异池（确保任何冷门/混搭题材与多次换名都有充足原创差异化候选）
  const saltPrefixes = [
    ['万象', '破界', '归途', '惊蛰', '长夜', '潮汐'],
    ['星野', '浮世', '青冥', '霜降', '逆光', '临渊'],
    ['沧澜', '烬火', '逐风', '昭明', '无疆', '听澜'],
  ];
  const prefixPack = saltPrefixes[salt % saltPrefixes.length];
  const p1 = prefixPack[0];
  const p2 = prefixPack[1];
  const p3 = prefixPack[2];
  const p4 = prefixPack[3];

  const openEndPool: Array<Omit<TitleIdea, 'id'>> = [
    {
      title: `《${p1}${ctx.primaryMotif}：我在${ctx.stageLabel}走出第二条路》`,
      angle: `原创精品 · ${styleLabel}`,
      hookScore: 94,
      reason: `跳出固有套路，围绕拆书核心元素「${ctx.primaryMotif}」构建高辨识度原创辨识名。`,
    },
    {
      title: `《当${ctx.primaryMotif}撞上${ctx.secondaryMotif}，整个${ctx.stageLabel}都变天了》`,
      angle: '双元素碰撞 · 自由混搭',
      hookScore: 93,
      reason: `把两类核心卖点直接并置制造化学反应，风格开放不受单一标签局限。`,
    },
    {
      title: `《${p2}纪事：从${ctx.primaryMotif}掀翻旧秩序》`,
      angle: '大气群像 · 强主线感',
      hookScore: 91,
      reason: '书名凝练耐看，适配严肃正剧、热血群像或慢热精品路线。',
    },
    {
      title: `《没人告诉我，${ctx.primaryMotif}还能这么玩出${ctx.hookConcept}》`,
      angle: '轻快反差 · 强网感',
      hookScore: 90,
      reason: '口语化起手自然拉近读者距离，轻松明快不落俗套。',
    },
    {
      title: `《${p3}之下：手握${ctx.secondaryMotif}的${ctx.protagonistLabel}》`,
      angle: '意象短名 · 悬念质感',
      hookScore: 89,
      reason: '短小精悍、辨识度极高，极难与全网口水长书名撞车。',
    },
    {
      title: `《坏消息：开局陷落${ctx.stageLabel}；好消息：我有${ctx.primaryMotif}》`,
      angle: '双反转爆点 · 强节奏',
      hookScore: 88,
      reason: '经典反转节奏，两句话立住困境与破局爽点。',
    },
    {
      title: `《${p4}时刻：我以${ctx.primaryMotif}改写${ctx.secondaryMotif}终局》`,
      angle: '宿命燃向 · 差异化原创',
      hookScore: 87,
      reason: '兼具情绪张力与高度原创辨识度，有效避开全网高频撞名词组。',
    },
    {
      title: `《从${ctx.primaryMotif}到${ctx.secondaryMotif}：我的规则我来定》`,
      angle: '爽利主导 · 题材不限',
      hookScore: 86,
      reason: '突出主角主动破局与掌控全局的畅快阅读预期。',
    },
  ];

  // 如果用户指定了自由风格词，根据 salt 轮换生成更贴合该风格词的专属标题
  if (ctx.styles.length > 0) {
    const customStyle = ctx.styles[salt % ctx.styles.length];
    openEndPool.unshift({
      title: `《${p1}之境：${ctx.primaryMotif}与${ctx.secondaryMotif}的${customStyle}变奏》`.length <= 24
        ? `《${p1}之境：${ctx.primaryMotif}与${ctx.secondaryMotif}的${customStyle}变奏》`
        : `《${p1}${ctx.primaryMotif}：${customStyle}破局录》`,
      angle: `定制风格 · ${customStyle}`,
      hookScore: 95,
      reason: `紧扣你指定的「${customStyle}」风格方向与拆书核心意象量身定制。`,
    });
  }

  const combinedPool = salt > 0 ? [...openEndPool, ...candidates] : [...candidates, ...openEndPool];
  const deduped: TitleIdea[] = [];
  const seenNorm = new Set<string>(ctx.avoidNormalized);

  for (let i = 0; i < combinedPool.length; i += 1) {
    const entry = combinedPool[i];
    const norm = normalizeBookTitle(entry.title);
    if (!norm || seenNorm.has(norm)) {
      continue;
    }
    seenNorm.add(norm);
    deduped.push({
      id: `title-gen-${Date.now()}-${salt}-${deduped.length + 1}`,
      ...entry,
    });
  }

  return deduped
    .sort((a, b) => b.hookScore - a.hookScore)
    .slice(0, count);
}

function buildLocalTitles(req: TitleGenerateRequest): TitleIdea[] {
  const count = clamp(req.count ?? 8, 4, 12);
  const premise = req.premise.trim();
  const styles = req.styles.map((s) => s.trim()).filter((s) => s.length > 0);
  const keywords = req.keywords.map((k) => k.trim()).filter((k) => k.length > 0);
  const ctx = extractDynamicTitleContext(premise, keywords, styles);
  return buildDynamicTitlesFromContext(ctx, count, 0);
}

function measureDialogueRatio(text: string): number {
  const compact = text.replace(/\s+/g, '');
  if (compact.length === 0) {
    return 45;
  }
  const matches = text.match(/“[^”]*”|「[^」]*」|"[^"]*"/g) ?? [];
  const dialogueChars = matches.reduce((sum, segment) => sum + segment.replace(/\s+/g, '').length, 0);
  return clamp((dialogueChars / compact.length) * 100, 18, 78);
}

function measureConflictDensity(corpus: string): number {
  const conflictKeywords = [
    '杀', '灭', '崩', '报错', '死', '叛', '挑衅', '围剿', '打脸', '反杀',
    '反派', '魔尊', '问责', '危机', '炸炉', '崩溃', '退婚', '篡改', '越权',
    '裁员', '仲裁', '破防', '追杀', '诡异', '卡死', '翻车',
  ];
  let hits = 0;
  for (const word of conflictKeywords) {
    if (corpus.includes(word)) {
      hits += 1;
    }
  }
  const exclamations = (corpus.match(/[！？!?]/g) ?? []).length;
  return clamp(56 + hits * 4 + exclamations * 2, 48, 96);
}

function buildLocalDeconstruction(req: DeconstructRequest): DeconstructedBook {
  const { book } = req;
  const sampleText = book.sampleText ?? '';
  const corpus = `${book.title} ${book.category} ${book.tags.join(' ')} ${book.abstract} ${sampleText}`;

  const hasCode = CODER_SIGNAL_REGEX.test(corpus);
  const hasHorror = /恐怖|诡异|灵异|怪谈|骇夜|惊悚|鬼|凶宅|禁区|无限流|规则/.test(corpus);
  const hasGame = /游戏|挖矿|副本|刷级|成神|面板|词条|数据化|网游|掉落|玩家|职业/.test(corpus);
  const hasUrbanBiz = /都市|福布斯|商战|神豪|暴富|首富|金融|创业|大学|毕业|职场|鉴宝/.test(corpus);
  const hasIsekai = /穿书|穿越|草稿|烂尾|原著|炮灰|重生/.test(corpus);
  const hasDihua = /迪化|脑补|幕后|读心|弹幕|卧底|团宠|误解/.test(corpus);
  const hasXianxia = /修仙|宗门|天道|大阵|飞升|魔尊|师尊|渡劫|灵石|丹|野神|香火|神通/.test(corpus);
  const hasHistory = /历史|古代|朝堂|皇帝|种田|基建|村庄|致富|大宋|大明|大唐|年代/.test(corpus);
  const hasRomance = /现言|古言|甜宠|豪门|总裁|宫斗|宅斗|先婚后爱|离婚|大女主|言情/.test(corpus);
  const hasComedy = /搞笑|沙雕|吐槽|发疯|玩梗|离谱|摆烂|喜剧|破防/.test(corpus);

  const cleanBookTitle = book.title.replace(/^《|》$/g, '').trim() || book.title;
  const coreHook = hasCode && hasXianxia
    ? `以《${cleanBookTitle}》为代表的“现代工程思维降维重构修仙法则”强反差：把高高在上的天道/宗门大阵拆成可调试的遗留系统，制造持续的硬核爆笑爽感。`
    : hasHorror
      ? `《${cleanBookTitle}》主打“高危诡异副本 + 冷静破局/暴富反杀”强张力：在生死一线的规则压迫中寻找逻辑死角，制造极致惊悚与反客为主的双重爽感。`
      : hasUrbanBiz
        ? `《${cleanBookTitle}》切中“低起点身份 × 降维商业/财富爆发”强反差：开局即打破常规阶层叙事，用实打实的资产跃迁与现实打脸拉高爽感。`
        : hasGame
          ? `《${cleanBookTitle}》围绕“异常游戏机制 + 隐藏路线肝到成神”展开：通过独有玩法/爆率词条形成滚雪球式成长，爽点清晰且持续升级。`
          : hasDihua
            ? `《${cleanBookTitle}》主打“信息差+全员迪化脑补”结构：主角只想务实保命/发育，却被大佬层层误解为深不可测的幕后高人，笑点与装逼爽点同步爆发。`
            : hasRomance
              ? `《${cleanBookTitle}》依托“清醒主角 + 反套路情感拉扯”核心钩子：撕毁狗血降智剧本，事业线与双强互动并行推进。`
              : hasHistory
                ? `《${cleanBookTitle}》以“时代先知 + 实业基建/权谋破局”为主线：靠扎实的粮食、商路或制度创新逆转困局，成长弧光极具成就感。`
                : hasIsekai
                  ? `《${cleanBookTitle}》依托“穿越/先知视角 + 反套路破局”核心钩子：主角打破固有套路，用超前认知当场改写局势，爽感直接拉满。`
                  : `《${cleanBookTitle}》围绕“${book.category}高概念设定+快节奏破局反杀”展开，开局即抛出核心冲突与鲜明底牌，迅速建立读者代入感。`;

  const goldenFingerPattern = hasCode
    ? '可视化调试/热更新权限型金手指（可查看万物报错日志、篡改底层参数、在线打补丁或回滚状态，成长与爽点高度量化）'
    : hasGame
      ? '数据面板/隐藏词条进化型金手指（可通过特定行为无限刷取成长收益或隐藏神格，前期起势快、中后期上限高）'
      : hasHorror
        ? '规则漏洞透视/诡异反制型金手指（能看穿隐藏条件或将诡异机制反向转化为己用，在高危环境下打出极限反杀）'
        : hasUrbanBiz
          ? '先知商机/财富暴击变现型金手指（把信息差与现实机会即时转化为资本、人脉与社会地位跃升）'
          : hasDihua
            ? '认知错位放大器型金手指（弹幕/读心/脑补反馈机制，主角随口敷衍即可撬动顶级强者替自己打工背锅）'
            : hasIsekai
              ? '先知视野/剧本改写型金手指（掌握关键节点与隐藏机缘，抢先布局并反向拿捏对手）'
              : '高反馈成长/奇遇蜕变型金手指（每 1–2 章必有明确能力、资源或格局跃升）';

  const pacingBeats: string[] = [
    hasIsekai
      ? '第1章黄金钩子：穿书即陷入生死/社死危局，300字内亮出身份反差并触发核心外挂，反手化解第一波压迫。'
      : '第1章黄金钩子：跳过冗长世界观铺垫，直接切入高冲突现场，用一句反常识吐槽确立主角人设与外挂。',
    hasCode
      ? '第2章能力实证：现场诊断一个所有人都束手无策的“祖传难题/大阵Bug”，三行骚操作立竿见影，收获首波震惊值。'
      : '第2章能力实证：利用规则漏洞完成首次反杀或截胡，给足即时爽感并引出更高位阶的关注者。',
    hasDihua
      ? '第3章高潮与升级：大佬登场试探反被主角随口玩梗整到深度迪化，主角被迫升职加薪/收获核心资源，埋下更大伏笔。'
      : '第3章高潮与升级：小反派带人上门找茬被公开处刑，主角站稳脚跟的同时暴露主线级隐患，强势勾住追读。',
    '长线爽点循环：抛出新版本危机/离谱设定 → 主角用跨界思维硬核解构 → 对话疯狂抛梗打脸 → 收获新权限与更离谱的江湖传闻。',
  ];

  const comedyAndMemeTechniques: string[] = [];
  if (hasCode) {
    comedyAndMemeTechniques.push('跨界术语降维打击：把玄幻/宫斗/诡异概念翻译成内存泄漏、死循环、需求变更与回滚，反差感极强');
  }
  if (hasDihua) {
    comedyAndMemeTechniques.push('双频道错位对话：主角按实用主义随口吐槽，反派按高深莫测自行翻译，天然制造喜剧张力');
  }
  if (hasComedy || comedyAndMemeTechniques.length < 2) {
    comedyAndMemeTechniques.push('短平快接梗与情绪急刹车：前一句庄严肃杀铺垫氛围，后一句接地气吐槽直接掀翻桌子');
  }
  comedyAndMemeTechniques.push('用具体微动作替代书面心理描写，让对话本身承担推进冲突和抖包袱的双重任务');

  const protagonistArchetype = hasCode && hasComedy
    ? '嘴毒心细、强迫症晚期的务实硬核技术宅（能用三行补丁解决绝不废话，顺带精准吐槽反派逻辑漏洞）'
    : hasDihua
      ? '求生欲极强、只想准点下班却被迫成为绝世高人的被动幕后流主角'
      : hasIsekai
        ? '拒走原著苦情剧本、反手发疯整顿全场的反套路吐槽役主角'
        : '脑回路清奇、执行力拉满的降维打击型爽文主角';

  const baseDialogueRatio = sampleText.length > 30
    ? measureDialogueRatio(sampleText)
    : hasComedy || hasDihua
      ? 54
      : 44;

  const detectedTags = new Set<string>(book.tags);
  if (hasCode) detectedTags.add('硬核玩梗');
  if (hasIsekai) detectedTags.add('穿书反套路');
  if (hasDihua) detectedTags.add('迪化反差');
  if (hasComedy) detectedTags.add('高频笑点');

  return {
    id: `decon-${book.bookId}-${Date.now()}`,
    bookId: book.bookId,
    title: book.title,
    author: book.author,
    category: book.category,
    coreHook,
    goldenFingerPattern,
    pacingBeats,
    comedyAndMemeTechniques: comedyAndMemeTechniques.slice(0, 4),
    protagonistArchetype,
    dialogueRatio: baseDialogueRatio,
    conflictDensity: measureConflictDensity(corpus),
    tags: Array.from(detectedTags).slice(0, 6),
    mode: 'local',
    analyzedAt: new Date().toISOString(),
  };
}

function describeDominantWeights(weights: FusionWeights): string {
  const ranked = [
    { key: '世界观设定', value: weights.worldBuilding },
    { key: '金手指机制', value: weights.goldenFinger },
    { key: '爽点节奏', value: weights.pacingAndCoolPoints },
    { key: '搞笑玩梗密度', value: weights.comedyAndMemes },
  ].sort((a, b) => b.value - a.value);
  return `${ranked[0].key}（${ranked[0].value}%）+ ${ranked[1].key}（${ranked[1].value}%）`;
}

function scoreGenreSignals(
  text: string,
): Array<{ genre: Exclude<FusionGenreFocus, 'auto' | 'free-mix'>; score: number }> {
  const detectors: ReadonlyArray<{
    readonly genre: Exclude<FusionGenreFocus, 'auto' | 'free-mix'>;
    readonly regex: RegExp;
  }> = [
    {
      genre: 'suspense',
      regex: /规则怪谈|诡异|灵异|恐怖|骇夜|惊悚|无限流|丧尸|克苏鲁|鬼怪|凶宅|禁区/g,
    },
    {
      genre: 'romance',
      regex: /现言|古言|宫斗|宅斗|豪门|霸总|甜宠|快穿|女频|女主|王爷|夫人|嫡女|娘娘|虐文|离婚|白莲花/g,
    },
    {
      genre: 'history',
      regex: /历史|大宋|大明|大唐|三国|朝堂|皇帝|节度使|科举|谋士|造反|战国|年代|七零|八零|种田/g,
    },
    {
      genre: 'scifi',
      regex: /科幻|末世|废土|星际|机甲|赛博|游戏入侵|网游|游戏|挖矿|副本|数据化|第四天灾|词条/g,
    },
    {
      genre: 'urban',
      regex: /都市|高武|神豪|福布斯|商战|首富|暴富|灵气复苏|异能|觉醒|职场|毕业|创业|神医|鉴宝|赘婿|战神/g,
    },
    {
      genre: 'xuanhuan',
      regex: /玄幻|修仙|宗门|炼丹|仙侠|剑修|筑基|元婴|天道|飞升|神通|野神|香火|东方玄幻/g,
    },
    {
      genre: 'coder-isekai',
      regex: /程序员|代码|Bug|PR|热更|源码|屎山|空指针|内存|架构师|调试终端/g,
    },
  ];
  return detectors.map((d) => ({
    genre: d.genre,
    score: (text.match(d.regex) ?? []).length,
  }));
}

function resolveGenreFocus(
  requested: FusionGenreFocus | undefined,
  projectCorpus: string,
  sourceCorpus: string,
  sourceDrivenOnly: boolean,
): Exclude<FusionGenreFocus, 'auto'> {
  if (requested && requested !== 'auto') {
    return requested;
  }
  const sourceScores = scoreGenreSignals(sourceCorpus);
  const projectScores = sourceDrivenOnly ? [] : scoreGenreSignals(projectCorpus);

  if (sourceDrivenOnly) {
    const ranked = [...sourceScores].sort((a, b) => b.score - a.score);
    // 若所选多本拆书横跨两个显著不同题材（如都市商战 + 游戏穿越），自动进入 free-mix 自由跨界融合
    if (ranked[0].score > 0 && ranked[1].score > 0 && ranked[0].genre !== 'coder-isekai') {
      if (ranked[1].score >= Math.ceil(ranked[0].score * 0.6)) {
        return 'free-mix';
      }
    }
    if (ranked[0].score > 0) {
      return ranked[0].genre;
    }
    return 'free-mix';
  }

  let bestGenre: Exclude<FusionGenreFocus, 'auto'> = 'free-mix';
  let bestScore = 0;

  for (let i = 0; i < sourceScores.length; i += 1) {
    const pScore = projectScores[i]?.score ?? 0;
    const sScore = sourceScores[i].score;
    const combinedScore = pScore * 3 + sScore;
    if (combinedScore > bestScore) {
      bestScore = combinedScore;
      bestGenre = sourceScores[i].genre;
    }
  }
  return bestGenre;
}

function cleanBookName(title: string): string {
  return title.replace(/^《|》$/g, '').trim() || title;
}

function pickMappedSource(
  sources: readonly DeconstructedBook[],
  preferredId: string | undefined,
  fallbackIndex: number,
): DeconstructedBook | undefined {
  if (sources.length === 0) {
    return undefined;
  }
  if (preferredId) {
    const found = sources.find((s) => s.id === preferredId || s.bookId === preferredId);
    if (found) {
      return found;
    }
  }
  return sources[fallbackIndex % sources.length];
}

function buildFusionMatrix(
  sources: readonly DeconstructedBook[],
  weights: FusionWeights,
  mapping?: FusionElementMapping,
): FusionMatrixRow[] {
  const worldSrc = pickMappedSource(sources, mapping?.worldSourceId, 0);
  const gfSrc = pickMappedSource(sources, mapping?.goldenFingerSourceId, 1);
  const pacingSrc = pickMappedSource(sources, mapping?.pacingSourceId, 2);
  const comedySrc = pickMappedSource(sources, mapping?.comedySourceId, 3);

  return [
    {
      dimension: '世界观与核心冲突',
      sourceTitle: worldSrc ? worldSrc.title : '自主原创设定',
      extractedTrait: worldSrc ? worldSrc.coreHook : '按当前项目梗概原创构建高概念世界法则',
      weight: weights.worldBuilding,
    },
    {
      dimension: '金手指与成长闭环',
      sourceTitle: gfSrc ? gfSrc.title : '自主原创外挂',
      extractedTrait: gfSrc ? gfSrc.goldenFingerPattern : '即时量化反馈型外挂与清晰升级阶梯',
      weight: weights.goldenFinger,
    },
    {
      dimension: '爽点节奏与章末钩子',
      sourceTitle: pacingSrc ? pacingSrc.title : '番茄黄金三章公式',
      extractedTrait:
        pacingSrc?.pacingBeats[0] ?? '开篇 300 字内直入高冲突现场并兑现首个爽点',
      weight: weights.pacingAndCoolPoints,
    },
    {
      dimension: '人设反差与对话玩梗',
      sourceTitle: comedySrc ? comedySrc.title : '强反差主角模板',
      extractedTrait:
        comedySrc?.comedyAndMemeTechniques[0] ??
        comedySrc?.protagonistArchetype ??
        '短平快微动作穿插 + 高密反差台词',
      weight: weights.comedyAndMemes,
    },
  ];
}

interface GenreBlueprintPack {
  readonly genreLabel: string;
  readonly worldRule: string;
  readonly goldenFinger: string;
  readonly protagonistCard: string;
  readonly dialogueLead: string;
  readonly baseChapters: ChapterBeat[];
  readonly openingSample: string;
}

function buildExtendedChapters(
  baseThree: readonly ChapterBeat[],
  targetCount: number,
  genreLabel: string,
  worldTitle: string,
  gfSourceTitle: string,
): ChapterBeat[] {
  const result = baseThree.slice(0, 3).map((ch) => ({ ...ch }));
  if (targetCount <= 3) {
    return result;
  }

  const extraTemplates: Omit<ChapterBeat, 'chapterNo'>[] = [
    {
      title: `第4章：首战余波扩散，高层势力连夜下场试探`,
      hook: `前三章的骚操作彻底传开，原本高高在上的上位势力派出心腹前来“礼貌”摸底。`,
      conflict: `来者明面递橄榄枝、暗地设鸿门宴，试图摸清主角底牌并顺手吞掉刚到手的筹码。`,
      payoff: `主角将计就计，用${gfSourceTitle ? `融合自《${gfSourceTitle}》的` : ''}信息差外挂反套出对方底线，当众反客为主拿到更高权限与稀缺资源。`,
      memeLine: `“谈合作可以，先把你藏袖子里的杀招收一收——价格我按双倍算。”`,
    },
    {
      title: `第5章：新副本/试炼开启，小反派组团送经验`,
      hook: `主线第一个大型舞台（大比/副本/竞标/秘境）正式开启，赌注直接拉满。`,
      conflict: `各方天才与旧怨反派联手针对主角，在规则边缘疯狂使绊子，试图把主角踢出局。`,
      payoff: `主角精准卡住规则漏洞，一波逆向操作让全员看傻，不仅稳居第一，还顺手截胡了原本属于原反派的核心机缘。`,
      memeLine: `“规则里只写了不能破坏场地，可没写不能把你们全员打包送出场外吧？”`,
    },
    {
      title: `第6章：隐藏危机浮出水面，金手指解锁二阶形态`,
      hook: `就在主角以为稳拿奖励时，舞台深处突然异变，超出所有人预料的幕后黑手留下的后手启动。`,
      conflict: `常规战力全部失效，先前嘲讽主角的精英们瞬间崩盘求救，局势濒临失控。`,
      payoff: `主角凭借前置伏笔触发外挂二阶升级，用极低代价反向接管核心机制，在绝境中打出一场碾压级翻盘。`,
      memeLine: `“急什么？这玩意儿的说明书，刚好就在我脑子里。”`,
    },
    {
      title: `第7章：幕后大佬误判局势，反向脑补推高主角地位`,
      hook: `危机平息后，更高位阶的神秘人物复盘现场痕迹，误以为主角背后站着隐世级存在。`,
      conflict: `昔日轻视主角的家族/宗门/上级试图强行摘桃子，却撞上大佬亲自登门示好。`,
      payoff: `主角不费吹灰之力完成身份跃迁，摘桃者当场社死被清算，主角拿到进入下一张大地图的通行证。`,
      memeLine: `“误会？不，他们既然乐意脑补，那就按最高规格把礼单收下。”`,
    },
    {
      title: `第8章：旧地图清算与伙伴集结，立稳核心班底`,
      hook: `离开新手区前，开篇埋下的核心恩怨终于迎来总清算。`,
      conflict: `幕后推手不甘失败，孤注一掷动用底牌反扑，同时牵连到主角身边关键配角。`,
      payoff: `主角亮出完整组合技彻底碾碎对手布局，既护住自己人，又收服强力配角加入阵营，爽感与情绪价值双满。`,
      memeLine: `“动我的人之前，你至少该先打听一下我的报复清单排到第几页了。”`,
    },
    {
      title: `第9章：跨出新手区，新世界法则下的首次降维反杀`,
      hook: `踏入更广阔的${genreLabel}主舞台，原本的常识被彻底刷新，新对手自带降维优越感。`,
      conflict: `新地盘的“地头蛇”把主角当成乡下来的土包子，试图拿本地潜规则立下马威。`,
      payoff: `主角反手掀桌，用对方最引以为傲的规则完成教科书式反打脸，一夜之间在新地图打响名号。`,
      memeLine: `“你们这儿的规矩挺讲究，可惜从今晚起，得改按我的版本来。”`,
    },
    {
      title: `第10章：第一卷小高潮收网，抛出世界观终极悬念`,
      hook: `第一卷核心矛盾迎来阶段性总爆发，围绕《${worldTitle}》的核心秘密首次揭开一角。`,
      conflict: `多方势力同时入场角力，真正的幕后大Boss首次投下阴影，给出无法拒绝的生死抉择。`,
      payoff: `主角用一场极具想象力的破局拿下第一卷大胜，并锁定贯穿全书的终极目标，强力拉高后续追读留存。`,
      memeLine: `“原来真正的棋盘才刚铺开——挺好，正好手痒了。”`,
    },
  ];

  const needed = Math.min(10, Math.max(3, targetCount)) - 3;
  for (let i = 0; i < needed && i < extraTemplates.length; i += 1) {
    result.push({
      chapterNo: i + 4,
      ...extraTemplates[i],
    });
  }
  return result;
}

function buildGenreBlueprintPack(
  genre: Exclude<FusionGenreFocus, 'auto'>,
  weights: FusionWeights,
  worldSrc?: DeconstructedBook,
  gfSrc?: DeconstructedBook,
  comedySrc?: DeconstructedBook,
  titleCtx?: DynamicTitleContext,
): GenreBlueprintPack {
  const worldSrcName = worldSrc ? cleanBookName(worldSrc.title) : '';
  const gfSrcName = gfSrc ? cleanBookName(gfSrc.title) : '';
  const comedySrcName = comedySrc ? cleanBookName(comedySrc.title) : '';

  if (genre === 'free-mix') {
    const domainA = titleCtx?.domainLabel ?? worldSrc?.category ?? '高概念异界';
    const domainB = titleCtx?.secondDomainLabel ?? gfSrc?.category ?? '现实格局';
    const motifA = titleCtx?.primaryMotif ?? '核心异变';
    const motifB = titleCtx?.secondaryMotif ?? '隐藏法则';
    const cheat = titleCtx?.cheatLabel ?? '跨界成长外挂';
    const stage = titleCtx?.stageLabel ?? '双界舞台';
    const styleLine =
      titleCtx && titleCtx.styles.length > 0
        ? titleCtx.styles.join(' / ')
        : '随拆书内容自由延展（不限风格）';

    return {
      genreLabel:
        domainA !== domainB ? `${domainA} × ${domainB} 自由融合` : `${domainA} 自由创作`,
      worldRule: [
        `【跨界原创世界法则（世界观权重 ${weights.worldBuilding}%）】以「${domainA}」为现实表层舞台，叠加「${domainB}」底层规则，打破单一题材框架。`,
        `1. 核心冲突锚点围绕「${motifA}」与「${motifB}」展开：常人只看见局部规则，而掌握跨界信息差的人可直接撬动阶层与势力格局。`,
        worldSrc
          ? `2. 吸收《${worldSrcName}》核心钩子基因：${worldSrc.coreHook}`
          : '2. 开局直接抛出高辨识度核心矛盾，避免冗长世界观说明书。',
        gfSrc && gfSrc.id !== worldSrc?.id
          ? `3. 叠加《${gfSrcName}》成长反馈机制，让跨界博弈每 1–2 章都能兑现可见的收益与反转。`
          : '3. 设定保留高自由度，既可走强爽感逆袭，也可切入深悬念或群像正剧。',
      ].join('\n'),
      goldenFinger: [
        `【${cheat}（金手指权重 ${weights.goldenFinger}%）】`,
        gfSrc
          ? `• 核心机制参考《${gfSrcName}》：${gfSrc.goldenFingerPattern}`
          : `• 跨界转化能力：可将「${motifA}」中的关键资源/规则直接映射转化为「${motifB}」中的绝对优势。`,
        `• 成长阶梯：低门槛触发，随着主角不断解锁「${motifB}」深层秘密，权限与收益呈指数级跃升。`,
        '• 爽点闭环：每次破局既有即时可量化的收获，又自然撬动下一层更大地图的悬念。',
      ].join('\n'),
      protagonistCard: [
        `【主角人设卡（目标风格：${styleLine}）】`,
        comedySrc
          ? `• 性格基底参考《${comedySrcName}》：${comedySrc.protagonistArchetype}`
          : `• 性格基底：务实果断、洞察力极强的「${titleCtx?.protagonistLabel ?? '破局者'}」，面对突发异变不慌不乱、直击核心利益。`,
        `• 反差魅力：在「${stage}」中始终快人一步，旁人还在按旧规则内卷时，主角已经悄悄改写了游戏桌面。`,
        '• 行为准则：拒绝无效内耗，所有伏笔与反击都落在真实动作、清晰账本与爽利反转上。',
      ].join('\n'),
      dialogueLead: `【自由风格节奏（权重 ${weights.comedyAndMemes}% · 风格：${styleLine}）】完全贴合所选拆书基调自由发挥，重具体场景细节、人物动机与干净利落的对话推进，不强塞无关行业梗。`,
      baseChapters: [
        {
          chapterNo: 1,
          title: `第1章：${motifA}骤起异变，所有人看走眼的底牌落进我手里`,
          hook: `在「${stage}」看似寻常的开局现场，突发直击利益与命运的重大冲突，把主角推到退无可退的边缘。`,
          conflict: `既得利益者与旧秩序掌权人联手施压，笃定主角无力翻身，等着看他低头认栽。`,
          payoff: `主角当场触发「${cheat}」，一眼看穿常人忽略的「${motifB}」关键破绽，干脆利落地完成首轮反制并拿到启动筹码。`,
          memeLine: `“规矩是你们定的没错，可惜从今天起，账得按我的算法重算。”`,
        },
        {
          chapterNo: 2,
          title: `第2章：首次跨界兑现，${motifB}的隐藏收益彻底藏不住了`,
          hook: `首章拿到的筹码迅速发酵，原本轻视主角的对手不甘心吃亏，动用人脉/规则展开二次围堵。`,
          conflict: `对手设下信息差陷阱，试图把主角彻底踢出「${domainA}」核心圈层。`,
          payoff: `主角借「${motifA}」与「${motifB}」的联动完成降维破局，不仅让围堵者当众翻车，还引来了更高层级人物的关注。`,
          memeLine: `“你们费这么大劲堵门，就没发现我早就从另一条路把底仓搬空了吗？”`,
        },
        {
          chapterNo: 3,
          title: `第3章：格局一夜改写，真正的大幕在${stage}深处拉开`,
          hook: `前两章的连续破局彻底打破原有平衡，幕后真正的话事人亲自下场试探主角深浅。`,
          conflict: `面对远超新手期量级的压迫与条件交换，主角必须在妥协依附与正面掀桌之间做出抉择。`,
          payoff: `主角亮出刚刚解锁的二阶底牌，以小博大反客为主确立独立地位，同时抛出贯穿全卷的更大谜团。`,
          memeLine: `“合作可以，但位置得重排——我从不给别人当棋子。”`,
        },
      ],
      openingSample: `窗外的霓虹与远处低沉的钟声交叠在一起，桌面上的最后一张通知单被推到了林舟面前。
对面的人靠在椅背上，手指轻敲桌面，语气里带着不动声色的笃定：“机会已经给过你了。在${stage}混，光有劲头没用，得认清自己手里的牌。”
周围几道目光齐刷刷落过来，有看戏的，也有早就盘算着分走残局的。
林舟没有急着争辩，只是垂眼看着那行再熟悉不过的条款——下一瞬，只有他自己能察觉的「${cheat}」悄然浮现，将眼前所有被刻意隐去的「${motifB}」关键节点一字不差标了出来。
原来所有人争破头的局，真正的突破口压根不在明面上。
林舟把那张纸轻轻折成两半，推回桌心，嘴角微扬：“你们算得挺精。不过有件事，可能忘了核实——真正决定今天归属的「${motifA}」，半小时前就已经落到我名下了。”
话音落下，对面敲桌子的手指骤然停住，满屋安静得能听见空调送风的声音。`,
    };
  }

  if (genre === 'suspense') {
    return {
      genreLabel: '悬疑规则怪谈',
      worldRule: [
        `【核心世界规则（世界观权重 ${weights.worldBuilding}%）】诡异副本与现实世界重叠，每座禁区都受“不可违背的纸条规则”支配，违者即刻触发抹杀机制。`,
        '1. 规则分真规则、污染规则与隐藏免死条款三层，盲从必死，唯有找到逻辑矛盾点才能活命。',
        '2. 诡异生物同样受自身底层执念与规则约束，只要卡准边界条件就能反向拿捏诡异。',
        '3. 每次完美通关都会在现实引发全球直播震动，提升生存积分并解锁更高危的终极禁区。',
        worldSrcName
          ? `4. 融合拆书基因：吸收《${worldSrcName}》的诡异压迫感与高智商破局结构，让每条规则都埋着反转爽点。`
          : '4. 副本间暗藏统一幕后真相，每次破局都在拼凑世界崩坏的底层拼图。',
      ].join('\n'),
      goldenFinger: [
        `【规则异常透视/反向推演面板（金手指权重 ${weights.goldenFinger}%）】`,
        '• 破绽标红：扫过规则纸条或诡异本体时，可直接标记隐藏词眼、逻辑漏洞与诡异恐惧阈值。',
        '• 反向卡死：利用副本规则冲突制造死循环，迫使原本无解的诡异反过来替主角打工或交出鬼物。',
        gfSrcName
          ? `• 融合强化：结合《${gfSrcName}》的收益循环，每次反杀诡异都能收获高额恐惧值与限定道具。`
          : '• 代价与张力：高阶推演需在倒计时内当面贴脸验证，越极限操作奖励倍率越高。',
      ].join('\n'),
      protagonistCard: [
        '【主角人设卡：沈砚（极度理智的规则拆解狂 × 毒舌求生玩家）】',
        '• 表层气质：面对索命鬼怪心跳不超八十，比起恐惧更在意“这条规则写得合不合逻辑”。',
        '• 里层底色：敏锐冷峻、护短且擅长反套路；别人在副本里哭着求活，他在副本里疯狂薅诡异羊毛。',
        '• 核心口癖：“规则第四条只说不能回头，又没说不能倒着走。” / “别吓唬我，你先解释一下你为什么违反了自己贴的告示。”',
        comedySrcName
          ? `• 融合反差：吸收《${comedySrcName}》的高反差互动，让恐怖副本在紧绷与爆笑反杀间高频切换。`
          : '• 爽感反差：弹幕与同行以为他在作死，下一秒诡异反而被他逼到原地死机。',
      ].join('\n'),
      dialogueLead: `【玩梗与压迫节奏（权重 ${weights.comedyAndMemes}%）】先用 2–3 句冷冽感官细节把诡异窒息感拉满，再用主角一句冷静到离谱的反常识拆解直接破局。`,
      baseChapters: [
        {
          chapterNo: 1,
          title: '第1章：永夜公寓第一夜，别人都躲床底，我拿红笔批改了守则',
          hook: '午夜十二点整，门外准时响起指甲刮门声，血色纸条滑进门缝，要求三分钟内做出生死抉择。',
          conflict: '同屋玩家吓得面色惨白，按照第一条规则锁死房门，却不知道那恰恰是污染后的陷阱规则。',
          payoff: '主角一眼看穿纸条第二条与第五条的逻辑矛盾，反手把门打开一条缝递出一张过期物业催费单，门外诡异当场触发规则冲突原地僵死。',
          memeLine: '“敲门之前先看看你自己贴的住户须知——晚上十点后禁止噪音扰民，懂？”',
        },
        {
          chapterNo: 2,
          title: '第2章：物业经理索命上门，结果被我卡出规则死循环',
          hook: '副本首次死亡倒计时开启，二楼走廊灯光逐盏熄灭，没有五官的物业经理提着消防斧步步逼近。',
          conflict: '走廊两头被鬼打墙封死，所有物理攻击完全无效，同行玩家险些被直接抹杀。',
          payoff: '主角利用走廊镜面与投诉条款，让物业经理同时触发“必须接待投诉”与“禁止靠近镜子”双规则，当场自爆掉出关键钥匙。',
          memeLine: '“你再往前走一步就属于无证上岗了，要不我帮你把投诉电话打到顶楼？”',
        },
        {
          chapterNo: 3,
          title: '第3章：顶楼鬼王亲自下场验收，反手给我颁了优秀住户证',
          hook: '公寓幕后主宰察觉异常，亲自降临四楼电梯口，全球直播间弹幕瞬间刷屏哀嚎。',
          conflict: '整栋楼的规则全部被主宰改写，常规逃生路线彻底封死。',
          payoff: '主角亮出从前三关拼出的隐藏产权漏洞，直接接管电梯控制权并反客为主收租，主宰被迫退让并奉上S级通行凭证。',
          memeLine: '“别摆boss架子了，你这栋楼的消防通道都没达标，先签个整改承诺书吧。”',
        },
      ],
      openingSample: `走廊里的声控灯灭到第三盏时，门缝底下慢慢滑进一张发潮的黄纸。
屋里另外三个新人缩在墙角，连大气都不敢喘。纸条上用暗红墨水写着五条《永夜公寓住户守则》，墨迹像是刚干不久，凑近还能闻见一股铁锈味。
“完了……第二条说听见敲门声绝不能回应，可第四条又说物业查房必须在十秒内应门！”眼镜男声音发抖，“这根本就是死局！”
“笃、笃、笃。”
门外不紧不慢响起三声敲门，紧接着是个干瘪得像砂纸摩擦的嗓音：“查水表，开门。”
沈砚没躲，反而拎起桌上的红笔走到门边，盯着纸条最底下一行几乎被水渍泡烂的小字笑了。
他清了清嗓子，冲着猫眼外那只充血的眼球扬声道：“师傅，麻烦先出示一下工牌——另外你现在已经超过晚上十点半，属于违规噪音扰民，按第一条守则，你得先去楼下罚站十分钟。”
猫眼外死一般的寂静持续了整整五秒。
下一瞬，门外传来一阵极其刺耳的抓挠声，那道黑影竟真的僵硬地转过身，一步一顿往楼梯口退了下去。`,
    };
  }

  if (genre === 'urban') {
    return {
      genreLabel: '都市脑洞/高武',
      worldRule: [
        `【核心世界规则（世界观权重 ${weights.worldBuilding}%）】现代都市表层之下暗藏高武/超凡/资本阶层壁垒，普通人被死死按在晋升通道底端。`,
        '1. 资源与实力高度挂钩，信息差与隐藏潜规则决定了99%的人只能给顶层打工。',
        '2. 现代商业、直播舆论与超凡武道深度交织，一场公开打脸往往能瞬间撬动全城热搜与势力洗牌。',
        worldSrcName
          ? `3. 融合拆书基因：吸收《${worldSrcName}》的高频都市冲突节奏，保证每章都有实打实的现实利益与阶层跃迁。`
          : '3. 从底层逆袭到城市掌局者，爽点直接锚定房子、资产、实力评级与公开打脸。',
      ].join('\n'),
      goldenFinger: [
        `【都市逆袭/超凡量化面板（金手指权重 ${weights.goldenFinger}%）】`,
        '• 价值透视与即时返现/加点：可将日常选择、隐藏商机或对手破绽直接量化为清晰数值与暴击奖励。',
        '• 逆向升级闭环：越是被看轻、越是被打压的场合，触发的逆转倍率与隐藏成就越高。',
        gfSrcName
          ? `• 融合强化：结合《${gfSrcName}》的外挂爽感，做到低门槛上手、高上限炸场。`
          : '• 强节奏兑现：每 1–2 章必有一次立竿见影的实力暴涨或公开反转。',
      ].join('\n'),
      protagonistCard: [
        '【主角人设卡：陆野（松弛狠辣的都市破局者）】',
        '• 表层气质：不内耗、不憋屈，能当场结清的账绝不留到明天；面对装腔作势的上位者自带降维幽默感。',
        '• 里层底色：算账极精、底线清晰、护短不手软；顺风局稳健收割，逆风局敢直接掀桌子。',
        '• 核心口癖：“别跟我画大饼，先说违约金按几倍赔。” / “你们管这叫顶配？不好意思，我刚把它当入门款买了。”',
        comedySrcName
          ? `• 融合反差：借鉴《${comedySrcName}》的对话张力，让每次都市打脸既解气又带笑点。`
          : '• 爽感反差：表面平平无奇，真摊牌时全城大佬连夜排队递名片。',
      ].join('\n'),
      dialogueLead: `【都市强节奏指南（权重 ${weights.comedyAndMemes}%）】少讲空泛大道理，直接用具体数字、现实细节与干脆利落的回怼推进冲突。`,
      baseChapters: [
        {
          chapterNo: 1,
          title: '第1章：开局被当众克扣裁员，我的面板直接把老板底牌标红了',
          hook: '主角刚熬完大夜完成核心项目，却在庆功宴前被上司联合关系户当众踢出局，还倒打一耙索赔违约金。',
          conflict: '全场同事冷眼旁观，关系户得意洋洋准备拿主角祭天立威。',
          payoff: '金手指瞬间激活，直接标出对方暗箱操作漏洞与暴击翻盘方案；主角当场甩出实锤证据反手拿走双倍补偿，还截胡了对方最看重的大客户。',
          memeLine: '“开除可以，顺便把你们刚才偷偷删掉的备份恢复一下——我手机录屏连着云端呢。”',
        },
        {
          chapterNo: 2,
          title: '第2章：首笔暴击到账，曾经高攀不起的圈子连夜求我入局',
          hook: '离开原单位不到两小时，昔日嘲讽主角的同行在高规格场合再度撞见主角，以为他走投无路。',
          conflict: '对方联合场地负责人故意刁难，试图让主角当场下不来台。',
          payoff: '主角直接亮出面板锁定的顶级资源/实力评级，全场态度一秒反转，顶级大人物主动迎上来握手，反派脸当场绿透。',
          memeLine: '“刚才谁说我进不来这个门来着？麻烦让一让，你挡着我签字了。”',
        },
        {
          chapterNo: 3,
          title: '第3章：地下/高阶圈层正式邀约，全城格局一夜改写',
          hook: '主角的强势崛起引起城市隐藏顶级势力的注意，对手不服气搬出真正的靠山压阵。',
          conflict: '靠山带着压倒性资本/实力降临，限定主角二十四小时内低头认错。',
          payoff: '主角当场完成金手指首次进阶，反手把靠山最看重的筹码收入囊中，一夜登顶全城热议焦点。',
          memeLine: '“二十四小时太久了，给你三分钟——现在决定是谁给谁道歉。”',
        },
      ],
      openingSample: `会议室玻璃门外站着七八个看热闹的同事，没人出声。
周主管把一纸辞退通知拍在桌上，推了推金丝眼镜：“陆野，不是公司不念旧情，你这个方案漏洞百出，今天签了字，还能给你留点体面。”
旁边的关系户端着冰美式靠在椅背上，笑得一脸敷衍：“就是，年轻人别总觉得自己不可替代，这行最不缺的就是加班的。”
陆野没急着发火，低头看了眼文件，视线边缘忽然跳出一排清晰得像高清 HUD 的红色批注——
【检测到核心漏洞：对方三分钟前刚把你的原始测算表替换成了篡改版，且大客户李总正在楼下大堂，五分钟后抵达会议层。】
陆野乐了，顺手抽出兜里的钢笔转了一圈。
“行啊，字我可以签。”他抬眼盯着周主管，“不过签字之前，周主管要不要先解释一下，为什么你电脑回收站里，躺着我昨天交上去的完整原稿？”
周主管端着茶杯的手猛地一抖，滚烫的茶水直接泼了半袖子。`,
    };
  }

  if (genre === 'romance') {
    return {
      genreLabel: '现言/古言脑洞',
      worldRule: [
        `【核心世界规则（世界观权重 ${weights.worldBuilding}%）】穿书/重生进入原本充满狗血与降智套路的剧本世界，女主彻底撕毁苦情工具人剧本。`,
        '1. 原著主线自带强剧情惯性，但女主只要用现代清醒逻辑与反套路操作，就能把虐文硬生生改成爆笑爽文。',
        '2. 感情线与事业线双线并行：拒当恋爱脑，反派、权贵与冷面大佬反而被女主的反差鲜活彻底吸引。',
        worldSrcName
          ? `3. 融合拆书基因：吸收《${worldSrcName}》的高黏性情绪拉扯与爽感反转，每章都有名场面。`
          : '3. 信息差（弹幕/读心/先知剧本）制造持续喜剧张力与高甜微拉扯。',
      ].join('\n'),
      goldenFinger: [
        `【反套路先知/读心弹幕系统（金手指权重 ${weights.goldenFinger}%）】`,
        '• 剧本剧透与弹幕同步：提前看见反派算计与原著坑点，还能通过打破狗血剧情赚取翻身筹码。',
        '• 情绪反差放大：女主表面乖巧按规矩走，心里疯狂精准吐槽，偏偏被关键大佬听得一清二楚。',
        gfSrcName
          ? `• 融合强化：结合《${gfSrcName}》的爽点反馈，把每次宅斗/职场/豪门陷害都变成大型打脸现场。`
          : '• 强互动甜爽：既能手撕绿茶渣男，又能和冷面大佬打出极限反差互动。',
      ].join('\n'),
      protagonistCard: [
        '【主角人设卡：苏念（清醒毒舌反套路大女主）】',
        '• 表层气质：情绪稳定、爱钱爱自由、主打一个“谁给我找不痛快我当场让他更不痛快”。',
        '• 里层底色：洞察人心、手段利落、护短又有烟火气，绝不为不值得的人消耗半点内耗情绪。',
        '• 核心口癖：“五百万支票先到账，离婚协议我连夜给你排版加粗。” / “这虐文剧本谁爱演谁演，反正我不接。”',
        comedySrcName
          ? `• 融合反差：吸收《${comedySrcName}》的爆笑吐槽腔，让古言/现言读者一边拍桌狂笑一边疯狂追更。`
          : '• 情感张力：越是理智搞钱搞事业，冷面大佬越是步步沦陷主动递梯子。',
      ].join('\n'),
      dialogueLead: `【甜爽对话指南（权重 ${weights.comedyAndMemes}%）】禁用油腻套话，靠机锋对白、内心 OS 反差与微动作（挑眉、递单据、轻笑）拉满拉扯感。`,
      baseChapters: [
        {
          chapterNo: 1,
          title: '第1章：刚穿成虐文冤种女配，我反手把退婚/离婚协议改成加价版',
          hook: '一睁眼正撞上原著经典羞辱名场面：渣男与白莲花当众逼迫女主低头认错让位。',
          conflict: '满堂宾客等着看女主哭闹崩溃，一旦按原剧情发疯就会彻底坐实恶毒罪名被净身出户。',
          payoff: '女主淡定掏出事先算好的账单与证据，当众把白莲花算计拆得干干净净，拿着最高额赔偿优雅退场，把全场看得目瞪口呆。',
          memeLine: '“演苦情戏另外收费，先把属于我的那份资产结清，咱们好聚好散。”',
        },
        {
          chapterNo: 2,
          title: '第2章：冷面大佬以为我要抱大腿，却听见我心里疯狂吐槽他',
          hook: '退场后的女主意外与全书最惹不起的权贵/大佬正面相遇，对方原以为她是来欲擒故纵。',
          conflict: '旁人暗中挑拨离间，试图借大佬之手彻底封杀女主的退路。',
          payoff: '大佬意外听见/看穿女主的真实清醒心声，当场反手帮女主撑腰打脸挑拨者，还顺水推舟提出互利合作。',
          memeLine: '“大人放心，我这人最讲契约精神——只要给钱痛快，合作期间绝不恋爱脑。”',
        },
        {
          chapterNo: 3,
          title: '第3章：宴会/家宴反杀名场面，渣男悔青肠子求复合晚了',
          hook: '渣男与白莲花原以为女主离了他们寸步难行，却在重要场合看见女主光芒万丈登场。',
          conflict: '白莲花狗急跳墙设局栽赃，试图当众毁掉女主名声与新事业。',
          payoff: '女主联合早有准备的大佬当场反将一军，不仅让造谣者颜面扫地，还彻底立住大女主口碑与双向拉扯名场面。',
          memeLine: '“怎么，当初不是说离了你我就活不下去吗？现在看来，过得不太好的另有其人啊。”',
        },
      ],
      openingSample: `水晶吊灯亮得晃眼，满屋子宾客都在等着看笑话。
对面沙发上，白莲花红着眼圈往男人怀里缩了缩：“姐姐，我知道你心里委屈，可感情的事勉强不来……”
男人冷着脸甩出一张支票：“签了协议，这些钱够你安稳过半辈子，别再闹得大家难看。”
换作原著里那个恋爱脑，这会儿早该哭着扑上去撕协议了。
苏念却只是低头扫了眼支票上的零，眼睛瞬间亮了三分，麻利地从包里摸出随身带的计算器按了两下。
“先别急着深情对望。”她抬起头，笑得比在场谁都真诚，“这套房子首付我出了六成，公司初期垫资有银行流水，再加上你们二位刚才当众造谣的精神损失费——这张支票少了个零。补齐了，我立马签字，顺便祝二位百年好合、千万锁死。”
空气安静了两秒，坐在主位一直冷眼旁观的大佬忽然低笑出声，饶有兴致地多看了她一眼。`,
    };
  }

  if (genre === 'history') {
    return {
      genreLabel: '历史权谋种田',
      worldRule: [
        `【核心世界规则（世界观权重 ${weights.worldBuilding}%）】乱世/王朝末年，门阀垄断知识与盐铁，寒门与流民举步维艰。`,
        '1. 现代基础工程、财务核算、后勤组织力与军工改良在古代具备绝对降维优势。',
        '2. 朝堂博弈讲求“大义名分 + 实打实粮饷”，不能光靠嘴炮，必须用粮食、火器、商路和民心一步步碾压旧秩序。',
        worldSrcName
          ? `3. 融合拆书基因：吸收《${worldSrcName}》的爽快种田基建与朝堂反杀节奏，爽点扎实不悬浮。`
          : '3. 从一县之地起步，以点破面撬动全天下格局。',
      ].join('\n'),
      goldenFinger: [
        `【现代知识库 / 民心基建推演图（金手指权重 ${weights.goldenFinger}%）】`,
        '• 工艺配方与沙盘推演：可按当地矿产、农时与人口即时给出可落地的改良方案与粮草预警。',
        '• 势力养成反馈：每收服一名良才或打通一条商路，都能显著加速技术迭代与治下凝聚力。',
        gfSrcName
          ? `• 融合强化：结合《${gfSrcName}》的高频正反馈机制，种田与权谋双线爽感不断档。`
          : '• 强现实落地：小到精盐水泥、大到织造军械，步步都能换来真金白银与实权。',
      ].join('\n'),
      protagonistCard: [
        '【主角人设卡：顾承安（务实腹黑的现代穿越实干家）】',
        '• 表层气质：笑眯眯像个只爱算账的读书人，实则算盘打得比老狐狸还精，翻脸比翻书还快。',
        '• 里层底色：护短爱民、极度讨厌尸位素餐的贪官世家，信奉“真理只在粮仓满、刀锋利时有效”。',
        '• 核心口癖：“大人讲仁义道德，那咱就先对一对今年县库的账本。” / “别跟我谈祖宗之法，先问问我身后三千精兵答不答应。”',
        comedySrcName
          ? `• 融合反差：借鉴《${comedySrcName}》的轻松吐槽与群像互动，让厚重历史读起来毫不沉闷。`
          : '• 人物张力：满朝文武以为他只是个会赚钱的能臣，回过神时半壁江山已尽入其手。',
      ].join('\n'),
      dialogueLead: `【历史爽文对话指南（权重 ${weights.comedyAndMemes}%）】半文不白适度点睛，用利落短句拆穿古人酸腐套话，打造降维幽默感。`,
      baseChapters: [
        {
          chapterNo: 1,
          title: '第1章：穿成流放小官/落魄庶子，开局先靠一锅雪花精盐救活全城',
          hook: '寒冬将至，府库空虚且上官故意卡死赈灾粮，明摆着要把主角逼死在任上。',
          conflict: '本地豪强囤积居奇坐地起价，嘲笑主角一个毛头书生撑不过三天。',
          payoff: '主角连夜搭起提纯炉晒出雪白精盐，半日换回三万斤救命粮，当场打崩豪强垄断价格。',
          memeLine: '“你们囤着发苦的粗盐当宝贝？不好意思，我这儿论筐卖，还买二送一。”',
        },
        {
          chapterNo: 2,
          title: '第2章：贪官带兵上门强抢秘方，反被我用连环账本送进大牢',
          hook: '精盐暴利立刻引来州府贪官垂涎，对方带衙役直接封门，污蔑主角私贩违禁品。',
          conflict: '强龙难压地头蛇，旁人劝主角交出秘方破财消灾。',
          payoff: '主角早就把七成干股挂在了钦差/皇室名下，当场掏出公文与铁证，贪官踢到铁板当场被拿下。',
          memeLine: '“大人要查封可以，记得把这份礼单亲手交到京城那位手里，别漏了一两银子。”',
        },
        {
          chapterNo: 3,
          title: '第3章：强敌压境试探，新式工坊首秀直接惊动朝堂',
          hook: '邻境叛军/蛮族趁夜袭扰，周边州县闭门自保，以为这座小城必破无疑。',
          conflict: '守城兵力悬殊，老将断言绝无守住可能。',
          payoff: '主角亮出改良城防与连发弩阵，一战大破来敌，捷报传回京城，皇帝与群臣震动。',
          memeLine: '“打仗打的就是后勤和射程——他们冲不过三百步，还怎么跟咱们拼命？”',
        },
      ],
      openingSample: `腊月的风像刀子似的往破衙门缝里灌。
师爷搓着冻红的手，苦着脸把空账本摊在案上：“大人，州府那边又把赈灾粮扣下了。城西那几家盐商放出话来，说您要是肯把盐引让出去，他们倒是可以借咱们两百石陈米。”
门外已经隐约传来灾民压抑的哭声，几个衙役缩在廊下，眼神飘忽，显然都在盘算着什么时候跑路。
顾承安吹了吹瓷碗里漂着粗沫的热水，不慌不忙把账本合上：“借两百石陈米，换我一城命脉？他们这算盘珠子都快崩到我脸上了。”
他站起身，拎起案角那包刚从后院土灶里析出来的雪白结晶，往桌上一倒。
细得像初雪一样的盐粒在烛火下泛着亮光，师爷瞪圆了眼，指尖颤巍巍沾了一点放进嘴里，整个人瞬间僵住。
“这、这没有半分苦涩味！大人，这拿到府城能卖出十倍价钱！”
“十倍太黑了。”顾承安拍掉手上的盐沫，笑得温和，“卖五倍就行——顺便去告诉城西那几位老爷，明天太阳落山前，我要他们跪着求我收他们的旧粮。”`,
    };
  }

  if (genre === 'scifi') {
    return {
      genreLabel: '科幻末世游戏',
      worldRule: [
        `【核心世界规则（世界观权重 ${weights.worldBuilding}%）】末世灾变/全球游戏化降临，现实世界接入残酷生存数值体系，资源与进化窗口转瞬即逝。`,
        '1. 物资、安全屋、天赋词条与隐藏副本首杀决定生存上限，一步先则步步先。',
        '2. 高维文明/游戏系统不断刷新灾难版本，唯有持续进化与垄断核心科技才能站在食物链顶端。',
        worldSrcName
          ? `3. 融合拆书基因：吸收《${worldSrcName}》的强生存紧迫感与硬核囤货/刷级爽感。`
          : '3. 数值成长清晰直观，装备升级与基地建设给足读者掌控感。',
      ].join('\n'),
      goldenFinger: [
        `【版本先知 / 无限词条合成终端（金手指权重 ${weights.goldenFinger}%）】`,
        '• 隐藏机制透视：能看到普通玩家看不见的隐藏掉落率、弱点坐标与物资升级配方。',
        '• 废品进化合成：别人眼里的破铜烂铁与低级天赋，在主角手里可以跨阶融合为唯一神话级装备。',
        gfSrcName
          ? `• 融合强化：结合《${gfSrcName}》的数据暴击体验，每场战斗都产出肉眼可见的战力飞跃。`
          : '• 基地/战甲养成：打造移动堡垒与专属军团，末世也能过得比旧世界还舒坦。',
      ].join('\n'),
      protagonistCard: [
        '【主角人设卡：许燃（极致实用主义的硬核生存玩家）】',
        '• 表层气质：冷静果断、囤货强迫症、对圣母道德绑架彻底免疫。',
        '• 里层底色：战术头脑拉满、动手能力极强，擅长用最小损耗打穿最高难度首杀。',
        '• 核心口癖：“道德绑架能挡住三级丧尸吗？不能就请滚出我的安全区。” / “别人打怪靠命，我打怪靠满配火力覆盖。”',
        comedySrcName
          ? `• 融合反差：借鉴《${comedySrcName}》的轻快网感，让废土求生既有硬核科技感又有爆笑反差。`
          : '• 爽感反差：全服挣扎求生时，主角在满电堡垒里一边吃火锅一边收割全球首杀公告。',
      ].join('\n'),
      dialogueLead: `【科幻数据爽感指南（权重 ${weights.comedyAndMemes}%）】用精准数值提示、装备改造细节与干脆利落的冷吐槽打造极强代入感。`,
      baseChapters: [
        {
          chapterNo: 1,
          title: '第1章：全球数据化倒计时十小时，我先把隐藏唯一职业抢了',
          hook: '天穹浮现血红倒计时，世界即将进入末世游戏纪元，大多数人还以为是巨型全息广告。',
          conflict: '前世坑害主角的恶邻与上司正想低价骗走主角手里的启动资金和仓库钥匙。',
          payoff: '主角直接反手变现全部冗余资产，抢在零点前囤满关键核心组件，并踩点卡出全球唯一的隐藏成长词条。',
          memeLine: '“现在嫌我囤发电机的样子像疯子？等明天停电断网，咱们再聊价格。”',
        },
        {
          chapterNo: 2,
          title: '第2章：首波怪潮降临，别人拿菜刀拼命，我的合成机枪已经上线了',
          hook: '零点钟声敲响，城市街道瞬间刷出第一批变异怪物，通讯中断、秩序崩塌。',
          conflict: '小区恶霸带人试图强闯主角加固好的安全屋抢物资。',
          payoff: '主角启动刚合成的自动防御塔与强化装备，三秒清空怪潮顺带把强闯者直接赶出楼道，全服首杀公告瞬间刷屏。',
          memeLine: '“门外那帮兄弟别敲了，我这防盗门刚升到紫色品质，你们手疼不疼？”',
        },
        {
          chapterNo: 3,
          title: '第3章：跨区隐藏秘境开启，单刷精英领主震惊全服排行榜',
          hook: '首个区域级资源秘境刷新，各大先行者小队虎视眈眈准备清场包圆。',
          conflict: '霸道公会堵在入口收取高额过路费，试图抢夺主角发现的隐藏入口。',
          payoff: '主角靠终端弱点坐标越级单杀秘境领主，拿走核心能源核心完成堡垒一阶进化，强势登顶全服战力榜首。',
          memeLine: '“抱歉啊各位，这Boss我已经单刷完了，你们要不顺便把门口清理一下？”',
        },
      ],
      openingSample: `天空暗下来的时候，手机屏幕上同步弹出一行无法关闭的猩红倒计时：
【距离《深渊纪元》全球强制公测剩余：00:09:58】
街对面写字楼里爆出一阵哄笑，没人当真，甚至有人举着手机拍短视频配文“哪家大厂搞的营销”。
许燃没笑，反手把卷帘门拉下半截，看着面前堆成小山的锂电池组、净水滤芯和工业级焊接机，眼底闪过一块只有他自己能看见的淡蓝色面板——
【检测到可合成组件：民用无人机 × 4 + 工业射钉器 × 2 → 进阶为「自动哨戒蜂群（精良）」】
门外忽然传来急促的拍门声，房东侄子探进半个脑袋嗤笑：“许燃，你真信网上传的末世啊？正好你这仓库我要收回来租给别人，限你今晚搬走！”
许燃头也没抬，顺手按下合成确认键。
四架泛着冷金属光泽的改装无人机“嗡”地齐齐升空，红外瞄准点整齐划一落在门框上。
“房租我交到年底，白纸黑字。”许燃拎起扳手冲他笑了笑，“另外还有九分钟停电，你现在跑回家买两箱泡面，兴许还来得及。”`,
    };
  }

  if (genre === 'xuanhuan') {
    return {
      genreLabel: '玄幻仙侠',
      worldRule: [
        `【核心世界规则（世界观权重 ${weights.worldBuilding}%）】大道争锋、弱肉强食的广袤修仙世界，宗门林立、机缘与杀机并存。`,
        '1. 灵根资质与宗门出身决定常规修行上限，但古老遗迹与逆天悟性/系统机制足以打破阶层封锁。',
        '2. 每次境界突破、宗门大比与秘境争夺都伴随实打实的战力碾压与名望扩散。',
        worldSrcName
          ? `3. 融合拆书基因：吸收《${worldSrcName}》的高燃升级闭环与宗门冲突结构，爽点密集不拖沓。`
          : '3. 境界体系清晰（炼气→筑基→金丹→元婴→化神），越阶反杀爽感极强。',
      ].join('\n'),
      goldenFinger: [
        `【逆天悟性 / 词条推演面板（金手指权重 ${weights.goldenFinger}%）】`,
        '• 功法简化与极速推演：凡俗残篇一眼看穿破绽，直接推演出超越圣阶的完美版本。',
        '• 实战暴击返还：每次破境、炼丹或斗法都能截留高额悟道值，形成滚雪球式越阶成长。',
        gfSrcName
          ? `• 融合强化：融合《${gfSrcName}》的核心外挂体验，前期立威够快、中后期上限够高。`
          : '• 强隐蔽反差：外人眼中的废材/杂役，实则早已把顶级神通肝到圆满大成。',
      ].join('\n'),
      protagonistCard: [
        '【主角人设卡：陈渊（表面稳健藏锋、出手必绝杀的逆袭剑修）】',
        '• 表层气质：不争无谓口舌，平日低调发育，该亮剑时绝不留半点后患。',
        '• 里层底色：道心坚定、悟性逆天、极度护短；别人靠丹药堆境界，他靠满级功法直接降维秒杀。',
        '• 核心口癖：“你们宗门压箱底的绝学，就只有这点变化？” / “既然上了生死台，就别指望我只废你一条胳膊。”',
        comedySrcName
          ? `• 融合反差：吸收《${comedySrcName}》的爽利对话节奏，让传统玄幻焕发轻快网感。`
          : '• 爽感反差：越阶出剑如砍瓜切菜，老祖宗当场破防抢着收徒。',
      ].join('\n'),
      dialogueLead: `【玄幻燃爽节奏指南（权重 ${weights.comedyAndMemes}%）】舍弃冗长招式说明，用干脆利落的动作起手、反派震惊反应和一针见血的短台词拉满高燃爽感。`,
      baseChapters: [
        {
          chapterNo: 1,
          title: '第1章：废丹房杂役开局，我一眼看穿镇宗剑诀的三处致命暗伤',
          hook: '宗门考核在即，主角因灵根被判定为下品，遭内门恶霸当众夺走月俸丹药并逼签外放契。',
          conflict: '执法执事偏袒权贵弟子，扬言主角若接不住对方三招，便直接逐出山门。',
          payoff: '逆天悟性面板瞬间激活，当场推演出对方剑招死穴；主角仅用最基础的铁剑一招破招，反手把恶霸抽飞十丈远。',
          memeLine: '“练了三年连起手式都漏风，就这还敢号称内门第一剑？”',
        },
        {
          chapterNo: 2,
          title: '第2章：随手把废丹炼成极品灵液，藏经阁老祖连夜坐不住了',
          hook: '恶霸搬来丹堂师兄试图断主角资源，反手把一堆剧毒废丹塞给主角充当考核任务。',
          conflict: '所有人都等着看主角炸炉受伤、彻底沦为废人。',
          payoff: '主角借面板剔除丹毒、重组药性，一炉炼出丹纹满溢的极品宝丹，异象惊动闭关多年的老祖亲自现身护短。',
          memeLine: '“师兄送来的这批废料成色不错，下回还有这种好事，记得多送几筐。”',
        },
        {
          chapterNo: 3,
          title: '第3章：外门大比一剑镇压全场，昔日弃我者跪求回头',
          hook: '宗门大比正式开战，各大山峰真传齐聚，幕后黑手暗中把主角分进死亡小组。',
          conflict: '对手祭出高阶法宝步步紧逼，准备借大比名义当场格杀主角。',
          payoff: '主角当众破境、剑意冲霄，一剑劈碎法宝横扫全场，夺得魁首并让幕后长老颜面尽失。',
          memeLine: '“下一位一起上吧，我赶着回去领魁首赏赐，不想耽误晚饭。”',
        },
      ],
      openingSample: `演武场石板被烈日晒得发烫，周围外门弟子围成一圈，目光里大多带着几分看戏的冷淡。
赵明轩横剑挡在石阶前，脚尖轻蔑地踢翻了地上的粗瓷药瓶：“陈渊，下品杂灵根就别浪费宗门的聚气丹了。今儿你主动把名额让出来，我还能替你在执事堂求个情，留你在柴房打杂。”
人群里响起几声低笑。执事堂长老负手立在高台边缘，眼皮都没抬一下，显然早已默许。
陈渊蹲下身，慢条斯理把滚落的药瓶捡起来拍了拍灰，视线掠过赵明轩腰间那柄嗡鸣不止的青锋剑。
一行淡金色篆文倏然在他眼前铺开——
【青云基础剑诀（残缺版）：第三息灵力回转滞涩，左肋空门暴露零点七寸。】
陈渊站直身子，拎起手里那柄磨得发亮的杂役铁剑，笑了笑：“丹药可以给你，前提是你先接我一剑。接住了，我立马卷铺盖走人。”
赵明轩嗤笑一声，挥剑直刺，剑气尚未及身，陈渊已贴着那道致命空门一步欺近，铁剑剑背“啪”地抽在他手腕上。
青锋脱手倒飞，插在十丈外的石柱上剧烈震颤，满场哄笑声戛然而止。`,
    };
  }

  // Default: 'coder-isekai' (preserves existing signature blueprint quality & tests)
  return {
    genreLabel: '程序员穿书热更',
    worldRule: [
      `【核心世界规则（世界观权重 ${weights.worldBuilding}%）】整个修仙界其实是天道强行把主角烂尾网文草稿编译上线后的“生产环境”。`,
      '1. 功法 = 祖传业务代码，流传越久冗余越多，动不动就灵气泄漏（内存泄漏）或走火入魔（死锁/堆栈溢出）。',
      '2. 护山大阵 = 高并发分布式网关，宗门长老从来不写异常处理，一旦输入非法灵力参数就会全山蓝屏。',
      '3. 渡劫飞升 = 天道主节点的压力测试，只有通过边界校验且没触发熔断的修士才能拿到上界接口凭证。',
      worldSrcName
        ? `4. 融合拆书基因：吸收《${worldSrcName}》的设定张力，让每次修 Bug 都直接牵动宗门利益与全大陆格局。`
        : '4. 每次热更新都会生成公开“天道更新日志”，引发正魔两道疯狂脑补与追捧。',
    ].join('\n'),
    goldenFinger: [
      `【天道源码热更新终端（金手指权重 ${weights.goldenFinger}%）】`,
      '• 查看权限（Read）：目光扫过万物即可浮现注释、作者当年留下的TODO吐槽、灵力调用栈与致命Bug标红。',
      '• 热更新权限（Hotfix）：消耗“吐槽震惊值/算力灵石”，可对阵法、法宝、功法提交实时补丁（限流、熔断、空指针保护、回滚到3秒前状态）。',
      gfSrcName
        ? `• 融合强化：结合《${gfSrcName}》的成长反馈机制，每修一个线上P0级大Bug就提权升级，同时随机暴露当年羞耻草稿注释。`
        : '• 制约与笑点：提交PR必须附带规范的 Commit Message，且每修一个线上P0级大Bug，天道就会给主角提高一级权限，同时随机暴露主角当年写下的羞耻草稿注释。',
    ].join('\n'),
    protagonistCard: [
      '【主角人设卡：林默（毒舌全栈架构师 × 烂尾作者）】',
      '• 表层气质：黑眼圈常驻、只想早点修完Bug回现代补觉的咸鱼打工人；说话带点死感吐槽，情绪稳定得像凌晨三点处理线上事故的老运维。',
      '• 里层底色：重度代码洁癖 + 护短狂魔；看到逻辑稀碎的功法和蠢到离谱的反派套路就手痒，忍不住当场重构顺便把反派脸抽肿。',
      '• 核心口癖：“这玩意儿也能跑通？上线前谁批的？” / “别装了，你那招的冷却时间我都给你改成404了。”',
      comedySrcName
        ? `• 融合反差：借鉴《${comedySrcName}》的人物张力，主角越想低调下班，反派与掌门越把他脑补成执掌天道的远古太上道祖。`
        : '• 喜剧反差：自己觉得只是在改低级语法错误，外人眼里却是言出法随、重塑天地法则的绝世仙尊。',
    ].join('\n'),
    dialogueLead: `【玩梗权重 ${weights.comedyAndMemes}%】每 3–5 句对话必抛一次“修仙庄严台词 × 程序员接地气吐槽”的反差包袱，绝不堆砌干瘪说教。`,
    baseChapters: [
      {
        chapterNo: 1,
        title: '第1章：刚穿进自己写的屎山，掌门就拿死循环大阵怼我脸？',
        hook: '林默一睁眼正跪在诛仙大殿，掌门玄霄子指责他私改天道法则，开启护山大阵准备当场炼化他。',
        conflict: '大殿剑气纵横、全宗门修士看死人一样盯着他；林默却在视野里看到了满屏飘红的“StackOverflowError：诛仙阵第7行未设退出条件”。',
        payoff: '林默随手往阵眼塞了半块缺角灵石当空指针校验参数，号称毁天灭地的诛仙大阵当场蓝屏熄火，还顺手弹出了他当年写的羞耻TODO注释。',
        memeLine: '“掌门，你这诛仙阵连空指针校验都没写，真不怕天道把你们全宗门进程直接Kill掉？”',
      },
      {
        chapterNo: 2,
        title: '第2章：三行补丁修好万年灵脉，全宗长老连夜喊我老祖',
        hook: '护山大阵熄火引来魔道暗桩趁虚而入，掌门急得胡子乱颤，以为宗门大难临头。',
        conflict: '大长老死鸭子嘴硬说林默是妖言惑众，非要强行重启老阵法，结果灵脉倒灌眼看就要炸山。',
        payoff: '林默亮出热更新终端，给护山大阵加上“限流熔断+自动回滚”补丁，三秒把魔道暗桩的反噬伤害原路反弹回去，顺便把宗门灵气产出拉高了三倍。',
        memeLine: '“行吧，看在你们五险一金还没跑路的份上，先给你推个Hotfix——记得把技术债结了，五万灵石不开发票。”',
      },
      {
        chapterNo: 3,
        title: '第3章：魔尊提刀上门做Code Review，结果当场被我迪化',
        hook: '原著最大反派灭世魔尊听闻天道异动，亲自撕裂虚空降临青云宗，点名要斩杀篡改法则的狂徒。',
        conflict: '全宗上下腿软跪地，林默扫了一眼魔尊的本命魔剑，发现那玩意儿竟是自己当年复制粘贴的半成品，还带一个“周二自动掉线”的隐藏定时任务。',
        payoff: '今天正好周二。林默掐表倒数三二一，魔尊的灭世魔剑准点熄火蓝屏；魔尊瞬间瞳孔地震，认定林默已参透因果大道，当场抱拳求林默收自己当架构学徒。',
        memeLine: '“魔尊哥，别摆造型了，还有三秒你的本命魔剑就该触发我当年写的周二定时重启了——三、二、一，你看，黑屏了吧？”',
      },
    ],
    openingSample: `大殿里静得连根针掉地上都听得见。
林默揉着发酸的后颈爬起来，差点以为自己熬夜赶稿猝死出幻觉了——满屋子白胡子老头穿着宽袍大袖，头顶还悬浮着一块泛红光的半透明日志框：
【警告：青云宗护山大阵第42行存在无限嵌套循环，预计60秒后内存溢出】
“狂徒！竟敢妄议护山大阵！”高台上的掌门玄霄子胡子气得直翘，一巴掌拍碎玉案，“今日不拿你祭阵，我青云宗颜面何存？”
林默愣了两秒，忽然乐了。
他拍掉裤腿上的灰，抬手指了指头顶那团直冒黑烟的剑阵：“掌门，先别急着喊口号。这阵法是我上周三凌晨两点赶稿随手糊弄的，里面连个退出条件都没写。你要是再往里灌灵力，不用我动手，它自己就能把山头炸成平地。”
玄霄子脸色瞬间一僵，刚要冷笑反驳，头顶阵盘“滋啦”一声炸出大片火花。
全殿修士齐刷刷抬头，只见半空中凭空飘出一行血红大字——
【NullPointerException：灵石余额不足，请尽快联系作者热更新。】`,
  };
}

function buildLocalFusion(
  req: FusionRequest,
  sources: DeconstructedBook[],
  warning?: string,
): FusionBlueprint {
  const rawProjectTitle = req.projectTitle.trim();
  const rawPremise = req.premise.trim();
  const sourcesHaveCoder = sources.some((s) =>
    CODER_SIGNAL_REGEX.test(`${s.title} ${s.category} ${s.tags.join(' ')} ${s.coreHook}`),
  );
  const starterBiasDetected =
    sources.length > 0 &&
    !sourcesHaveCoder &&
    isStarterCoderProject(rawProjectTitle, rawPremise);
  const effectiveSourceDriven = Boolean(req.sourceDrivenOnly) || starterBiasDetected;

  const styles = req.styles.map((s) => s.trim()).filter((s) => s.length > 0);
  const weights = req.weights;
  const targetChapterCount = clamp(req.chapterCount ?? 3, 3, 10);

  const sourceCorpus = sources
    .map((s) => `${s.title} ${s.category} ${s.tags.join(' ')} ${s.coreHook}`)
    .join(' ');
  const projectCorpus = effectiveSourceDriven
    ? ''
    : `${rawProjectTitle} ${rawPremise} ${styles.join(' ')}`;

  const resolvedGenre = resolveGenreFocus(
    req.genreFocus,
    projectCorpus,
    sourceCorpus,
    effectiveSourceDriven,
  );

  const sourceBookTitles =
    sources.length > 0 ? sources.map((s) => s.title) : [`自主原创基底（${resolvedGenre}）`];
  const combinedSourceTags = Array.from(
    new Set(sources.flatMap((s) => [s.category, ...s.tags])),
  )
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .slice(0, 8);

  const effectivePremise = effectiveSourceDriven
    ? sources
        .map((s) => `《${cleanBookName(s.title)}》（${s.category}）：${s.coreHook}`)
        .join('；')
    : rawPremise || DEFAULT_PROJECT.premise;

  const titleCtx = extractDynamicTitleContext(
    effectivePremise,
    combinedSourceTags,
    styles,
    sources,
    sources.map((s) => s.title),
  );

  const fusionMatrix = buildFusionMatrix(sources, weights, req.elementMapping);
  const worldSrc = pickMappedSource(sources, req.elementMapping?.worldSourceId, 0);
  const gfSrc = pickMappedSource(sources, req.elementMapping?.goldenFingerSourceId, 1);
  const comedySrc = pickMappedSource(sources, req.elementMapping?.comedySourceId, 3);

  const pack = buildGenreBlueprintPack(
    resolvedGenre,
    weights,
    worldSrc,
    gfSrc,
    comedySrc,
    titleCtx,
  );

  const recommendedTitles = buildDynamicTitlesFromContext(titleCtx, 6, 0);

  const dominantAxis = describeDominantWeights(weights);
  const firstSource = sources[0];
  const secondSource = sources[1];
  const displayProjectTitle = effectiveSourceDriven
    ? cleanBookName(recommendedTitles[0]?.title ?? titleCtx.primaryMotif)
    : cleanBookName(rawProjectTitle || DEFAULT_PROJECT.title);

  const logline =
    sources.length >= 2
      ? `【${pack.genreLabel}】融合《${cleanBookName(firstSource.title)}》（${firstSource.category}）与《${cleanBookName(secondSource.title)}》（${secondSource.category}）的核心基因，以「${dominantAxis}」为主轴，围绕「${titleCtx.primaryMotif} × ${titleCtx.secondaryMotif}」展开全新原创故事。`
      : sources.length === 1
        ? `【${pack.genreLabel}】基于《${cleanBookName(firstSource.title)}》（${firstSource.category}）的结构拆解与「${dominantAxis}」权重，提炼「${titleCtx.primaryMotif}」核心张力并原创重构新局。`
        : `【${pack.genreLabel}】围绕《${displayProjectTitle}》与「${dominantAxis}」高配权重打造：${effectivePremise.slice(0, 130)}${effectivePremise.length > 130 ? '……' : ''}`;

  const sourceMemeTips = sources
    .flatMap((s) => s.comedyAndMemeTechniques)
    .slice(0, 2);

  const dialogueStyleGuide: string[] = [
    pack.dialogueLead,
    '【动作穿插法则】禁用“沉声喝道/从容不迫地说道”，改用具体微动作与物件细节带出人物情绪。',
    '【强节奏张力】紧张对峙后迅速给出反转动作或一针见血的短句，避免冗长解释说明。',
    ...sourceMemeTips,
  ];

  const chapters = buildExtendedChapters(
    pack.baseChapters,
    targetChapterCount,
    pack.genreLabel,
    displayProjectTitle,
    gfSrc ? cleanBookName(gfSrc.title) : '',
  );

  return {
    id: `fusion-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    mode: 'local',
    genreApplied: resolvedGenre,
    sourceBookTitles,
    fusionMatrix,
    recommendedTitles,
    logline,
    worldRule: pack.worldRule,
    goldenFinger: pack.goldenFinger,
    protagonistCard: pack.protagonistCard,
    dialogueStyleGuide,
    goldenThreeChapters: chapters,
    openingSample: pack.openingSample,
    ...(warning !== undefined ? { warning } : {}),
  };
}

function parseLlmTitleIdeas(raw: unknown): TitleIdea[] | null {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.titles)
      ? raw.titles
      : null;
  if (!list) {
    return null;
  }
  const results: TitleIdea[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const entry = list[i];
    if (!isRecord(entry) || typeof entry.title !== 'string' || entry.title.trim().length === 0) {
      continue;
    }
    const rawScore = typeof entry.hookScore === 'number' ? entry.hookScore : 90;
    results.push({
      id: `title-llm-${Date.now()}-${i + 1}`,
      title: entry.title.trim(),
      angle: typeof entry.angle === 'string' && entry.angle.trim().length > 0 ? entry.angle.trim() : 'LLM 爆款创意',
      hookScore: clamp(rawScore, 60, 99),
      reason:
        typeof entry.reason === 'string' && entry.reason.trim().length > 0
          ? entry.reason.trim()
          : '结合核心脑洞与番茄高点击句式生成。',
    });
  }
  return results.length > 0 ? results : null;
}

function parseLlmChapterBeats(raw: unknown, fallback: ChapterBeat[]): ChapterBeat[] {
  if (!Array.isArray(raw) || raw.length < 3) {
    return fallback;
  }
  const targetLen = fallback.length;
  const parsed: ChapterBeat[] = [];
  for (let i = 0; i < targetLen; i += 1) {
    const item = raw[i];
    const fb = fallback[i];
    if (!isRecord(item)) {
      parsed.push(fb);
      continue;
    }
    parsed.push({
      chapterNo: i + 1,
      title: typeof item.title === 'string' && item.title.trim().length > 0 ? item.title.trim() : fb.title,
      hook: typeof item.hook === 'string' && item.hook.trim().length > 0 ? item.hook.trim() : fb.hook,
      conflict:
        typeof item.conflict === 'string' && item.conflict.trim().length > 0
          ? item.conflict.trim()
          : fb.conflict,
      payoff:
        typeof item.payoff === 'string' && item.payoff.trim().length > 0 ? item.payoff.trim() : fb.payoff,
      memeLine:
        typeof item.memeLine === 'string' && item.memeLine.trim().length > 0
          ? item.memeLine.trim()
          : fb.memeLine,
    });
  }
  return parsed;
}

export class FusionService {
  private readonly getLlmConfig: () => Promise<LlmConfig>;

  public constructor(getLlmConfig: () => Promise<LlmConfig>) {
    this.getLlmConfig = getLlmConfig;
  }

  public generateReplacementCandidates(
    opts: {
      premise: string;
      styles: readonly string[];
      sources: readonly DeconstructedBook[];
      avoidTitles: readonly string[];
      salt?: number;
      count?: number;
    },
  ): TitleIdea[] {
    const keywords = Array.from(
      new Set(opts.sources.flatMap((s) => [s.category, ...s.tags])),
    );
    const ctx = extractDynamicTitleContext(
      opts.premise,
      keywords,
      opts.styles,
      opts.sources,
      opts.avoidTitles,
    );
    return buildDynamicTitlesFromContext(ctx, opts.count ?? 8, opts.salt ?? 1);
  }

  public async generateTitles(req: TitleGenerateRequest): Promise<TitleIdea[]> {
    const fallback = buildLocalTitles(req);
    if (!req.useLlm) {
      return fallback;
    }

    try {
      const llmConfig = await this.getLlmConfig();
      if (!isLlmConfigured(llmConfig)) {
        return fallback;
      }

      const count = clamp(req.count ?? 8, 4, 12);
      const response = await callLlmChat(
        llmConfig,
        [
          {
            role: 'system',
            content:
              '你是全题材中文网文爆款书名策划师，擅长根据任意题材与任意自由风格创作辨识度极高、全网不撞名的原创书名。严禁强行套用无关的程序员或单一固定模板。请只输出纯 JSON 数组，不要多余解释。',
          },
          {
            role: 'user',
            content: [
              `请根据以下创作设定，生成 ${count} 个极具辨识度、风格丰富且避免全网撞名的中文网文原创书名：`,
              `核心内容：${req.premise}`,
              `风格倾向：${req.styles.length > 0 ? req.styles.join('、') : '不限风格，按题材内容自由发挥多种气质'}`,
              `核心元素关键词：${req.keywords.length > 0 ? req.keywords.join('、') : '按核心内容自主提炼'}`,
              '返回 JSON 数组，每项包含字段：title（带书名号）, angle（风格/切入点）, hookScore（80-99整数）, reason（一句话推荐理由）。',
            ].join('\n'),
          },
        ],
        1200,
      );

      const parsed = parseLlmTitleIdeas(extractJsonFromLlmResponse(response));
      if (parsed && parsed.length > 0) {
        return parsed.slice(0, count);
      }
      return fallback;
    } catch {
      return fallback;
    }
  }

  public async deconstructBook(req: DeconstructRequest): Promise<DeconstructedBook> {
    const fallback = buildLocalDeconstruction(req);
    if (!req.useLlm) {
      return fallback;
    }

    try {
      const llmConfig = await this.getLlmConfig();
      if (!isLlmConfigured(llmConfig)) {
        return fallback;
      }

      const { book } = req;
      const response = await callLlmChat(
        llmConfig,
        [
          {
            role: 'system',
            content:
              '你是资深中文网文拆书分析师，擅长提炼爆款书的核心钩子、金手指模式、黄金三章节奏与搞笑玩梗技法。请严格返回单个 JSON 对象。',
          },
          {
            role: 'user',
            content: [
              `请拆解以下网文作品：`,
              `书名：${book.title}`,
              `作者：${book.author} | 分类：${book.category} | 标签：${book.tags.join('、')}`,
              `简介：${book.abstract}`,
              book.sampleText ? `正文节选：${book.sampleText.slice(0, 800)}` : '',
              '请返回 JSON 对象，字段包括：coreHook(string), goldenFingerPattern(string), pacingBeats(4条string数组), comedyAndMemeTechniques(3-4条string数组), protagonistArchetype(string), dialogueRatio(0-100整数), conflictDensity(0-100整数), tags(string数组)。',
            ]
              .filter((line) => line.length > 0)
              .join('\n'),
          },
        ],
        1400,
      );

      const parsed = extractJsonFromLlmResponse(response);
      if (!isRecord(parsed)) {
        return fallback;
      }

      const pacingBeats = toStringArray(parsed.pacingBeats, fallback.pacingBeats).slice(0, 4);
      while (pacingBeats.length < 4) {
        pacingBeats.push(fallback.pacingBeats[pacingBeats.length]);
      }

      return {
        ...fallback,
        coreHook:
          typeof parsed.coreHook === 'string' && parsed.coreHook.trim().length > 0
            ? parsed.coreHook.trim()
            : fallback.coreHook,
        goldenFingerPattern:
          typeof parsed.goldenFingerPattern === 'string' &&
          parsed.goldenFingerPattern.trim().length > 0
            ? parsed.goldenFingerPattern.trim()
            : fallback.goldenFingerPattern,
        pacingBeats,
        comedyAndMemeTechniques: toStringArray(
          parsed.comedyAndMemeTechniques,
          fallback.comedyAndMemeTechniques,
        ).slice(0, 5),
        protagonistArchetype:
          typeof parsed.protagonistArchetype === 'string' &&
          parsed.protagonistArchetype.trim().length > 0
            ? parsed.protagonistArchetype.trim()
            : fallback.protagonistArchetype,
        dialogueRatio:
          typeof parsed.dialogueRatio === 'number' && Number.isFinite(parsed.dialogueRatio)
            ? clamp(parsed.dialogueRatio, 10, 90)
            : fallback.dialogueRatio,
        conflictDensity:
          typeof parsed.conflictDensity === 'number' && Number.isFinite(parsed.conflictDensity)
            ? clamp(parsed.conflictDensity, 20, 98)
            : fallback.conflictDensity,
        tags: toStringArray(parsed.tags, fallback.tags).slice(0, 6),
        mode: 'llm',
        analyzedAt: new Date().toISOString(),
      };
    } catch {
      return fallback;
    }
  }

  public async generateFusion(
    req: FusionRequest,
    sources: DeconstructedBook[],
  ): Promise<FusionBlueprint> {
    if (!req.useLlm) {
      return buildLocalFusion(req, sources);
    }

    const llmConfig = await this.getLlmConfig();
    if (!isLlmConfigured(llmConfig)) {
      return buildLocalFusion(
        req,
        sources,
        '未检测到已配置的大模型 API Key/接口地址，已自动切换至本地融书引擎生成完整蓝图。',
      );
    }

    const localBaseline = buildLocalFusion(req, sources);
    try {
      const sourceSummary =
        sources.length > 0
          ? sources
              .map(
                (s, idx) =>
                  `${idx + 1}. ${s.title}（${s.category}）｜核心钩子：${s.coreHook}｜金手指：${s.goldenFingerPattern}｜玩梗：${s.comedyAndMemeTechniques.join('；')}`,
              )
              .join('\n')
          : '无外部拆书卡，按项目核心设定原创强化。';

      const matrixText = (localBaseline.fusionMatrix ?? [])
        .map((row) => `- ${row.dimension}（权重 ${row.weight}%）：优先参考《${cleanBookName(row.sourceTitle)}》— ${row.extractedTrait}`)
        .join('\n');
      const chapterCount = localBaseline.goldenThreeChapters.length;

      const response = await callLlmChat(
        llmConfig,
        [
          {
            role: 'system',
            content:
              '你是全题材爆款融书策划与资深网文主编，擅长将多本不同题材的热门拆书基因原创重组为全新故事蓝图与高度差异化的原创书名。严禁强行引入与拆书内容无关的程序员/固定模板，严禁与原参考书或全网已有小说重名，风格随用户要求自由开放，只返回严格 JSON 对象。',
          },
          {
            role: 'user',
            content: [
              req.sourceDrivenOnly
                ? '创作基准：完全以本次勾选的拆书内容为主导自由原创，不受旧项目固定题材限制。'
                : `参考项目名称：${req.projectTitle}\n核心梗概：${req.premise}`,
              `题材方向：${localBaseline.genreApplied === 'free-mix' ? '自由跨界混搭（不限题材边界）' : localBaseline.genreApplied ?? 'auto'}`,
              `风格要求：${req.styles.length > 0 ? req.styles.join('、') : '不限风格，根据拆书内容自由发挥多样风格'}`,
              `融书权重：世界观=${req.weights.worldBuilding}%, 金手指=${req.weights.goldenFinger}%, 爽点节奏=${req.weights.pacingAndCoolPoints}%, 情绪/玩梗张力=${req.weights.comedyAndMemes}%`,
              `元素基因指定映射：\n${matrixText}`,
              `待融合拆书基因：\n${sourceSummary}`,
              `请返回严格 JSON 对象，字段：recommendedTitles(6条原创差异化数组，绝不与原书及常见热门书重名:{title,angle,hookScore,reason}), logline(string), worldRule(string), goldenFinger(string), protagonistCard(string), dialogueStyleGuide(string[]), goldenThreeChapters(${chapterCount}条:{chapterNo,title,hook,conflict,payoff,memeLine}), openingSample(约300-450字生动去AI味第一章开篇正文)。`,
            ].join('\n\n'),
          },
        ],
        chapterCount > 3 ? 3600 : 2600,
      );

      const parsed = extractJsonFromLlmResponse(response);
      if (!isRecord(parsed)) {
        return {
          ...localBaseline,
          warning: '大模型输出未符合结构化 JSON 格式，已自动回退至本地融书引擎结果。',
        };
      }

      const parsedTitles = parseLlmTitleIdeas(parsed.recommendedTitles) ?? localBaseline.recommendedTitles;

      return {
        id: `fusion-llm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        mode: 'llm',
        genreApplied: localBaseline.genreApplied,
        sourceBookTitles: localBaseline.sourceBookTitles,
        fusionMatrix: localBaseline.fusionMatrix,
        recommendedTitles: parsedTitles,
        logline:
          typeof parsed.logline === 'string' && parsed.logline.trim().length > 0
            ? parsed.logline.trim()
            : localBaseline.logline,
        worldRule:
          typeof parsed.worldRule === 'string' && parsed.worldRule.trim().length > 0
            ? parsed.worldRule.trim()
            : localBaseline.worldRule,
        goldenFinger:
          typeof parsed.goldenFinger === 'string' && parsed.goldenFinger.trim().length > 0
            ? parsed.goldenFinger.trim()
            : localBaseline.goldenFinger,
        protagonistCard:
          typeof parsed.protagonistCard === 'string' && parsed.protagonistCard.trim().length > 0
            ? parsed.protagonistCard.trim()
            : localBaseline.protagonistCard,
        dialogueStyleGuide: toStringArray(
          parsed.dialogueStyleGuide,
          localBaseline.dialogueStyleGuide,
        ),
        goldenThreeChapters: parseLlmChapterBeats(
          parsed.goldenThreeChapters,
          localBaseline.goldenThreeChapters,
        ),
        openingSample:
          typeof parsed.openingSample === 'string' && parsed.openingSample.trim().length >= 80
            ? parsed.openingSample.trim()
            : localBaseline.openingSample,
      };
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : '大模型请求失败';
      return {
        ...localBaseline,
        warning: `大模型融书调用失败（${reason}），已自动回退至本地融书引擎。`,
      };
    }
  }
}
