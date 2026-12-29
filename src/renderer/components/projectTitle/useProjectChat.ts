// 作品设定 AI 流式对话核心状态 Hook：完整覆盖异步四态、切书隔离、乐观消息失败回滚与卸载中断清理。
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type {
  AppSettings,
  NovelProject,
  ProjectChatCard,
  ProjectChatSession,
  ProjectChatToolTrace,
  ProjectCreationMode,
  SkillBadgeSummary,
  TitleUniquenessReport,
  WorkspaceState,
} from '@shared/types';
import { useProjectChatActions, type ProjectChatSubActions } from './useProjectChatActions';
import { useProjectChatStreamState } from './useProjectChatStreamState';
import type { ProjectDraft } from './useProjectDraft';

export interface UseProjectChatParams {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly settings: AppSettings;
  readonly draft: ProjectDraft;
  readonly isMountedRef: MutableRefObject<boolean>;
  readonly setProjectTitleReport: Dispatch<SetStateAction<TitleUniquenessReport | null>>;
  readonly onProjectUpdated: (project: NovelProject) => void;
  readonly onSettingsSaved?: (settings: AppSettings) => void;
  readonly onWorkspaceReplaced?: (workspace: WorkspaceState, jumpToWriter?: boolean) => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export interface ProjectChatController extends ProjectChatSubActions {
  readonly session: ProjectChatSession | null;
  readonly loadingSession: boolean;
  readonly sessionError: string | null;
  readonly sendError: { readonly message: string; readonly retryPrompt: string } | null;
  readonly input: string;
  readonly setInput: Dispatch<SetStateAction<string>>;
  readonly isStreaming: boolean;
  readonly streamStatus: string;
  readonly streamingText: string;
  readonly streamingSkills: readonly SkillBadgeSummary[];
  readonly streamingTools: readonly ProjectChatToolTrace[];
  readonly streamingCards: readonly ProjectChatCard[];
  readonly streamingSuggestions: readonly string[];
  readonly applyingProposal: boolean;
  readonly reloadSession: () => Promise<void>;
  readonly handleSendMessage: (overrideText?: string) => Promise<void>;
  readonly handleAbortStream: () => Promise<void>;
  readonly handleClearSession: (nextMode?: ProjectCreationMode) => Promise<void>;
}

export function useProjectChat({
  api,
  project,
  settings,
  draft,
  isMountedRef,
  setProjectTitleReport,
  onProjectUpdated,
  onSettingsSaved,
  onWorkspaceReplaced,
  onNotify,
}: UseProjectChatParams): ProjectChatController {
  const [session, setSession] = useState<ProjectChatSession | null>(null);
  const [loadingSession, setLoadingSession] = useState<boolean>(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<{
    readonly message: string;
    readonly retryPrompt: string;
  } | null>(null);
  const [input, setInput] = useState<string>('');
  const [applyingProposal, setApplyingProposal] = useState<boolean>(false);

  const activeRequestIdRef = useRef<string | null>(null);
  const activeProjectIdRef = useRef<string>(project.id);
  activeProjectIdRef.current = project.id;

  const stream = useProjectChatStreamState(api, isMountedRef, activeRequestIdRef);

  const reloadSession = useCallback(async (): Promise<void> => {
    const originId = project.id;
    setLoadingSession(true);
    setSessionError(null);
    try {
      const res = await api.loadProjectChatSession(originId);
      if (!isMountedRef.current || activeProjectIdRef.current !== originId) return;
      if (res.ok) setSession(res.data);
      else {
        setSession(null);
        setSessionError(res.error.message);
      }
    } catch (err: unknown) {
      if (!isMountedRef.current || activeProjectIdRef.current !== originId) return;
      setSession(null);
      setSessionError(err instanceof Error ? err.message : '加载立项会话失败');
    } finally {
      if (isMountedRef.current && activeProjectIdRef.current === originId) {
        setLoadingSession(false);
      }
    }
  }, [api, isMountedRef, project.id]);

  useEffect(() => {
    setSession(null);
    setSendError(null);
    void reloadSession();
    return () => {
      const runningId = activeRequestIdRef.current;
      if (runningId) {
        activeRequestIdRef.current = null;
        void api.abortProjectChatMessage(runningId);
      }
    };
  }, [api, project.id, reloadSession]);

  const handleSendMessage = useCallback(
    async (overrideText?: string): Promise<void> => {
      const messageText = (overrideText ?? input).trim();
      if (!messageText || stream.isStreaming) return;
      const originProjectId = project.id;
      const requestId = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const optimisticId = `optimistic-${Date.now()}`;
      activeRequestIdRef.current = requestId;

      if (!overrideText) setInput('');
      setSendError(null);
      stream.beginStreamTurn('正在加载创作技能与连接 AI 立项导师…');

      const currentMode = session?.creationMode ?? 'original';
      setSession((prev) =>
        prev
          ? {
              ...prev,
              messages: [
                ...prev.messages,
                {
                  id: optimisticId,
                  role: 'user',
                  content: messageText,
                  createdAt: new Date().toISOString(),
                  creationMode: currentMode,
                },
              ],
            }
          : prev,
      );

      const rollbackOptimistic = (errMsg: string): void => {
        setSession((prev) =>
          prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== optimisticId) } : prev,
        );
        setInput((prev) => prev || messageText);
        setSendError({ message: errMsg, retryPrompt: messageText });
      };

      try {
        const res = await api.sendProjectChatMessage({
          requestId,
          projectId: originProjectId,
          userMessage: messageText,
          creationMode: currentMode,
          derivativeSubMode: session?.derivativeSubMode,
          referenceBookIds: session?.referenceBookIds,
          referenceSnippet: session?.referenceSnippet,
          pinnedSkillIds: session?.pinnedSkillIds,
        });
        if (!isMountedRef.current || activeProjectIdRef.current !== originProjectId) return;
        if (res.ok) {
          setSession(res.data.session);
          if (res.data.updatedProject) onProjectUpdated(res.data.updatedProject);
          if (res.data.updatedSettings) onSettingsSaved?.(res.data.updatedSettings);
        } else if (!/手动停止/.test(res.error.message)) {
          rollbackOptimistic(res.error.message);
          onNotify(`对话请求失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || activeProjectIdRef.current !== originProjectId) return;
        const msg = err instanceof Error ? err.message : '未知异常';
        if (!/手动停止/.test(msg)) {
          rollbackOptimistic(msg);
          onNotify(`对话请求异常：${msg}`, 'error');
        }
      } finally {
        if (isMountedRef.current && activeRequestIdRef.current === requestId) {
          activeRequestIdRef.current = null;
          stream.resetStreamTurn();
        }
      }
    },
    [api, input, isMountedRef, onNotify, onProjectUpdated, onSettingsSaved, project.id, session, stream],
  );

  const handleAbortStream = useCallback(async (): Promise<void> => {
    const reqId = activeRequestIdRef.current;
    if (!reqId) return;
    activeRequestIdRef.current = null;
    await api.abortProjectChatMessage(reqId);
    if (!isMountedRef.current) return;
    stream.resetStreamTurn();
    onNotify('已停止当前流式生成', 'info');
  }, [api, isMountedRef, onNotify, stream]);

  const handleClearSession = useCallback(
    async (nextMode?: ProjectCreationMode): Promise<void> => {
      const originId = project.id;
      if (stream.isStreaming) await handleAbortStream();
      const res = await api.clearProjectChatSession(originId, nextMode);
      if (!isMountedRef.current || activeProjectIdRef.current !== originId) return;
      if (res.ok) {
        setSession(res.data);
        setSendError(null);
      } else {
        onNotify(`清空对话失败：${res.error.message}`, 'error');
      }
    },
    [api, handleAbortStream, isMountedRef, onNotify, project.id, stream.isStreaming],
  );

  const subActions = useProjectChatActions({
    api, project, settings, draft, session, setSession, isMountedRef,
    activeProjectIdRef, setApplyingProposal, setProjectTitleReport,
    onProjectUpdated, onSettingsSaved, onWorkspaceReplaced, onNotify,
  });

  return {
    session,
    loadingSession,
    sessionError,
    sendError,
    input,
    setInput,
    isStreaming: stream.isStreaming,
    streamStatus: stream.streamStatus,
    streamingText: stream.streamingText,
    streamingSkills: stream.streamingSkills,
    streamingTools: stream.streamingTools,
    streamingCards: stream.streamingCards,
    streamingSuggestions: stream.streamingSuggestions,
    applyingProposal,
    reloadSession,
    handleSendMessage,
    handleAbortStream,
    handleClearSession,
    ...subActions,
  };
}
