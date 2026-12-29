import type { PlanSceneBeatsRequest, PlanSceneBeatsResponse } from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, isLlmConfigured } from '../llmClient';
import { formatCharacterSummary, formatOpenForeshadows } from './characters';
import { buildContinuityRules } from './continuityRules';
import type { WriterDeps } from './deps';
import { preferFastCliJsonConfig } from './deps';
import { buildLocalSceneBeats, normalizeSceneBeats } from './sceneBeats';
import { buildWriterSkillBlock } from './skillBlock';
import { formatStoryLedgerContext } from './storyLedger';
import { extractTitleLocationAndKeywords } from './titleAnchors';

/** 分场剧本规划：大模型拆 4 幕分场，未配置或失败时回退确定性本地分场 */
export async function planChapterSceneBeats(
  deps: WriterDeps,
  req: PlanSceneBeatsRequest,
): Promise<PlanSceneBeatsResponse> {
  const fallback = buildLocalSceneBeats(req);
  if (!req.useLlm) {
    return { sceneBeats: fallback, modeUsed: 'local' };
  }

  const llmConfig = await deps.getLlmConfig();
  if (!isLlmConfigured(llmConfig)) {
    return {
      sceneBeats: fallback,
      modeUsed: 'local',
      warning: '未检测到已配置的大模型，已使用本地分场引擎锁定本章 4 幕节拍剧本。',
    };
  }

  const anchors = extractTitleLocationAndKeywords(req.chapter.title, req.chapter.outlineHook);
  const ledgerBlock = formatStoryLedgerContext(req.storyLedger);

  try {
    const raw = await callLlmChat(
      preferFastCliJsonConfig(llmConfig),
      [
        {
          role: 'system',
          content:
            '你是番茄/起点顶级长篇网文主编，专职在开写正文前制定“螺丝钉级 4 幕分场剧本卡（Scene Beats）”，根治 AI 写小说跑偏、吃设定和概括流水账。严格只输出单个 JSON 对象，格式 {"check":"...","sceneBeats":[...]}，不要输出任何额外说明。',
        },
        {
          role: 'user',
          content: [
            `书名：《${req.project.title.replace(/^《|》$/g, '').trim() || req.project.title}》`,
            `本章标题（最高优先级死基准）：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
            anchors.primaryLocation
              ? `标题强制锚定场景：第 1 幕必须严格落在「${anchors.primaryLocation}」，核心卖点词「${anchors.keywords.join('、')}」必须在对应幕次落地，严禁跑偏到无关地点！`
              : '',
            `核心梗概：${req.project.premise}`,
            `核心金手指：${req.project.goldenFinger}`,
            `四拍细纲：\n- 开篇钩子：${req.chapter.outlineHook || '迅速切入冲突'}\n- 核心冲突：${req.chapter.outlineConflict || '对手施压与博弈'}\n- 章节爽点：${req.chapter.outlinePayoff || '亮底牌反杀'}\n- 预埋金句：${req.chapter.memeLine || '无'}`,
            `角色圣经：\n${formatCharacterSummary(req.characters)}`,
            `未回收伏笔：\n${formatOpenForeshadows(req.openForeshadows)}`,
            ledgerBlock,
            buildWriterSkillBlock(req.project, 'outline', req.chapter.chapterNo),
            req.previousChapterSummary?.trim()
              ? `上一章衔接上下文：\n${req.previousChapterSummary.trim()}`
              : '',
            req.nextChapterOutline?.trim() ? `下一章已定细纲（只用来对准第 4 幕的悬念）：\n${req.nextChapterOutline.trim()}` : '',
            buildContinuityRules(req.chapter.chapterNo),
            '先填 check（80 字内）：上一章停在哪、本章怎么接、标题的看点落在第几幕、哪处细纲要给已发生的事让路；再按核对结果写分场。',
            `请规划正好 4 幕（actNo 1~4）的高细节分场节拍卡，每幕字段：\n` +
              `- actNo: 1 | 2 | 3 | 4\n` +
              `- location: 精确地点（写清方位/建筑/场景）\n` +
              `- charactersPresent: 本幕真实出场人物姓名数组（优先用角色圣经里的真名；若需新配角请给出具体中文真名，禁用“反派/路人甲”）\n` +
              `- startState: 本幕起点局面\n` +
              `- endState: 本幕终点红线（必须严格防剧透，第1/2幕绝不能提前破局！）\n` +
              `- sensoryAnchors: 2~3个必写的具体五感或器物细节（声音/气味/触感/道具特写）\n` +
              `- goal: 本幕核心动作博弈与信息推进要求`,
          ]
            .filter((line) => line.length > 0)
            .join('\n\n'),
        },
      ],
      1800,
    );

    const parsed = extractJsonFromLlmResponse(raw);
    return {
      sceneBeats: normalizeSceneBeats(parsed, fallback),
      modeUsed: 'llm',
    };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '请求失败';
    return {
      sceneBeats: fallback,
      modeUsed: 'local',
      warning: `大模型拆解分场剧本失败（${reason}），已使用本地锁定剧本兜底。`,
    };
  }
}
