import type { PlanSceneBeatsRequest, PlanSceneBeatsResponse } from '../../../shared/types';
import { parseChapterSkillPicks } from '../../../shared/writerSkills';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import { buildStyleDemandBlock } from '../writerMemes';
import { priorContext } from './chapterEvidence';
import { formatOpenForeshadows } from './characters';
import { buildContinuityRules, formatAvoidRepeatBlock } from './continuityRules';
import type { WriterDeps } from './deps';
import { preferFastCliJsonConfig } from './deps';
import { describeFocus, formatEarlierChapters, recentText } from './recall';
import { normalizeSceneBeats } from './sceneBeats';
import { buildWriterSkillBlock, listChapterSkillCandidates } from './skillBlock';
import { isRecord } from './textUtils';
import { extractTitleLocationAndKeywords } from './titleAnchors';
import { verifyAndPatchSceneBeats } from './outlineFactCheck';
import { buildMasterCraftBlock } from './masterCraftPack';
import { buildGenreCraftBlock } from './genreCraftPack';
import { buildWritingWeightDirective } from './writingWeightPrompt';

/** 分场剧本规划：大模型拆 4 幕分场；没接上或没拆成就报错，由调用方决定是否直接按细纲写 */
export async function planChapterSceneBeats(
  deps: WriterDeps,
  req: PlanSceneBeatsRequest,
): Promise<PlanSceneBeatsResponse> {
  const llmConfig = await deps.getLlmConfig();
  requireLlm(llmConfig);

  const anchors = extractTitleLocationAndKeywords(req.chapter.title, req.chapter.outlineHook);
  const focus = describeFocus(req.chapter, undefined, req.previousChapterSummary);
  const { cast, ledgerBlock } = priorContext(
    req.chapter.chapterNo, req.characters, req.storyLedger, `${focus}\n${recentText(deps.bookChapters, req.chapter.chapterNo)}`,
  );
  const skillCandidates = listChapterSkillCandidates(req.project, req.chapter.chapterNo);

  try {
    const raw = await callLlmChat(
      // 提示词近 3 万字，默认思考深度常常超过超时上限，拆不出来
      { ...preferFastCliJsonConfig(llmConfig), cliEffort: 'low' },
      [
        {
          role: 'system',
          content:
            '你是番茄/起点顶级长篇网文主编，专职在开写正文前制定“螺丝钉级 4 幕分场剧本卡（Scene Beats）”，根治 AI 写小说跑偏、吃设定和概括流水账。严格只输出单个 JSON 对象，格式 ' +
            (skillCandidates.length ? '{"check":"...","sceneBeats":[...],"skills":[编号]}' : '{"check":"...","sceneBeats":[...]}') +
            '，不要输出任何额外说明。',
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
            req.project.styles.length > 0 ? `风格标签：${req.project.styles.join('、')}` : '',
            buildStyleDemandBlock(req.project.styles),
            buildGenreCraftBlock(req.project.styles, req.project.goldenFinger),
            buildMasterCraftBlock('outline', req.chapter.chapterNo, req.project.styles),
            buildWritingWeightDirective('beat', req.chapter.chapterNo, req.project.writingWeights),
            `四拍细纲：\n- 开篇钩子：${req.chapter.outlineHook || '迅速切入冲突'}\n- 核心冲突：${req.chapter.outlineConflict || '对手施压与博弈'}\n- 章节爽点：${req.chapter.outlinePayoff || '写清改变后续选择的结果'}\n- 预埋金句：${req.chapter.memeLine || '无'}`,
            `角色圣经：\n${cast}`,
            `未回收伏笔：\n${formatOpenForeshadows(req.openForeshadows.filter((f) => f.plantedChapter <= req.chapter.chapterNo), focus)}`,
            ledgerBlock,
            formatEarlierChapters(deps.bookChapters, req.chapter.chapterNo, focus),
            buildWriterSkillBlock(req.project, 'outline', req.chapter.chapterNo),
            req.previousChapterSummary?.trim()
              ? `上一章衔接上下文：\n${req.previousChapterSummary.trim()}`
              : '',
            req.nextChapterOutline?.trim() ? `下一章已定细纲（只用来对准第 4 幕的悬念）：\n${req.nextChapterOutline.trim()}` : '',
            formatAvoidRepeatBlock(req.avoidRepeatNote),
            buildContinuityRules(req.chapter.chapterNo),
            '先填 check（80 字内）：上一章停在哪、本章怎么接、标题的看点何时发生、谁到哪一幕才获得关键消息；再按核对结果写分场。',
            `请规划正好 4 幕（actNo 1~4）的高细节分场节拍卡，每幕字段：\n` +
              `- actNo: 1 | 2 | 3 | 4\n` +
              `- location: 精确地点（写清方位/建筑/场景）\n` +
              `- charactersPresent: 本幕真实出场人物数组（优先用角色圣经里的真名；确需出场且后文会复用的重要新配角一章最多新添 1 个真名，其余普通龙套直接写身份称呼如“掌柜/差役/书吏”，不为凑人数硬起新名字）\n` +
              `- startState: 承接上一幕的时地、在场者能做的动作和已知线索\n` +
              `- endState: 本幕发生的改变和仍未揭开的信息，交给下一幕承接\n` +
              `- sensoryAnchors: 1~2个后面剧情用得上的器物或痕迹（如一张契书、一道刀口），不要气味、光线这类纯氛围描写\n` +
              `- goal: 谁因何决定行动、遇到什么应对，下一幕从行动后果起笔`,
            skillCandidates.length
              ? `分场定好后，从下面的写作技能里挑 4～8 个写这一章正文最用得上的，把编号按重要程度填进 skills。看这一章实际要写什么（打斗、谈判、推理、过渡、收伏笔、感情……）来挑，别挑放在哪章都行的：\n${skillCandidates
                  .map((m, i) => `${i + 1} ${m.title}：${m.summary}`)
                  .join('\n')}`
              : '',
          ]
            .filter((line) => line.length > 0)
            .join('\n\n'),
        },
      ],
      1800,
      deps.signal,
    );

    const parsed = extractJsonFromLlmResponse(raw);
    const skillIds = parseChapterSkillPicks(isRecord(parsed) ? parsed.skills : undefined, skillCandidates);
    // AI 没给满 4 幕时不凑数；单幕缺了器物等次要栏目直接留空，不拿带氛围描写的本地模板补
    const given = isRecord(parsed) ? parsed.sceneBeats ?? parsed.beats : parsed;
    if (!Array.isArray(given) || given.length < 4) throw new Error('AI 没有给满 4 幕分场');
    const rawBeats = normalizeSceneBeats(parsed, []);
    if (rawBeats.length < 4) throw new Error('AI 没有给满 4 幕分场');
    const beatAuditHint = [
      req.chapter.title,
      req.chapter.outlineHook,
      req.chapter.outlineConflict,
      req.chapter.outlinePayoff,
    ]
      .filter((s) => s.trim().length > 0)
      .join('\n');
    const sceneBeats = await verifyAndPatchSceneBeats(llmConfig, rawBeats, req.chapter, deps, {
      chapterNo: req.chapter.chapterNo,
      characters: req.characters,
      openForeshadows: req.openForeshadows,
      storyLedger: req.storyLedger,
      focusHint: beatAuditHint,
    });
    return {
      sceneBeats,
      ...(skillIds ? { skillIds } : {}),
    };
  } catch (err: unknown) {
    if (deps.signal?.aborted) throw err;
    const reason = err instanceof Error ? err.message : '请求失败';
    throw new Error(`AI 拆分场没拆成（${reason}）`);
  }
}
