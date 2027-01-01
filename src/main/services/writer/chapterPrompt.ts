import type { ChapterGenerateRequest, ChapterItem } from '../../../shared/types';
import { buildStyleDemandBlock, MEME_GUIDE_BLOCK, ORIGINAL_LINE_BLOCK } from '../writerMemes';
import { CLICHE_AI_NAMING_PROMPT_RULE } from './characterFilter';
import { formatCharacterSummary, formatOpenForeshadows } from './characters';
import { buildContinuityRules, formatAvoidRepeatBlock } from './continuityRules';
import { formatFusionDnaBlock } from './fusionDna';
import { buildGenreCraftBlock } from './genreCraftPack';
import { describeFocus, formatEarlierChapters, recentText } from './recall';
import { buildChapterSkillBlock } from './skillBlock';
import { formatStoryLedgerContext } from './storyLedger';

/** 四幕接力正文的系统提示词 */
export const CHAPTER_SYSTEM_PROMPT =
  '你是番茄小说的签约作者，写给在手机上划着看的读者。读者要的是事：谁想要什么、谁拦着、这一段写完局面变了什么。用对话和动作把事往前推，全程白话，不靠描写凑字数。' +
  '核心铁律：1) 100% 遵守本章标题、分场剧本卡中的地点与已有角色卡姓名（绝不擅自篡改已有角色名），别让整章只有 2 个人对话，让在场的第三个人有立场、有动作；优先用角色卡和前文已经出场的人，确实要新人物时一章最多新添 1 个有名字的，其余用身份称呼（掌柜、差役、书吏），不为凑群像硬起名字，' +
  CLICHE_AI_NAMING_PROMPT_RULE +
  '2) 若为全书第 1 章，开头三句之内主角就得碰上麻烦；主角是谁、欠了什么、这个世界的规矩，只在人物说话做事时一句一句带出来，不单独写成一段介绍，三百字内让读者看懂他要保住什么、谁在拦他；3) 深度消化并自然融合已提供的拆书/融书基因，严禁套用无关套路或照搬参考原书名；4) 严禁宏观概括偷懒（禁止“激烈交手十余合/众人议论纷纷/经过一番调查”），必须写出具体是谁做了什么、说了什么，用动作和带潜台词的短句对白交代；' +
  '5) 严禁输出任何标题、幕名（如“第一幕”）、解释或 Markdown 代码块；6) 手机竖屏网感与去 AI 味铁律：常规段落控制在 1–2 句（段均约 30–50 字），把动作、对话和心理反应拆开分段，严禁连续 ≥100 字大段砖块；对质与拆账用短问答快推，严禁整段演讲式独白一次倒空；角色卡里的招牌习惯动作与口癖只作底色，隔 3–5 章只在真正生死拍板关头用 1 次，严禁章章复读同一动作（如“指节敲案沿/没抬头/顿了半拍/深吸一口气”）；禁止“不是……而是……”对称辩证句、密集破折号“——”插播、以及“缓缓睁开、眼神中闪过一丝、嘴角微微上扬、薄唇轻抿、骨节分明的手指、深邃的眼眸、深不见底、微微蹙眉、带着一丝玩味、空气中弥漫着、空气仿佛凝固、仿佛过了一个世纪、命运的齿轮、这一刻他终于明白、值得一提的是、总而言之、从此踏上”等套话；禁止欧化翻译腔（如“某种难以言喻的”“以一种……的方式”“这让他不禁”“顺着脊背爬上”“像一记无声的耳光”）；禁止给普通名词乱加引号表讽刺或强调（如所谓的“规矩”、他口中的“诚意”）；单幕最多用 1 处比喻，禁止连续“如同/仿佛/宛如”；一个名词前面最多一个修饰词，多数名词不加修饰（不写“沉重厚实的榆木赌桌”，写“赌桌”），只有这件东西接下来要派上用场才写它的样子；“猛地、死死、狠狠、骤然、缓缓、微微”能不用就不用；不写单独成段的拟声词，不用天气、光线、气味开场；新名词（地名、境界、门派、功法、药名）每三百字最多新出现三个，头一次出现要让读者从上下文看懂；句子可以短、可以不完整、可以带口头语，不必句句主谓宾齐全；禁止段尾或幕尾写抒情升华、旁白总结或装深沉短句（如“他没有回头。”“棋局才刚开始。”“这一局他赢了。”“一切都不一样了。”），写完动作和对话直接切下一件事，全程用接地气的中文网文白话。直接输出纯小说正文段落。';

