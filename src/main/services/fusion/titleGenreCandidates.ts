import type { TitleIdea } from '../../../shared/types';
import type { DynamicTitleContext } from './titleContext';

function pickMotif(ctx: DynamicTitleContext, index: number, fallback: string): string {
  if (ctx.motifChoices.length === 0) {
    return fallback;
  }
  return ctx.motifChoices[index % ctx.motifChoices.length] ?? fallback;
}

export function genreSpecificTitles(
  ctx: DynamicTitleContext,
  styleLabel: string,
): Array<Omit<TitleIdea, 'id'>> {
  const candidates: Array<Omit<TitleIdea, 'id'>> = [];
  const m0 = pickMotif(ctx, 0, ctx.primaryMotif);
  const m1 = pickMotif(ctx, 1, ctx.secondaryMotif);
  const m2 = pickMotif(ctx, 2, ctx.hookConcept);
  const m3 = pickMotif(ctx, 3, ctx.cheatLabel);
  const m4 = pickMotif(ctx, 4, ctx.primaryMotif);

  // 仅当输入明确包含程序员内容时才生成极客代码风候选，绝不强行绑架其他题材
  if (ctx.isCoder) {
    candidates.push(
      {
        title: `《穿进草稿异界后，我靠${m0}重构底层法则》`,
        angle: '硬核跨界 · 强行动钩子',
        hookScore: 96,
        reason: `围绕「${m0}」与技术降维反差，精准契合 ${styleLabel} 读者爽点。`,
      },
      {
        title: `《天道报错404？别慌，我带着${m1}全套文档》`,
        angle: '极客爽文 · 悬念反差',
        hookScore: 94,
        reason: '零认知门槛，一句话交代危机与主角外挂底牌。',
      },
      {
        title: `《全界都在渡劫，只有我蹲在后台给${m2}打补丁》`,
        angle: '群体对比 · 轻松玩梗',
        hookScore: 92,
        reason: '“所有人都在X，只有我在Y”番茄高转化对比句式。',
      },
      {
        title: `《让你修仙，没让你把${ctx.stageLabel}改成热更新版！》`,
        angle: '反差搞事 · 高点击句式',
        hookScore: 90,
        reason: '自带轻喜剧对话节奏，开篇反套路预期拉满。',
      },
    );
  }

  // 双题材跨界专属融合（如 都市商战 + 游戏/穿越）
  if (ctx.isUrbanBiz && ctx.isGameData) {
    candidates.push(
      {
        title: `《双界掘金：从${m0}起家买下半座城》`,
        angle: '双书基因直融 · 暴富直给',
        hookScore: 97,
        reason: `无缝融合「${ctx.domainLabel}」与「${ctx.secondDomainLabel}」，既有刷宝爽感又有现实登顶成就感。`,
      },
      {
        title: `《别人进副本拼命，我靠${m1}悄悄登顶财阀榜》`,
        angle: '群体对比 · 强反差钩子',
        hookScore: 95,
        reason: '双界资产变现反差拉满，0.5 秒看懂“暴富+开挂”爽点。',
      },
      {
        title: `《异界掉落照进现实，我的${m2}每天翻十倍》`,
        angle: '强数值反馈 · 节奏直给',
        hookScore: 93,
        reason: '量化成长+现实映射双引擎，契合快节奏追读习惯。',
      },
      {
        title: `《还没走出校门，我的${m3}资产已经藏不住了》`,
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
        title: `《永夜禁区：我专挑${m0}的逻辑死角反杀》`,
        angle: '暗黑悬疑 · 智斗破局',
        hookScore: 96,
        reason: `紧扣「${m0}」压迫感与反向破局爽感，彻底避开原书名复用，适配 ${styleLabel} 调性。`,
      },
      {
        title: `《深夜守则第七条：绝不能惹手握${m1}的疯子》`,
        angle: '规则悬念 · 氛围感拉满',
        hookScore: 94,
        reason: '用一条反常守则直接立住诡谲氛围与主角高智商压迫感。',
      },
      {
        title: `《百诡夜行时，我靠${m2}把禁区改成了自家后院》`,
        angle: '反套路惊悚 · 爽感反转',
        hookScore: 92,
        reason: '打破纯逃生憋屈感，惊悚压迫与反杀掌控感并行。',
      },
      {
        title: `《让你求生，没让你把${ctx.stageLabel}收成收租房！》`,
        angle: '反差搞事 · 番茄爆款句式',
        hookScore: 91,
        reason: '直白强反差句式，手机端完整展示不截断。',
      },
    );
  }

  // 都市商战/暴富/职场 专属候选
  if (ctx.isUrbanBiz) {
    candidates.push(
      {
        title: `《从零撬动时代：我在${ctx.stageLabel}布下万亿棋局》`,
        angle: '都市正剧 · 大气格局',
        hookScore: 95,
        reason: '不限于搞笑玩梗，兼具商业爽感与厚重时代感。',
      },
      {
        title: `《谁说${ctx.protagonistLabel}不能掀桌？我的${m0}刚起步》`,
        angle: '热血逆袭 · 强情绪钩子',
        hookScore: 93,
        reason: '直面阶层偏见，强反问开局拉高点击欲。',
      },
      {
        title: `《醒来回到关键一年，我用${m1}改写全球产业版图》`,
        angle: '先知商战 · 暴富直给',
        hookScore: 91,
        reason: '目标清晰明确，商业博弈与现实打脸节奏利落。',
      },
    );
  }

  // 游戏/副本/数据化 专属候选
  if (ctx.isGameData) {
    candidates.push(
      {
        title: `《全服还在新手村挣扎，我靠${m0}单刷终局神殿》`,
        angle: '进度碾压 · 强对比爽点',
        hookScore: 95,
        reason: `突出「${m0}」唯一路线与版本领先优势，适合全服刷屏爽感。`,
      },
      {
        title: `《隐藏版本降临：唯有我能看见${m1}真词条》`,
        angle: '悬念探索 · 高概念设定',
        hookScore: 93,
        reason: '信息差优势一目了然，既可走热血冒险也可走智斗幕后。',
      },
      {
        title: `《让你选生活副职，你把${m2}肝成终极神格？》`,
        angle: '反差升级 · 番茄高点击',
        hookScore: 91,
        reason: '低开高走反差句式，读者 0.5 秒秒懂核心金手指。',
      },
    );
  }

  // 玄幻/仙侠/民俗/神通 专属候选
  if (ctx.isXuanhuanFolk) {
    candidates.push(
      {
        title: `《${ctx.protagonistLabel}开局，我以${m0}重塑九州神坛》`,
        angle: '东方奇幻 · 大气史诗',
        hookScore: 96,
        reason: '具体身份开局叠加宏大格局，适合传统玄幻、民俗神道或热血仙侠。',
      },
      {
        title: `《众神皆弃苍生日，我凭${m1}一剑镇山河》`,
        angle: '宿命热血 · 破局立道',
        hookScore: 94,
        reason: '宏大冲突起手，天然适配长篇大格局升级流。',
      },
      {
        title: `《别人苦修百年，我靠${m2}随手点破绝世秘传》`,
        angle: '群体对比 · 强爽感反差',
        hookScore: 93,
        reason: '对比式直白爽点，完美契合番茄男频快节奏读者习惯。',
      },
      {
        title: `《青冥问道：从${m3}开始打穿万古神朝》`,
        angle: '意境短句 · 精品男频风',
        hookScore: 91,
        reason: '凝练耐看，全原创意象不沾染原书专有词。',
      },
    );
  }

  // 历史/种田/基建/年代 专属候选
  if (ctx.isHistoryFarm) {
    candidates.push(
      {
        title: `《风起寒门：从${m0}开始缔造盛世》`,
        angle: '历史正剧 · 基建种田',
        hookScore: 95,
        reason: '踏实扎实、有烟火气又有大格局，契合历史与种田读者审美。',
      },
      {
        title: `《乱世烟火：我凭${m1}把荒村建成天下第一城》`,
        angle: '建设爽感 · 逆转乾坤',
        hookScore: 92,
        reason: '从荒村到第一城的成长弧光一目了然，极易留存追读。',
      },
      {
        title: `《让你守边关，你把${m2}铺成了九州商道？》`,
        angle: '反差基建 · 高点击句式',
        hookScore: 90,
        reason: '强反差基建爽点，避免与传统历史书名撞车。',
      },
    );
  }

  // 言情/古言/情感拉扯 专属候选
  if (ctx.isRomance) {
    candidates.push(
      {
        title: `《撕掉虐文剧本后，我靠${m0}独美封神》`,
        angle: '清醒大女主 · 反套路爽感',
        hookScore: 95,
        reason: '事业线与反差拉扯并行，精准击中当代高粘性读者偏好。',
      },
      {
        title: `《退婚当天，我凭${m1}把全城权贵拿捏了》`,
        angle: '强强拉扯 · 打脸爽文',
        hookScore: 93,
        reason: '开局高能冲突直给，适合甜虐、宅斗或现代情感爽文。',
      },
      {
        title: `《满门都听见我心声后，反手递来${m2}》`,
        angle: '高能反差 · 强互动感',
        hookScore: 91,
        reason: '信息差拉满，对话搞笑与爽感兼具。',
      },
    );
  }

  // 科幻/末世/星际 专属候选
  if (ctx.isScifiApoc) {
    candidates.push(
      {
        title: `《灾变倒计时：我靠${m0}提前建好末日方舟》`,
        angle: '先知囤货 · 高效破局',
        hookScore: 95,
        reason: '三秒抛出倒计时悬念与外挂准备，末世频道转化率极高。',
      },
      {
        title: `《废土纪元：我在绝境里重燃${m4}火种》`,
        angle: '硬核科幻 · 废土史诗',
        hookScore: 93,
        reason: '画面宏大冷峻，既有生存紧迫感又有文明重建爽点。',
      },
    );
  }

  return candidates;
}
