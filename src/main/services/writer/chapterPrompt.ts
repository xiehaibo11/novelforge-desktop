import type { ChapterGenerateRequest, ChapterItem } from '../../../shared/types';
import { buildStyleDemandBlock, MEME_GUIDE_BLOCK, ORIGINAL_LINE_BLOCK } from '../writerMemes';
import { priorContext } from './chapterEvidence';
import { formatOpenForeshadows } from './characters';
import { buildContinuityRules, formatAvoidRepeatBlock } from './continuityRules';
import { formatFusionDnaBlock } from './fusionDna';
import { buildGenreCraftBlock } from './genreCraftPack';
import { buildMasterCraftBlock } from './masterCraftPack';
import { buildWritingWeightDirective } from './writingWeightPrompt';
import { describeFocus, formatEarlierChapters, recentText } from './recall';
import { buildChapterSkillBlock } from './skillBlock';

/** 四幕接力正文的系统提示词 */
export const CHAPTER_SYSTEM_PROMPT = [
  '你是中文网文作者。用白话写具体的人怎样解决眼下的麻烦。谁想要什么、谁在拦、付出什么、局面怎么变，读者能从动作和对白看出来。',
  '遵守本章标题、分场地点和角色圣经，不改姓名、身份，不编冲突年龄。优先用已有角色，新角色每章最多新添一个真名。把配角的用意写在行动里，不凑见证人。',
  '仅第 1 章可参考开篇节奏：三句内让人物做事或说话。可直切危机，若先暖场约 200–350 字，最迟 450–550 字发生变故。收尾兑现一次主角主动争取的小收获，留下具体问题。',
  '只借用参考作品的抽象方法，不照抄书名、人物和情节。冲突与调查写清关键一招，不用“激战十余合”“经过一番调查”跳过过程。',
  '适合手机阅读，一段通常一两句，换人说话另起一段。对白要接住上句并改变局面或关系，勿为凑轮次轮流念已知消息。保留人物口气，不机械复读招牌动作和样例句。',
  '一个名词前面最多一个修饰词，普通名词不用引号强调。少用副词、对称说理句、破折号、翻译腔和套话。比喻只留贴切的一处。器物用到再写，别堆新名词，别用天气光线气味开场。',
  '只输出新增正文。禁止标题、幕名、写作说明、字数统计和 Markdown。章末不喊口号，不做旁白总结。',
].join('\n');

/** 紧贴在每幕输出指令前的尾部文风钉子：防止超长上下文稀释系统提示里的去 AI 味铁律 */
export const PROSE_NATURALNESS_TAIL_ANCHOR =
  '文风防 AI 味底线：按人物口气写，动作接得上，别用套话复盘。样板只学断句与对白节奏。';

/** 组装章节写作共享上下文（人设、细纲、账本、文风样板等） */
export function buildChapterSharedContextLines(req: ChapterGenerateRequest, bookChapters?: readonly ChapterItem[]): string[] {
  const { chapterNo } = req.chapter;
  const focus = describeFocus(req.chapter, req.sceneBeats ?? req.chapter.sceneBeats, req.previousChapterSummary);
  const { cast, ledgerBlock } = priorContext(chapterNo, req.characters, req.storyLedger, `${focus}\n${recentText(bookChapters, chapterNo)}`);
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
    `本章四拍细纲（供作者布局，未到当前幕不能揭底）：\n- 开篇：${req.chapter.outlineHook}\n- 冲突：${req.chapter.outlineConflict}\n- 转折与后果：${req.chapter.outlinePayoff}\n- 备选台词：${req.chapter.memeLine || '无'}`,
    `出场角色圣经：\n${cast}`,
    `当前未回收伏笔：\n${formatOpenForeshadows(req.openForeshadows.filter((f) => f.plantedChapter <= chapterNo), focus)}`,
    ledgerBlock,
    formatEarlierChapters(bookChapters, chapterNo, focus),
    MEME_GUIDE_BLOCK,
    buildStyleDemandBlock(req.project.styles),
    buildGenreCraftBlock(req.project.styles, req.project.goldenFinger),
    buildMasterCraftBlock('chapter', chapterNo, req.project.styles),
    buildWritingWeightDirective('chapter', chapterNo, req.project.writingWeights),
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
