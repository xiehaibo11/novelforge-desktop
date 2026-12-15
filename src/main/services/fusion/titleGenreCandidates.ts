import type { TitleIdea } from '../../../shared/types';
import type { DynamicTitleContext } from './titleContext';

export function genreSpecificTitles(
  ctx: DynamicTitleContext,
  styleLabel: string,
): Array<Omit<TitleIdea, 'id'>> {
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
  return candidates;
}
