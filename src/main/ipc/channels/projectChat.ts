// IPC 通道：作品设定 AI 流式立项对话、工具调用推送、提案一键立项与自定义技能提炼。
import { IPC_CHANNELS } from '../../../shared/ipc';
import type {
  CustomWriterSkill,
  ProjectChatSendResponse,
  ProjectChatSession,
  ProjectChatStreamEvent,
  ProjectCreationMode,
  WorkspaceState,
} from '../../../shared/types';
import type { IpcHandlerDeps } from '../deps';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import {
  parseApplyProjectProposalRequest,
  parseExtractCustomSkillRequest,
  parseProjectChatPrefsPatch,
  parseProjectChatSendRequest,
} from '../validators/projectChat';

export function registerProjectChatChannels(deps: IpcHandlerDeps): void {
  const { storage, projectAgent, getMainWindow } = deps;

  const pushStreamEvent = (event: ProjectChatStreamEvent): void => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.PROJECT_CHAT_STREAM, event);
    }
  };

  registerChannel<ProjectChatSession>(IPC_CHANNELS.PROJECT_CHAT_LOAD, async (_ev, rawProjectId) => {
    if (typeof rawProjectId !== 'string' || rawProjectId.trim().length === 0) {
      return validationError('作品 ID 不能为空');
    }
    return toSafeResult(
      () => storage.loadProjectChatSession(rawProjectId),
      'PROJECT_CHAT_LOAD_ERROR',
    );
  });

  registerChannel<ProjectChatSession>(
    IPC_CHANNELS.PROJECT_CHAT_CLEAR,
    async (_ev, rawProjectId, rawMode) => {
      if (typeof rawProjectId !== 'string' || rawProjectId.trim().length === 0) {
        return validationError('作品 ID 不能为空');
      }
      if (
        rawMode !== undefined &&
        rawMode !== 'original' &&
        rawMode !== 'derivative'
      ) {
        return validationError('创作模式参数无效');
      }
      const mode: ProjectCreationMode | undefined = rawMode;
      return toSafeResult(
        () => storage.clearProjectChatSession(rawProjectId, mode),
        'PROJECT_CHAT_CLEAR_ERROR',
      );
    },
  );

  registerChannel<ProjectChatSession>(
    IPC_CHANNELS.PROJECT_CHAT_UPDATE_PREFS,
    async (_ev, rawProjectId, rawPatch) => {
      if (typeof rawProjectId !== 'string' || rawProjectId.trim().length === 0) {
        return validationError('作品 ID 不能为空');
      }
      const patch = parseProjectChatPrefsPatch(rawPatch);
      if (!patch) {
        return validationError('对话偏好参数格式无效');
      }
      return toSafeResult(
        () => storage.updateProjectChatPrefs(rawProjectId, patch),
        'PROJECT_CHAT_PREFS_ERROR',
      );
    },
  );

  registerChannel<ProjectChatSendResponse>(IPC_CHANNELS.PROJECT_CHAT_SEND, async (_ev, rawReq) => {
    const req = parseProjectChatSendRequest(rawReq);
    if (!req) {
      return validationError('请输入有效的对话消息内容');
    }
    return toSafeResult(
      () => projectAgent.sendMessage(req, pushStreamEvent),
      'PROJECT_CHAT_SEND_ERROR',
    );
  });

  registerChannel<{ aborted: boolean }>(
    IPC_CHANNELS.PROJECT_CHAT_ABORT,
    async (_ev, rawRequestId) => {
      if (typeof rawRequestId !== 'string' || rawRequestId.trim().length === 0) {
        return validationError('请求 ID 不能为空');
      }
      return toSafeResult(
        () => ({ aborted: projectAgent.abortRequest(rawRequestId.trim()) }),
        'PROJECT_CHAT_ABORT_ERROR',
      );
    },
  );

  registerChannel<WorkspaceState>(
    IPC_CHANNELS.PROJECT_CHAT_APPLY_PROPOSAL,
    async (_ev, rawReq) => {
      const req = parseApplyProjectProposalRequest(rawReq);
      if (!req) {
        return validationError('立项提案数据格式不完整，无法应用');
      }
      return toSafeResult(
        () => projectAgent.applyProposal(req),
        'PROJECT_CHAT_APPLY_PROPOSAL_ERROR',
      );
    },
  );

  registerChannel<CustomWriterSkill>(IPC_CHANNELS.SKILLS_EXTRACT_CUSTOM, async (_ev, rawReq) => {
    const req = parseExtractCustomSkillRequest(rawReq);
    if (!req) {
      return validationError('请输入至少 6 个字的写作规则、拆书笔记或 SKILL.md 内容');
    }
    return toSafeResult(
      () => projectAgent.extractCustomSkill(req),
      'SKILLS_EXTRACT_CUSTOM_ERROR',
    );
  });
}
