// AI 立项单轮辅助器：技能徽章映射、离线向导降级包装与不可变工具批执行（保持 agentLoop 主循环精炼 ≤ 60 行）。
import type {
  AppSettings,
  DeconstructedBook,
  DerivativeSubMode,
  NovelProject,
  ProjectChatCard,
  ProjectChatMessage,
  ProjectChatSendRequest,
  ProjectChatStreamEvent,
  ProjectChatToolTrace,
  SkillBadgeSummary,
  WriterSkillModule,
} from '../../../shared/types';
import type { FanqieService } from '../fanqieService';
import type { FusionService } from '../fusionService';
import type { StorageService } from '../storageService';
import type { TitleCheckService } from '../titleCheckService';
import { runLocalIdeationWizard } from './localWizard';
import { describeToolStart, executeProjectAgentTool } from './toolExecutor';
import type { ParsedToolInvocation } from './toolProtocol';

export const DEFAULT_FOLLOWUP_SUGGESTIONS: readonly string[] = [
  '按当前方案起 5 个吸量书名并做全网查重',
  '帮我生成完整作品设定提案卡（含角色与前三章细纲）',
  '把金手指再强化一下限制代价与长线爽点循环',
];

export function toSkillBadges(skills: readonly WriterSkillModule[]): SkillBadgeSummary[] {
  return skills.map((s) => ({
    id: s.id,
    title: s.title,
    ...(s.isCustom ? { isCustom: true } : {}),
    ...(s.isPreset ? { isPreset: true } : {}),
  }));
}

export async function runFallbackAgentTurn(params: {
  readonly req: ProjectChatSendRequest;
  readonly history: readonly ProjectChatMessage[];
  readonly project: NovelProject;
  readonly derivativeSubMode: DerivativeSubMode;
  readonly referenceBooks: readonly DeconstructedBook[];
  readonly referenceSnippet: string;
  readonly loadedSkills: readonly WriterSkillModule[];
  readonly titleCheck: TitleCheckService;
  readonly emit: (event: ProjectChatStreamEvent) => void;
  readonly reason?: string;
}): Promise<ProjectChatMessage> {
  params.emit({
    requestId: params.req.requestId,
    type: 'status',
    label: '正在运行本地立项引导与全网查重…',
  });
  const wizard = await runLocalIdeationWizard({
    userMessage: params.req.userMessage,
    history: params.history,
    project: params.project,
    creationMode: params.req.creationMode,
    derivativeSubMode: params.derivativeSubMode,
    referenceBooks: params.referenceBooks,
    referenceSnippet: params.referenceSnippet,
    loadedSkills: params.loadedSkills,
    titleCheck: params.titleCheck,
    fallbackReason: params.reason,
    onDelta: (delta) =>
      params.emit({ requestId: params.req.requestId, type: 'delta', text: delta }),
  });
  for (const card of wizard.cards) {
    params.emit({ requestId: params.req.requestId, type: 'card', card });
  }
  params.emit({ requestId: params.req.requestId, type: 'suggestions', items: wizard.suggestions });
  return {
    id: `msg-${Date.now()}-ai`,
    role: 'assistant',
    content: wizard.content,
    createdAt: new Date().toISOString(),
    creationMode: params.req.creationMode,
    loadedSkills: toSkillBadges(params.loadedSkills),
    toolTraces: wizard.toolTraces,
    cards: wizard.cards,
    suggestions: wizard.suggestions,
    isFallback: true,
  };
}

export interface ExecuteToolBatchParams {
  readonly requestId: string;
  readonly invocations: readonly ParsedToolInvocation[];
  readonly project: NovelProject;
  readonly creationMode: ProjectChatSendRequest['creationMode'];
  readonly derivativeSubMode: DerivativeSubMode;
  readonly referenceBookIds: readonly string[];
  readonly storage: StorageService;
  readonly fanqie: FanqieService;
  readonly fusion: FusionService;
  readonly titleCheck: TitleCheckService;
  readonly loadedSkills: readonly WriterSkillModule[];
  readonly emit: (event: ProjectChatStreamEvent) => void;
}

export interface ExecuteToolBatchResult {
  readonly nextSkills: readonly WriterSkillModule[];
  readonly traces: readonly ProjectChatToolTrace[];
  readonly cards: readonly ProjectChatCard[];
  readonly toolResultBlocks: readonly string[];
  readonly mutatedProject?: NovelProject;
  readonly mutatedSettings?: AppSettings;
}

export async function executeAgentToolBatch(
  params: ExecuteToolBatchParams,
): Promise<ExecuteToolBatchResult> {
  let currentSkills: readonly WriterSkillModule[] = params.loadedSkills;
  const traces: ProjectChatToolTrace[] = [];
  const cards: ProjectChatCard[] = [];
  const toolResultBlocks: string[] = [];
  let mutatedProject: NovelProject | undefined;
  let mutatedSettings: AppSettings | undefined;

  for (const inv of params.invocations.slice(0, 3)) {
    const callId = `tc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    params.emit({
      requestId: params.requestId,
      type: 'tool_start',
      callId,
      toolName: inv.tool,
      summary: describeToolStart(inv),
    });

    const outcome = await executeProjectAgentTool(
      {
        project: mutatedProject ?? params.project,
        creationMode: params.creationMode,
        derivativeSubMode: params.derivativeSubMode,
        referenceBookIds: params.referenceBookIds,
        storage: params.storage,
        fanqie: params.fanqie,
        fusion: params.fusion,
        titleCheck: params.titleCheck,
        loadedSkills: currentSkills,
        onSkillsAdded: (added) => {
          const existing = new Set(currentSkills.map((s) => s.id));
          const fresh = added.filter((mod) => !existing.has(mod.id));
          if (fresh.length > 0) {
            currentSkills = [...currentSkills, ...fresh];
            params.emit({
              requestId: params.requestId,
              type: 'skill_loaded',
              skills: toSkillBadges(currentSkills),
            });
          }
        },
        onProjectMutated: (nextProj) => {
          mutatedProject = nextProj;
        },
        onSettingsMutated: (nextSettings) => {
          mutatedSettings = nextSettings;
        },
      },
      inv,
    );

    traces.push({
      callId,
      toolName: inv.tool,
      status: outcome.ok ? 'success' : 'error',
      summary: outcome.summary,
      ...(outcome.detail ? { detail: outcome.detail } : {}),
    });
    if (outcome.card) cards.push(outcome.card);
    params.emit({
      requestId: params.requestId,
      type: 'tool_result',
      callId,
      toolName: inv.tool,
      ok: outcome.ok,
      summary: outcome.summary,
      ...(outcome.card ? { card: outcome.card } : {}),
    });
    toolResultBlocks.push(`[工具 ${inv.tool} 执行结果]\n${outcome.llmResultJson}`);
  }

  return {
    nextSkills: currentSkills,
    traces,
    cards,
    toolResultBlocks,
    ...(mutatedProject ? { mutatedProject } : {}),
    ...(mutatedSettings ? { mutatedSettings } : {}),
  };
}
