import type { ChapterGenerateRequest, ChapterItem } from '../../../shared/types';
import { buildStyleDemandBlock, MEME_GUIDE_BLOCK, ORIGINAL_LINE_BLOCK } from '../writerMemes';
import { formatCharacterSummary, formatOpenForeshadows } from './characters';
import { buildContinuityRules, formatAvoidRepeatBlock } from './continuityRules';
import { formatFusionDnaBlock } from './fusionDna';
import { describeFocus, formatEarlierChapters, recentText } from './recall';
import { buildChapterSkillBlock } from './skillBlock';
import { formatStoryLedgerContext } from './storyLedger';

/** 四幕接力正文的系统提示词 */
export const CHAPTER_SYSTEM_PROMPT =
  '你是番茄小说月入十万级爆款签约大神作者，精通单章 4000 字长篇网文的强画面感、镜头级感官细节、高频对话推进与零 AI 味白话叙事。' +
  '核心铁律：1) 100% 遵守本章标题、分场剧本卡中的地点与已有角色卡姓名（绝不擅自篡改已有角色名），同时根据剧情自然引入有具体中文姓名与鲜明言行的新配角、见证人、同伙或幕后大佬，禁止整章局限于 2 个人唱独角戏，也禁止用“路人甲/某执事”敷衍；2) 若为全书第 1 章，必须在开篇前 300–450 字通过场景细节与简短心境闪回自然立住故事前提（主角身份来历、世界基本规则、冲突因果），绝不无头无尾硬切打架；3) 深度消化并自然融合已提供的拆书/融书基因，严禁套用无关套路或照搬参考原书名；4) 严禁宏观概括偷懒（禁止“激烈交手十余合/众人议论纷纷/经过一番调查”），必须用具体动作链、器物声光气味和带潜台词的短句对白 Show Don’t Tell；' +
  '5) 严禁输出任何标题、幕名（如“第一幕”）、解释或 Markdown 代码块；6) 严禁 AI 腔与翻译腔：禁止“不是……而是……”对称辩证句、密集破折号“——”插播、以及“缓缓睁开、眼神中闪过一丝、嘴角微微上扬、薄唇轻抿、骨节分明的手指、深邃的眼眸、微微蹙眉、带着一丝玩味、空气中弥漫着、空气仿佛凝固、仿佛过了一个世纪、命运的齿轮、这一刻他终于明白、值得一提的是、总而言之、从此踏上”等套话；禁止欧化翻译腔（如“某种难以言喻的”“以一种……的方式”“这让他不禁”“顺着脊背爬上”“像一记无声的耳光”）；禁止给普通名词乱加引号表讽刺或强调（如所谓的“规矩”、他口中的“诚意”）；单幕最多用 1 处比喻，禁止连续“如同/仿佛/宛如”与形容词堆砌；禁止段尾或幕尾写抒情升华、旁白总结或装深沉短句（如“他没有回头。”“棋局才刚开始。”“这一局他赢了。”“一切都不一样了。”），写完动作和对话直接切下一件事，全程用接地气的中文网文白话。直接输出纯小说正文段落。';

/** 紧贴在每幕输出指令前的尾部文风钉子：防止超长上下文稀释系统提示里的去 AI 味铁律 */
export const PROSE_NATURALNESS_TAIL_ANCHOR =
  '文风防 AI 味底线（落笔前最后核对）：全程用接地气的中文网文白话、具体动作和短句对白推进；绝不写翻译腔（如“某种难以言喻的”“以一种……的方式”“这让他不禁”）、绝不给普通词加讽刺引号、单幕最多 1 个比喻、绝不在段尾或幕尾写旁白总结和装深沉短句（如“棋局才刚开始”“他没有回头”“这一刻一切都变了”）；若上方提供了文风参考样板，紧贴它的断句节奏与口语密度。';

/** 组装章节写作共享上下文（人设、细纲、账本、文风样板等） */
export function buildChapterSharedContextLines(req: ChapterGenerateRequest, bookChapters?: readonly ChapterItem[]): string[] {
  const { chapterNo } = req.chapter;
  const focus = describeFocus(req.chapter, req.sceneBeats ?? req.chapter.sceneBeats, req.previousChapterSummary);
  const ledgerBlock = formatStoryLedgerContext(req.storyLedger);
  const fusionDnaBlock = formatFusionDnaBlock(req.fusionDna);
  const effectiveStyleSample = (req.styleSample ?? req.storyLedger?.styleSample ?? '').trim();
  const styleSampleBlock =
    effectiveStyleSample.length >= 20
      ? `【文风与细节颗粒度样板（Few-Shot · 最高优先级模仿其白话语感、断句节奏、动作描写密度与对话穿插感，严禁照抄其中人名与剧情）】\n${effectiveStyleSample.slice(0, 1800)}`
      : '';

  const sharedContextLines = [
    `书名：《${req.project.title.replace(/^《|》$/g, '').trim() || req.project.title}》`,
    `当前章节（标题死基准）：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
    `核心梗概与世界观：${req.project.premise}`,
    `核心金手指：${req.project.goldenFinger}`,
    `风格标签：${req.project.styles.join('、') || '快节奏、强代入、画面感强、去AI味'}`,
    fusionDnaBlock,
    `本章四拍细纲：\n- 开篇钩子：${req.chapter.outlineHook || '迅速切入冲突'}\n- 核心冲突：${req.chapter.outlineConflict || '强压对峙与博弈'}\n- 章节爽点：${req.chapter.outlinePayoff || '亮牌破局反杀'}\n- 预埋金句：${req.chapter.memeLine || '自然贴合人设的亮眼台词'}`,
    `出场角色圣经（严禁乱改名或违背人设）：\n${formatCharacterSummary(req.characters, `${focus}\n${recentText(bookChapters, chapterNo)}`)}`,
    `当前未回收伏笔：\n${formatOpenForeshadows(req.openForeshadows, focus)}`,
    ledgerBlock,
    formatEarlierChapters(bookChapters, chapterNo, focus),
    MEME_GUIDE_BLOCK,
    buildStyleDemandBlock(req.project.styles),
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
