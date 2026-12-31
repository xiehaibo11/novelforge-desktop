import type {
  ExtractLedgerRequest,
  ExtractLedgerResponse,
} from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import type { WriterDeps } from './deps';
import { preferFastCliJsonConfig } from './deps';
import { extractLocalChapterLedger } from './ledgerExtract';
import { mergeLlmExtractedLedger } from './ledgerMerge';
import { formatStoryLedgerContext } from './storyLedger';
import { buildWriterSkillBlock } from './skillBlock';
import { countChars, isRecord } from './textUtils';

/** 章节记忆账本提取：本地提取器兜底，大模型结果经合并后同步 */
export async function extractChapterLedger(
  deps: WriterDeps,
  req: ExtractLedgerRequest,
): Promise<ExtractLedgerResponse> {
  // 本地这份只在空章时原样返回，以及给 AI 漏填的账本字段垫底；摘要、人物、伏笔由 AI 记，记不成就报错
  const fallback = extractLocalChapterLedger(req);
  if (countChars(req.chapter.content) === 0) {
    return fallback;
  }

  const llmConfig = await deps.getLlmConfig();
  requireLlm(llmConfig);

  const trimmed = req.chapter.content.trim();
  const bodyExcerpt =
    trimmed.length > 6000
      ? `${trimmed.slice(0, 3200)}\n…\n${trimmed.slice(-2600)}`
      : trimmed;

  try {
    const raw = await callLlmChat(
      { ...preferFastCliJsonConfig(llmConfig), cliEffort: 'low' },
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
      deps.signal,
    );

    const parsed = extractJsonFromLlmResponse(raw);
    if (!isRecord(parsed) || typeof parsed.chapterSummary !== 'string' || !parsed.chapterSummary.trim()) {
      throw new Error('AI 返回的账本缺章节摘要');
    }
    return mergeLlmExtractedLedger(parsed, req, fallback);
  } catch (err: unknown) {
    // 点了停止就不记账：存下本地粗略摘要的话，下次就不会再让大模型补记了
    if (deps.signal?.aborted) throw err;
    const reason = err instanceof Error ? err.message : '请求失败';
    throw new Error(`AI 记账没记成（${reason}），账本没有改动`);
  }
}
