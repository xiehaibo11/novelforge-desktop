// 作品设定 AI 流式对话与工具调用领域服务入口。
import type {
  ApplyProjectProposalRequest,
  CustomWriterSkill,
  ExtractCustomSkillRequest,
  ProjectChatMessage,
  ProjectChatSendRequest,
  ProjectChatSendResponse,
  ProjectChatSession,
  ProjectChatStreamEvent,
  WorkspaceState,
} from '../../shared/types';
import type { FanqieService } from './fanqieService';
import type { FusionService } from './fusionService';
import { runProjectAgentTurn } from './projectAgent/agentLoop';
import { applyProjectProposalToWorkspace } from './projectAgent/proposalBootstrap';
import { extractCustomSkillFromNotes } from './projectAgent/skillExtractor';
import type { StorageService } from './storageService';
import type { TitleCheckService } from './titleCheckService';

export interface ProjectAgentServiceDeps {
  readonly storage: StorageService;
  readonly fanqie: FanqieService;
  readonly fusion: FusionService;
  readonly titleCheck: TitleCheckService;
}

export class ProjectAgentService {
  private readonly deps: ProjectAgentServiceDeps;
  private readonly activeRequests = new Map<string, AbortController>();

  public constructor(deps: ProjectAgentServiceDeps) {
    this.deps = deps;
  }

  public abortRequest(requestId: string): boolean {
    const controller = this.activeRequests.get(requestId);
    if (!controller) {
      return false;
    }
    controller.abort();
    this.activeRequests.delete(requestId);
    return true;
  }

  public async sendMessage(
    req: ProjectChatSendRequest,
    onStream: (event: ProjectChatStreamEvent) => void,
  ): Promise<ProjectChatSendResponse> {
    const prevController = this.activeRequests.get(req.requestId);
    if (prevController) {
      prevController.abort();
    }
    const controller = new AbortController();
    this.activeRequests.set(req.requestId, controller);

    try {
      const existing = await this.deps.storage.loadProjectChatSession(req.projectId);
      const now = new Date().toISOString();
      const userMsg: ProjectChatMessage = {
        id: `msg-${Date.now()}-user`,
        role: 'user',
        content: req.userMessage.trim(),
        createdAt: now,
        creationMode: req.creationMode,
      };

      const workingSession: ProjectChatSession = {
        ...existing,
        creationMode: req.creationMode,
        derivativeSubMode: req.derivativeSubMode ?? existing.derivativeSubMode,
        referenceBookIds: req.referenceBookIds ?? existing.referenceBookIds,
        referenceSnippet: req.referenceSnippet ?? existing.referenceSnippet,
        pinnedSkillIds: req.pinnedSkillIds ?? existing.pinnedSkillIds,
        autoSyncDraft: req.autoSyncDraft ?? existing.autoSyncDraft,
        messages: [...existing.messages, userMsg],
        updatedAt: now,
      };

      const result = await runProjectAgentTurn({
        req,
        session: existing,
        storage: this.deps.storage,
        fanqie: this.deps.fanqie,
        fusion: this.deps.fusion,
        titleCheck: this.deps.titleCheck,
        signal: controller.signal,
        emit: onStream,
      });

      const savedSession = await this.deps.storage.saveProjectChatSession({
        ...workingSession,
        messages: [...workingSession.messages, result.assistantMessage],
        updatedAt: new Date().toISOString(),
      });

      onStream({
        requestId: req.requestId,
        type: 'done',
        message: result.assistantMessage,
      });

      return {
        session: savedSession,
        assistantMessage: result.assistantMessage,
        ...(result.updatedProject ? { updatedProject: result.updatedProject } : {}),
        ...(result.updatedSettings ? { updatedSettings: result.updatedSettings } : {}),
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI 立项对话执行失败';
      onStream({ requestId: req.requestId, type: 'error', message: msg });
      throw err;
    } finally {
      this.activeRequests.delete(req.requestId);
    }
  }

  public async applyProposal(req: ApplyProjectProposalRequest): Promise<WorkspaceState> {
    return applyProjectProposalToWorkspace(this.deps.storage, req);
  }

  public async extractCustomSkill(req: ExtractCustomSkillRequest): Promise<CustomWriterSkill> {
    return extractCustomSkillFromNotes(
      async () => (await this.deps.storage.getSettings()).llm,
      req,
    );
  }
}
