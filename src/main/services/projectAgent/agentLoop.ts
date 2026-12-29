// AI 立项多跳工具执行循环入口：协调流式大模型输出、隐藏标签过滤、工具批次调用与离线向导降级。
import type {
  AppSettings,
  NovelProject,
  ProjectChatCard,
  ProjectChatMessage,
  ProjectChatSendRequest,
  ProjectChatSession,
  ProjectChatStreamEvent,
  ProjectChatToolTrace,
  WriterSkillModule,
} from '../../../shared/types';
import { matchSkillsForIdeationChat } from '../../../shared/writerSkills';
import type { FanqieService } from '../fanqieService';
import type { FusionService } from '../fusionService';
import { isLlmConfigured, streamLlmChat, type ChatMessage } from '../llmClient';
import type { StorageService } from '../storageService';
import type { TitleCheckService } from '../titleCheckService';
import { preferFastCliJsonConfig } from '../writer/deps';
import { buildProjectAgentSystemPrompt } from './systemPrompt';
import { createVisibleStreamFilter, parseAgentTurnOutput } from './toolProtocol';
import {
  DEFAULT_FOLLOWUP_SUGGESTIONS,
  executeAgentToolBatch,
  runFallbackAgentTurn,
  toSkillBadges,
} from './turnHelpers';

export interface RunAgentTurnDeps {
  readonly req: ProjectChatSendRequest;
  readonly session: ProjectChatSession;
  readonly storage: StorageService;
  readonly fanqie: FanqieService;
  readonly fusion: FusionService;
  readonly titleCheck: TitleCheckService;
  readonly signal: AbortSignal;
  readonly emit: (event: ProjectChatStreamEvent) => void;
}

export interface RunAgentTurnResult {
  readonly assistantMessage: ProjectChatMessage;
  readonly updatedProject?: NovelProject;
  readonly updatedSettings?: AppSettings;
}

const MAX_TOOL_HOPS = 2;

