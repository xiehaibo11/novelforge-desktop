import type { DesktopApi } from '@shared/ipc';
import type { ChapterItem, NovelProject } from '@shared/types';
import type { DeAiLabState, DeAiNotify } from './useDeAiLabState';

export interface DeAiDraftDeps {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly chapters: ChapterItem[];
  readonly editorText: string;
  readonly onNotify: DeAiNotify;
  readonly onSelectLinkedChapter: (chapterId: string | null) => void;
  readonly onEditorTextChange: (text: string) => void;
  readonly onWriteBackToChapter: (chapterId: string, content: string, aiScore?: number) => Promise<void>;
  readonly onProjectDraftSynced: (project: NovelProject) => void;
  readonly state: DeAiLabState;
}

export interface DeAiDraftActions {
  readonly handleAddCustomCliche: (rawValue?: string) => void;
  readonly handleRemoveCustomCliche: (word: string) => void;
  readonly handleLoadProjectDraft: () => void;
  readonly handleLoadChapter: (chapterId: string) => void;
  readonly handleWriteBackChapter: (contentToSave?: string) => Promise<void>;
  readonly handleImportTxt: () => Promise<void>;
  readonly handleSyncToDraft: (text?: string) => Promise<void>;
  readonly handleExportText: (content: string, suffix: string) => Promise<void>;
  readonly handleAdoptRewritten: () => Promise<void>;
  readonly handleCopyRewritten: () => Promise<void>;
}

export function useDeAiDraftActions(deps: DeAiDraftDeps): DeAiDraftActions {
  const {
    api,
    project,
    chapters,
    editorText,
    onNotify,
    onSelectLinkedChapter,
    onEditorTextChange,
    onWriteBackToChapter,
    onProjectDraftSynced,
    state,
  } = deps;
  const {
    isMountedRef,
    customClicheInput,
    customCliches,
    linkedChapter,
    editableRewritten,
    rewriteResult,
    detectReport,
    setCustomCliches,
    setCustomClicheInput,
    setDetectReport,
    setRewriteResult,
    setEditableRewritten,
    setWritingBack,
    setImportingTxt,
    setSyncingDraft,
    setExporting,
    setCopiedRewritten,
    rewriteSource,
    isStaleOrigin,
  } = state;

  function handleAddCustomCliche(rawValue?: string): void {
    const val = (rawValue ?? customClicheInput).trim();
    if (val.length < 2) {
      onNotify('自定义违禁套话至少输入 2 个字符', 'error');
      return;
    }
    if (!customCliches.includes(val)) {
      setCustomCliches((prev) => [...prev, val]);
    }
    if (rawValue === undefined) {
      setCustomClicheInput('');
    }
  }

  function handleRemoveCustomCliche(word: string): void {
    setCustomCliches((prev) => prev.filter((item) => item !== word));
  }

  function handleLoadProjectDraft(): void {
    onSelectLinkedChapter(null);
    onEditorTextChange(project.draftText);
    setDetectReport(null);
    setRewriteResult(null);
    setEditableRewritten('');
    onNotify('已载入项目草稿正文', 'info');
  }

  function handleLoadChapter(chapterId: string): void {
    if (!chapterId) {
      onSelectLinkedChapter(null);
      return;
    }
    const target = chapters.find((c) => c.id === chapterId);
    if (!target) return;
    onSelectLinkedChapter(target.id);
    onEditorTextChange(target.content);
    setDetectReport(null);
    setRewriteResult(null);
    setEditableRewritten('');
    onNotify(`已载入「${target.title}」正文（${target.content.replace(/\s+/g, '').length} 字）`, 'info');
  }

  async function handleWriteBackChapter(contentToSave?: string): Promise<void> {
    if (!linkedChapter) {
      onNotify('请先在顶部下拉框关联一个目标章节', 'error');
      return;
    }
    const finalText = (contentToSave ?? editableRewritten) || editorText;
    if (!finalText.trim()) {
      onNotify('正文为空，无法写回章节', 'error');
      return;
    }
    setWritingBack(true);
    try {
      const score = rewriteResult?.afterReport.overallScore ?? detectReport?.overallScore;
      await onWriteBackToChapter(linkedChapter.id, finalText, score);
    } finally {
      if (isMountedRef.current) {
        setWritingBack(false);
      }
    }
  }

  async function handleImportTxt(): Promise<void> {
    setImportingTxt(true);
    try {
      const res = await api.importTextFile();
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导入失败：${res.error.message}`, 'error');
        return;
      }
      if (res.data) {
        onEditorTextChange(res.data.content);
        onNotify(`已导入文件：${res.data.fileName}（${res.data.content.length} 字）`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '导入 TXT 异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setImportingTxt(false);
      }
    }
  }

  async function handleSyncToDraft(text: string = editorText): Promise<void> {
    const originProjectId = project.id;
    setSyncingDraft(true);
    try {
      const res = await api.updateProject({ draftText: text }, originProjectId);
      if (!isMountedRef.current) {
        return;
      }
      if (isStaleOrigin(originProjectId)) {
        // 草稿已写入原作品，不能把它套到当前作品上
        onNotify('已切换作品，草稿仅保存到原作品', 'info');
        return;
      }
      if (res.ok) {
        onProjectDraftSynced(res.data);
        onNotify('已同步当前正文到项目草稿', 'success');
      } else {
        onNotify(`同步失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '同步草稿异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setSyncingDraft(false);
      }
    }
  }

  async function handleExportText(content: string, suffix: string): Promise<void> {
    if (!content.trim()) {
      onNotify('导出内容不能为空', 'error');
      return;
    }
    setExporting(true);
    try {
      const safeBase = project.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '小说正文';
      const res = await api.exportTextFile({
        defaultFileName: `${safeBase}-${suffix}.txt`,
        content,
        extension: 'txt',
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导出失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`已导出正文：${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '导出文件异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setExporting(false);
      }
    }
  }

  // 采用即保存：关联了章节就写回该章，否则存入项目草稿，避免只换了编辑器文字却没落盘
  async function handleAdoptRewritten(): Promise<void> {
    const nextText = editableRewritten.trim() || rewriteResult?.rewrittenText || '';
    if (!nextText) {
      return;
    }
    if (rewriteSource && isStaleOrigin(rewriteSource.projectId, rewriteSource.chapterId)) {
      onNotify('改写结果来自其他作品或章节，已丢弃，请重新去味', 'error');
      return;
    }
    onEditorTextChange(nextText);
    if (linkedChapter) {
      await handleWriteBackChapter(nextText);
    } else {
      await handleSyncToDraft(nextText);
    }
  }

  async function handleCopyRewritten(): Promise<void> {
    const textToCopy = editableRewritten || rewriteResult?.rewrittenText || '';
    if (!textToCopy) {
      return;
    }
    try {
      await navigator.clipboard.writeText(textToCopy);
      if (!isMountedRef.current) {
        return;
      }
      setCopiedRewritten(true);
      onNotify('已复制润色正文到剪贴板', 'info');
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedRewritten(false);
        }
      }, 1500);
    } catch {
      onNotify('复制剪贴板失败', 'error');
    }
  }

  return {
    handleAddCustomCliche,
    handleRemoveCustomCliche,
    handleLoadProjectDraft,
    handleLoadChapter,
    handleWriteBackChapter,
    handleImportTxt,
    handleSyncToDraft,
    handleExportText,
    handleAdoptRewritten,
    handleCopyRewritten,
  };
}
