import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { NovelProject } from '@shared/types';
import { deepCheckTitle } from '@renderer/hooks/deepTitleCheck';
import type { AppNotify } from './appTypes';
import type { AppSession } from './useAppSession';
import { isEnterKey } from '@renderer/components/ui/keyboard';

export interface InlineTitleEdit {
  readonly titleInputRef: RefObject<HTMLInputElement | null>;
  readonly savingTitle: boolean;
  readonly handleApplyProjectTitle: (newTitle: string) => Promise<void>;
  readonly handleStartEditTitle: () => void;
  readonly handleCommitInlineTitle: () => Promise<void>;
  readonly handleInlineTitleKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

export function useInlineTitleEdit(
  api: DesktopApi,
  session: AppSession,
  notify: AppNotify,
  handleProjectUpdated: (updated: NovelProject) => void,
): InlineTitleEdit {
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const [savingTitle, setSavingTitle] = useState<boolean>(false);
  const { isMountedRef, projectIdRef, workspace, isEditingTitle, setIsEditingTitle, titleDraft, setTitleDraft } = session;
  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [isEditingTitle]);
  const handleApplyProjectTitle = useCallback(
    async (newTitle: string): Promise<void> => {
      const trimmed = newTitle.trim();
      if (!trimmed) {
        notify('项目书名不能为空', 'error');
        return;
      }
      const originProjectId = projectIdRef.current ?? undefined;
      setSavingTitle(true);
      try {
        const res = await api.updateProject({ title: trimmed }, originProjectId);
        if (!isMountedRef.current) {
          return;
        }
        if (!res.ok) {
          notify(`更新书名失败：${res.error.message}`, 'error');
        } else if (projectIdRef.current !== originProjectId) {
          // 期间已切书：书名只写入了原作品，不能覆盖当前作品的数据
          notify('已切换作品，书名仅保存到原作品', 'info');
        } else {
          handleProjectUpdated(res.data);
          notify(`项目书名已更新为 ${res.data.title}`, 'success');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current) {
          return;
        }
        notify(err instanceof Error ? err.message : '更新书名异常', 'error');
      } finally {
        if (isMountedRef.current) {
          setSavingTitle(false);
        }
      }
    },
    [api, handleProjectUpdated, notify, projectIdRef]
  );
  function handleStartEditTitle(): void {
    if (!workspace) {
      return;
    }
    setTitleDraft(workspace.project.title);
    setIsEditingTitle(true);
  }
  async function handleCommitInlineTitle(): Promise<void> {
    if (!workspace) {
      setIsEditingTitle(false);
      return;
    }
    const trimmed = titleDraft.trim();
    setIsEditingTitle(false);
    if (!trimmed || trimmed === workspace.project.title) {
      setTitleDraft(workspace.project.title);
      return;
    }
    // 标题栏手改书名也要过全网深度查重，规则与立项一致
    setSavingTitle(true);
    const originProjectId = projectIdRef.current;
    const { blocked, note } = await deepCheckTitle(api, trimmed);
    if (!isMountedRef.current) return;
    setSavingTitle(false);
    // 查重期间已切书：这次改名作废，否则会把书名写到另一本书上
    if (projectIdRef.current !== originProjectId) return;
    if (blocked) {
      notify(`「${trimmed}」未通过全网深度查重：${blocked}`, 'error');
      setTitleDraft(workspace.project.title);
      return;
    }
    await handleApplyProjectTitle(trimmed);
    if (note && isMountedRef.current) notify(note, 'info');
  }
  function handleInlineTitleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (isEnterKey(event)) {
      event.preventDefault();
      void handleCommitInlineTitle();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsEditingTitle(false);
      if (workspace) {
        setTitleDraft(workspace.project.title);
      }
    }
  }
  return {
    titleInputRef,
    savingTitle,
    handleApplyProjectTitle,
    handleStartEditTitle,
    handleCommitInlineTitle,
    handleInlineTitleKeyDown,
  };
}