export async function runProjectAgentTurn(deps: RunAgentTurnDeps): Promise<RunAgentTurnResult> {
  const { req, session, storage, fanqie, fusion, titleCheck, signal, emit } = deps;
  const [settings, { project }, allDeconstructed] = await Promise.all([
    storage.getSettings(),
    storage.getActiveProjectAndChapters(req.projectId),
    storage.getDeconstructedBooks(),
  ]);
  const referenceBookIds = req.referenceBookIds ?? session.referenceBookIds;
  const refSet = new Set(referenceBookIds);
  const referenceBooks = allDeconstructed.filter((b) => refSet.has(b.id) || refSet.has(b.bookId));
  const referenceSnippet = req.referenceSnippet ?? session.referenceSnippet;
  const derivativeSubMode = req.derivativeSubMode ?? session.derivativeSubMode;

  let loadedSkills: readonly WriterSkillModule[] = matchSkillsForIdeationChat({
    userText: req.userMessage,
    styles: project.styles,
    creationMode: req.creationMode,
    pinnedSkillIds: req.pinnedSkillIds ?? session.pinnedSkillIds,
    skillSettings: settings.skills,
  });
  emit({ requestId: req.requestId, type: 'skill_loaded', skills: toSkillBadges(loadedSkills) });

  const invokeFallback = async (reason?: string): Promise<RunAgentTurnResult> => ({
    assistantMessage: await runFallbackAgentTurn({
      req,
      history: session.messages,
      project,
      derivativeSubMode,
      referenceBooks,
      referenceSnippet,
      loadedSkills,
      titleCheck,
      emit,
      reason,
    }),
  });

  if (!isLlmConfigured(settings.llm)) {
    return invokeFallback();
  }

  const workingConversation: ChatMessage[] = [
    ...session.messages.slice(-10).map((m) => ({ role: m.role, content: m.content.slice(0, 1600) })),
    { role: 'user', content: req.userMessage },
  ];
  const cards: ProjectChatCard[] = [];
  const toolTraces: ProjectChatToolTrace[] = [];
  let mutatedProject: NovelProject | undefined;
  let mutatedSettings: AppSettings | undefined;
  let accumulatedVisible = '';
  let finalSuggestions: readonly string[] = [];

  try {
    for (let hop = 0; hop <= MAX_TOOL_HOPS; hop += 1) {
      const allowToolCalls = hop < MAX_TOOL_HOPS;
      emit({
        requestId: req.requestId,
        type: 'status',
        label: hop === 0 ? 'AI 立项导师正在思考方案…' : '正在结合工具返回结果完善方案…',
      });
      const systemPrompt = buildProjectAgentSystemPrompt({
        project: mutatedProject ?? project,
        creationMode: req.creationMode,
        derivativeSubMode,
        referenceBooks,
        referenceSnippet,
        loadedSkills,
        skillSettings: (mutatedSettings ?? settings).skills,
        allowToolCalls,
      });

      const filter = createVisibleStreamFilter((chunk) => {
        accumulatedVisible += chunk;
        emit({ requestId: req.requestId, type: 'delta', text: chunk });
      });
      const rawTurn = await streamLlmChat(
        // 对话要快：会员 CLI 的 -high 档实测首字要等 60 秒，低档 17 秒；写正文仍用作者选的档位
        preferFastCliJsonConfig(settings.llm),
        [{ role: 'system', content: systemPrompt }, ...workingConversation],
        { maxTokens: 2200, signal, onDelta: (c) => filter.push(c) },
      );
      filter.flush();

      const parsed = parseAgentTurnOutput(rawTurn);
      if (parsed.suggestions.length > 0) finalSuggestions = parsed.suggestions;
      if (!allowToolCalls || parsed.toolCalls.length === 0) break;

      if (accumulatedVisible.trim().length > 0 && !accumulatedVisible.endsWith('\n\n')) {
        accumulatedVisible += '\n\n';
        emit({ requestId: req.requestId, type: 'delta', text: '\n\n' });
      }

      const batch = await executeAgentToolBatch({
        requestId: req.requestId,
        invocations: parsed.toolCalls,
        project: mutatedProject ?? project,
        creationMode: req.creationMode,
        derivativeSubMode,
        referenceBookIds,
        storage,
        fanqie,
        fusion,
        titleCheck,
        loadedSkills,
        emit,
      });
      loadedSkills = batch.nextSkills;
      toolTraces.push(...batch.traces);
      cards.push(...batch.cards);
      if (batch.mutatedProject) mutatedProject = batch.mutatedProject;
      if (batch.mutatedSettings) mutatedSettings = batch.mutatedSettings;

      workingConversation.push({ role: 'assistant', content: rawTurn });
      workingConversation.push({
        role: 'user',
        content: `${batch.toolResultBlocks.join('\n\n')}\n\n请基于以上真实工具结果继续面向作者输出建议，若信息已充足可直接总结并给出 <suggestions>。`,
      });
    }

    const suggestions = finalSuggestions.length > 0 ? finalSuggestions : DEFAULT_FOLLOWUP_SUGGESTIONS;
    emit({ requestId: req.requestId, type: 'suggestions', items: suggestions });

    return {
      assistantMessage: {
        id: `msg-${Date.now()}-ai`,
        role: 'assistant',
        content:
          accumulatedVisible.trim() ||
          (cards.length > 0 ? '已完成工具调用与方案生成，请查看下方交互卡片并选择下一步操作。' : '立项导师已完成分析。'),
        createdAt: new Date().toISOString(),
        creationMode: req.creationMode,
        loadedSkills: toSkillBadges(loadedSkills),
        ...(toolTraces.length > 0 ? { toolTraces } : {}),
        ...(cards.length > 0 ? { cards } : {}),
        suggestions,
      },
      ...(mutatedProject ? { updatedProject: mutatedProject } : {}),
      ...(mutatedSettings ? { updatedSettings: mutatedSettings } : {}),
    };
  } catch (err: unknown) {
    if (signal.aborted || (err instanceof Error && err.name === 'AbortError')) throw err;
    if (accumulatedVisible.trim().length === 0) {
      return invokeFallback(err instanceof Error ? err.message.slice(0, 80) : '在线模型暂不可用');
    }
    throw err;
  }
}
