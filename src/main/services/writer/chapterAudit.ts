import type {
  ChapterAiSummary,
  ChapterItem,
  ExtractLedgerRequest,
  ExtractLedgerResponse,
} from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, isLlmConfigured } from '../llmClient';
import type { WriterDeps } from './deps';
import { preferFastCliJsonConfig } from './deps';
import { extractLocalChapterLedger } from './ledgerExtract';
import { mergeLlmExtractedLedger } from './ledgerMerge';
import { formatStoryLedgerContext } from './storyLedger';
import { buildWriterSkillBlock } from './skillBlock';
import { countChars } from './textUtils';

/** 全书 AI 味体检：逐章调用去 AI 味检测器 */
export function scanBookAiHealth(
  deps: WriterDeps,
  chapters: readonly ChapterItem[],
  customCliches?: readonly string[],
): ChapterAiSummary[] {
  return chapters.map((ch) => {
    const compactLen = countChars(ch.content);
    if (compactLen === 0) {
      return {
        chapterId: ch.id,
        chapterNo: ch.chapterNo,
        title: ch.title,
        charCount: 0,
        overallScore: 0,
        riskLevel: 'low',
        topFlag: '本章暂无正文，可先按细纲四幕扩写 4000 字',
      };
    }
    const report = deps.deAi.detectAiFlavor(ch.content, customCliches);
    return {
      chapterId: ch.id,
      chapterNo: ch.chapterNo,
      title: ch.title,
      charCount: report.charCount,
      overallScore: report.overallScore,
      riskLevel: report.riskLevel,
      topFlag: report.topFlags[0] ?? '句式节奏自然，AI 味处于健康区间',
    };
  });
}

/** 章节记忆账本提取：本地提取器兜底，大模型结果经合并后同步 */
export async function extractChapterLedger(
  deps: WriterDeps,
  req: ExtractLedgerRequest,
): Promise<ExtractLedgerResponse> {
  const fallback = extractLocalChapterLedger(req);
  if (!req.useLlm || countChars(req.chapter.content) === 0) {
    return fallback;
  }

  const llmConfig = await deps.getLlmConfig();
  if (!isLlmConfigured(llmConfig)) {
    return {
      ...fallback,
      warning: '未配置大模型，已使用本地记忆提取器更新状态账本并识别新出场人物。',
    };
  }

  const trimmed = req.chapter.content.trim();
  const bodyExcerpt =
    trimmed.length > 6000
      ? `${trimmed.slice(0, 3200)}\n…\n${trimmed.slice(-2600)}`
      : trimmed;

  try {
    const raw = await callLlmChat(
      preferFastCliJsonConfig(llmConfig),
      [
        {
          role: 'system',
          content:
            '你是长篇小说连载数据管理员，负责在每章写完后精准抽取全书状态账本、新出场具名人物、角色最新处境、获得/消耗的道具以及伏笔变化，彻底防止后续章节吃设定或忘人名。严格只输出单个 JSON 对象。',
        },
        {
          role: 'user',
          content: [
            `书名：《${req.project.title.replace(/^《|》$/g, '').trim()}》`,
            buildWriterSkillBlock(req.project, 'ledger', req.chapter.chapterNo),
            '只记录正文有证据的事实，不能为满足创作建议而推演未来剧情。',
            `刚刚完成的章节：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
            `已有角色卡姓名：${req.characters.map((c) => `${c.name}(${c.role})`).join('、') || '暂无'}`,
            `当前待回收伏笔：\n${
              req.openForeshadows
                .filter((f) => f.status === 'open')
                .map((f) => `- id=${f.id} | ${f.title}：${f.detail}`)
                .join('\n') || '无'
            }`,
            `现有记忆账本：\n${formatStoryLedgerContext(req.currentLedger) || '空账本'}`,
            `本章正文：\n${bodyExcerpt}`,
            `请输出严格 JSON：\n` +
              `{\n` +
              `  "chapterSummary": "60-120字精准剧情摘要（写明地点、核心事件、结果）",\n` +
              `  "currentTimeLocation": "本章结束时的最新时间与地点",\n` +
              `  "protagonistState": "主角本章结束时的境界/伤势/身份/处境",\n` +
              `  "inventory": ["主角当前持有或本章新获得的关键道具/灵石/功法（最多12项）"],\n` +
              `  "keyChanges": ["本章最关键的2-4项事实变动"],\n` +
              `  "newCharacters": [{"name":"本章新出场的具名真名（不在已有角色卡中）","role":"antagonist|ally|mentor|other","archetype":"身份与性格","traits":["特征1","特征2"],"catchphrase":"代表台词","currentState":"本章结尾状态"}],\n` +
              `  "characterStateUpdates": [{"name":"已有角色姓名","currentState":"本章结束后最新状态"}],\n` +
              `  "resolvedForeshadowIds": ["若已有待回收伏笔在本章已明确回收则填其id"],\n` +
              `  "newForeshadows": [{"title":"本章新埋下的重要伏笔标题","detail":"具体线索与后续悬念"}]\n` +
              `}`,
          ].join('\n\n'),
        },
      ],
      1500,
    );

    const parsed = extractJsonFromLlmResponse(raw);
    return mergeLlmExtractedLedger(parsed, req, fallback);
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '请求失败';
    return {
      ...fallback,
      warning: `大模型记忆账本提取失败（${reason}），已使用本地提取器同步更新。`,
    };
  }
}
