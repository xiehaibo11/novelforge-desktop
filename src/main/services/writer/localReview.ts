import type {
  ChapterReviewIssue,
  ChapterReviewReport,
  ChapterReviewRequest,
} from '../../../shared/types';
import type { DeAiService } from '../deAiService';
import { targetChapterHint } from './reviewNormalize';
import { clamp, countChars } from './textUtils';
import { extractTitleLocationAndKeywords, isPlaceholderCharacterName } from './titleAnchors';

export const SUMMARY_LAZY_PATTERNS: ReadonlyArray<{ readonly label: string; readonly re: RegExp }> = [
  { label: '概括跳过打斗/冲突', re: /(?:激烈交手|大战了?数十回合|交手十余合|很快便分出胜负|三下五除二)/g },
  { label: '概括跳过调查/过程', re: /(?:经过一番(?:调查|了解|交谈|打听|思索)|一番寒暄过后|不多时便)/g },
  { label: '脸谱化群演概括', re: /(?:众人(?:纷纷|顿时)?(?:议论纷纷|震惊不已|惊呼出声|交头接耳))/g },
];

export const SENSORY_DETAIL_MARKERS = [
  '发烫', '冰凉', '焦糊', '铁锈', '血腥', '药渣', '尘土', '木屑', '裂纹', '嘎吱',
  '脆响', '闷响', '啪', '咔嚓', '叮当', '汗珠', '指节', '袖口', '衣角', '鞋底',
  '石板', '茶盏', '炉火', '青烟', '油灯', '烛火', '冷风', '雨点', '牙关', '呼吸',
  '掌心', '虎口', '喉咙', '剑锋', '刀背', '墨迹', '封泥', '瓷片', '泥点',
];