/** 紧贴在每幕输出指令前的尾部文风钉子：防止超长上下文稀释系统提示里的去 AI 味铁律 */
export const PROSE_NATURALNESS_TAIL_ANCHOR =
  '文风防 AI 味底线（落笔前最后核对）：手机竖屏短段（常规段 1–2 句、少 ≥100 字大段），全程用接地气中文网文白话、具体动作和短句对白推进；严禁每章复读同一招牌动作（如指节敲案/深吸气/顿半拍）、绝不写翻译腔和“深不见底的眼睛/轰然闭合”类氛围套话、绝不给普通词加讽刺引号、单幕最多 1 个比喻、一个名词最多一个修饰词（多数不加）、不拿天气光线气味凑字数、绝不在段尾或幕尾写旁白总结和装深沉短句；若上方提供了文风参考样板，紧贴它的断句节奏与口语密度。';

/** 组装章节写作共享上下文（人设、细纲、账本、文风样板等） */
export function buildChapterSharedContextLines(req: ChapterGenerateRequest, bookChapters?: readonly ChapterItem[]): string[] {
  const { chapterNo } = req.chapter;
  const focus = describeFocus(req.chapter, req.sceneBeats ?? req.chapter.sceneBeats, req.previousChapterSummary);
  const ledgerBlock = formatStoryLedgerContext(req.storyLedger);
  const fusionDnaBlock = formatFusionDnaBlock(req.fusionDna);
  const effectiveStyleSample = (req.styleSample ?? req.storyLedger?.styleSample ?? '').trim();
  const styleSampleBlock =
    effectiveStyleSample.length >= 20
      ? `【文风样板（模仿它的白话语感、断句节奏和对话穿插；样板里若有叠修饰词、套话或氛围描写，以上面的文风铁律为准，不要学；严禁照抄其中人名与剧情）】\n${effectiveStyleSample.slice(0, 1800)}`
      : '';

  const sharedContextLines = [
    `书名：《${req.project.title.replace(/^《|》$/g, '').trim() || req.project.title}》`,
    `当前章节（标题死基准）：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
    `核心梗概与世界观：${req.project.premise}`,
    `核心金手指：${req.project.goldenFinger}`,
    `风格标签：${req.project.styles.join('、') || '快节奏、强代入、对话推进、去AI味'}`,
    fusionDnaBlock,
    `本章四拍细纲：\n- 开篇钩子：${req.chapter.outlineHook || '迅速切入冲突'}\n- 核心冲突：${req.chapter.outlineConflict || '强压对峙与博弈'}\n- 章节爽点：${req.chapter.outlinePayoff || '亮牌破局反杀'}\n- 预埋金句：${req.chapter.memeLine || '自然贴合人设的亮眼台词'}`,
    `出场角色圣经（严禁乱改名或违背人设）：\n${formatCharacterSummary(req.characters, `${focus}\n${recentText(bookChapters, chapterNo)}`)}`,
    `当前未回收伏笔：\n${formatOpenForeshadows(req.openForeshadows, focus)}`,
    ledgerBlock,
    formatEarlierChapters(bookChapters, chapterNo, focus),
    MEME_GUIDE_BLOCK,
    buildStyleDemandBlock(req.project.styles),
    buildGenreCraftBlock(req.project.styles, req.project.goldenFinger),
    ORIGINAL_LINE_BLOCK,
    buildChapterSkillBlock(req.project, req.chapter),
    req.previousChapterSummary?.trim()
      ? `上一章结尾衔接上下文（请保证剧情时间线与人物状态自然延续）：\n${req.previousChapterSummary.trim()}`
      : '',
    req.nextChapterOutline?.trim() ? `下一章已定细纲（只用来对准章末悬念）：\n${req.nextChapterOutline.trim()}` : '',
    formatAvoidRepeatBlock(req.avoidRepeatNote),
    styleSampleBlock,
    buildContinuityRules(chapterNo),
  ].filter((line) => line.length > 0);
  return sharedContextLines;
}