export function buildLocalChapterReview(
  req: ChapterReviewRequest,
  deAi: DeAiService,
): ChapterReviewReport {
  const content = req.chapter.content.trim();
  const reviewedAt = new Date().toISOString();
  const targetWords = req.targetWords ?? 4000;
  const wordCount = countChars(content);

  if (wordCount === 0) {
    return {
      overallScore: 0,
      titleAlignmentScore: 0,
      detailRichnessScore: 0,
      consistencyScore: 0,
      verdict: '本章暂无正文，请先生成或撰写正文后再执行主编审稿质检。',
      issues: [
        {
          category: 'detail',
          severity: 'high',
          excerpt: '（空正文）',
          problem: '本章尚未填写正文内容',
          fixSuggestion: '点击「AI 拆场锁定细节」确认 4 幕剧本后，点击「四幕写满 4000 字」生成正文。',
        },
      ],
      modeUsed: 'local',
      reviewedAt,
    };
  }

  const issues: ChapterReviewIssue[] = [];
  let titleScore = 92;
  let detailScore = 88;
  let consistencyScore = 92;

  // 1. 标题核心地点与关键词贴合检查（抓“废丹房标题写成演武场”类跑偏）
  const anchors = extractTitleLocationAndKeywords(req.chapter.title, req.chapter.outlineHook);
  if (anchors.primaryLocation && !content.includes(anchors.primaryLocation)) {
    titleScore -= 38;
    issues.push({
      category: 'drift',
      severity: 'high',
      excerpt: `标题要求场景：「${anchors.primaryLocation}」`,
      problem: `章节标题明确提到场景「${anchors.primaryLocation}」，但正文中未出现该地点，疑似开篇跑偏到通用套路场景。`,
      fixSuggestion: `把第 1 幕开篇场景改回「${anchors.primaryLocation}」，补写该处独有的器物、气味和光线细节。`,
    });
  }
  const missingKeywords = anchors.keywords
    .filter((kw) => kw !== anchors.primaryLocation && kw.length >= 2 && !content.includes(kw))
    .slice(0, 3);
  if (missingKeywords.length >= 2) {
    titleScore -= 22;
    issues.push({
      category: 'drift',
      severity: 'medium',
      excerpt: `标题关键词未落地：${missingKeywords.join('、')}`,
      problem: `标题承诺的核心卖点「${missingKeywords.join('、')}」在正文中缺失，读者点进来容易觉得货不对板。`,
      fixSuggestion: `在冲突与破局高潮段落里直接落地「${missingKeywords.join('、')}」的具体细节与反转。`,
    });
  }

  // 2. 角色占位符 & 设定一致性检查
  for (const ph of ['首卷核心对手', '【主角人设卡', '核心对手】']) {
    if (content.includes(ph)) {
      consistencyScore -= 30;
      issues.push({
        category: 'character',
        severity: 'high',
        excerpt: `出现占位标签：${ph}`,
        problem: `正文中混入了未替换的设定占位符「${ph}」。`,
        fixSuggestion: '立即替换为具体角色真名，并在右侧角色卡同步更新该人物姓名。',
      });
    }
  }

  const protag = req.characters.find((c) => c.role === 'protagonist');
  if (protag && !isPlaceholderCharacterName(protag.name) && !content.includes(protag.name)) {
    consistencyScore -= 24;
    issues.push({
      category: 'character',
      severity: 'high',
      excerpt: `主角卡姓名：${protag.name}`,
      problem: `角色卡设定主角名为「${protag.name}」，但本章正文未出现该姓名，可能发生了主角改名或串名。`,
      fixSuggestion: `核对正文中的主角姓名是否与角色卡「${protag.name}」一致，统一全书称呼。`,
    });
  }

  const placeholderCards = req.characters.filter((c) => isPlaceholderCharacterName(c.name));
  if (placeholderCards.length > 0) {
    consistencyScore -= 12;
    issues.push({
      category: 'canon',
      severity: 'medium',
      excerpt: `右侧角色卡含占位名：${placeholderCards.map((c) => c.name).join('、')}`,
      problem: '角色卡仍使用“主角/首卷核心对手”等占位名，写下一章时 AI 极易忘记或串改人物姓名。',
      fixSuggestion: '点击「同步记忆账本」自动从本章提取真实人名，或在右侧角色卡直接改为具体姓名。',
    });
  }

  // 3. 概括偷懒与五感细节密度检查
  const lazyHits: string[] = [];
  for (const item of SUMMARY_LAZY_PATTERNS) {
    const matches = content.match(item.re);
    if (matches && matches.length > 0) {
      lazyHits.push(`${item.label}（如“${matches[0]}”）`);
    }
  }
  if (lazyHits.length > 0) {
    detailScore -= Math.min(28, lazyHits.length * 10);
    issues.push({
      category: 'detail',
      severity: lazyHits.length >= 2 ? 'high' : 'medium',
      excerpt: lazyHits.slice(0, 2).join('；'),
      problem: '存在宏观概括式偷懒句，把本应好看的动作交锋或人群反应一笔带过了。',
      fixSuggestion: '把概括句拆成 3–5 句具体动作链、器物声响和带潜台词的人物对话（Show, Don’t Tell）。',
    });
  }

  let sensoryHits = 0;
  for (const marker of SENSORY_DETAIL_MARKERS) {
    if (content.includes(marker)) {
      sensoryHits += 1;
    }
  }
  const sensoryPerK = (sensoryHits / Math.max(1, wordCount)) * 1000;
  if (wordCount >= 800 && sensoryHits < 4 && sensoryPerK < 2.2) {
    detailScore -= 20;
    issues.push({
      category: 'detail',
      severity: 'medium',
      excerpt: `具象感官/器物细节偏少（全文仅命中 ${sensoryHits} 类具象感官词）`,
      problem: '场景描写偏抽象悬浮，缺少声音、温度、气味、器物质感等镜头锚点，画面代入感偏弱。',
      fixSuggestion: '在每一幕开场与冲突爆点补足 2–3 个具体物件特写与身体体感描写。',
    });
  }

  // 4. AI 味与对话比例检查
  const aiReport = deAi.detectAiFlavor(content);
  if (aiReport.overallScore >= 55) {
    detailScore -= 18;
    issues.push({
      category: 'detail',
      severity: aiReport.overallScore >= 70 ? 'high' : 'medium',
      excerpt: aiReport.topFlags[0] ?? `AI 味指数 ${aiReport.overallScore}`,
      problem: `AI 腔模板偏重（检测得分 ${aiReport.overallScore}/100），容易显得套路化、缺乏网文鲜活感。`,
      fixSuggestion: '点击下方「一键按意见精修」或送往「去 AI 味实验室」洗掉书面套话并拉高短句张力。',
    });
  }
  if (wordCount >= 1000 && aiReport.metrics.dialogueRatio < 18) {
    detailScore -= 12;
    issues.push({
      category: 'pacing',
      severity: 'low',
      excerpt: `对话占比仅 ${aiReport.metrics.dialogueRatio}%`,
      problem: '旁白叙述偏满、人物对话占比偏低，手机端网文阅读容易产生大段压迫感。',
      fixSuggestion: '将部分心理总结改成人物短促对白与微动作交锋，把对话占比拉到 25%–50%。',
    });
  }

  // 5. 字数失控检查（抓 7169 / 4000 字这种过度注水）
  if (targetWords >= 2000 && wordCount > Math.round(targetWords * 1.32)) {
    consistencyScore -= 10;
    issues.push({
      category: 'pacing',
      severity: 'medium',
      excerpt: `当前 ${wordCount.toLocaleString()} 字（目标 ${targetWords.toLocaleString()} 字，超出 ${Math.round(((wordCount - targetWords) / targetWords) * 100)}%）`,
      problem: '单章篇幅明显超出目标字数，容易出现重复铺垫、节奏拖沓或稀释核心爽点。',
      fixSuggestion: '删去重复解释和无效过渡段落，或将后半段高潮自然拆分为下一章。',
    });
  } else if (targetWords >= 2000 && wordCount < Math.round(targetWords * 0.65)) {
    issues.push({
      category: 'pacing',
      severity: 'low',
      excerpt: `当前 ${wordCount.toLocaleString()} 字（目标 ${targetWords.toLocaleString()} 字）`,
      problem: '本章字数尚未达标，部分冲突或爽点可能展开不够充分。',
      fixSuggestion: `可使用「一键补满至 ${targetChapterHint(targetWords)} 字」补充冲突细节与章末钩子。`,
    });
  }

  const finalTitle = clamp(titleScore, 15, 100);
  const finalDetail = clamp(detailScore, 15, 100);
  const finalConsist = clamp(consistencyScore, 15, 100);
  const overallScore = clamp(finalTitle * 0.36 + finalDetail * 0.34 + finalConsist * 0.3, 15, 100);

  const highCount = issues.filter((i) => i.severity === 'high').length;
  const verdict =
    highCount > 0
      ? `发现 ${highCount} 项高优先级硬伤（建议先按意见精修再进入下一章，避免设定与标题跑偏蔓延）。`
      : issues.length > 0
        ? `整体主线基本贴合，有 ${issues.length} 处细节与节奏可进一步打磨。`
        : '标题贴合、人物一致且五感细节扎实，可直接同步记忆账本并推进下一章！';

  return {
    overallScore,
    titleAlignmentScore: finalTitle,
    detailRichnessScore: finalDetail,
    consistencyScore: finalConsist,
    verdict,
    issues,
    modeUsed: 'local',
    reviewedAt,
  };
}
