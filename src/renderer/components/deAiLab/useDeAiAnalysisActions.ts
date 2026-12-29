import type { DesktopApi } from '@shared/ipc';
import type { NovelProject } from '@shared/types';
import { formatDetectionReportMarkdown } from './deAiLabFormat';
import type { DeAiLabState, DeAiNotify } from './useDeAiLabState';

export interface DeAiAnalysisDeps {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly editorText: string;
  readonly onNotify: DeAiNotify;
  readonly state: DeAiLabState;
}

export interface DeAiAnalysisActions {
  readonly handleExportReport: () => Promise<void>;
  readonly handleDetect: () => Promise<void>;
  readonly handleRewrite: () => Promise<void>;
  readonly handleScanEntireBook: () => Promise<void>;
}

export function useDeAiAnalysisActions(deps: DeAiAnalysisDeps): DeAiAnalysisActions {
  const { api, project, editorText, onNotify, state } = deps;
  const {
    isMountedRef,
    intensity,
    mode,
    genreProfile,
    preserveDialogue,
    chunkLongText,
    customCliches,
    activeReport,
    rewriteResult,
    setExporting,
    setErrorMsg,
    setDetecting,
    setRewriting,
    setDetectReport,
    setRewriteResult,
    setEditableRewritten,
    setHeatmapSource,
    setActiveSubTab,
    setScanningBook,
    setBookScanList,
    setRewriteSource,
    isStaleOrigin,
    linkedChapter,
  } = state;
  const STALE_HINT = '作品或关联章节已切换，已丢弃本次结果';

  async function handleExportReport(): Promise<void> {
    if (!activeReport) {
      return;
    }
    setExporting(true);
    try {
      const safeBase = project.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '小说正文';
      const res = await api.exportTextFile({
        defaultFileName: `${safeBase}-AI检测报告.md`,
        content: formatDetectionReportMarkdown(activeReport, project.title, rewriteResult),
        extension: 'md',
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导出报告失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`检测报告已导出：${res.data.savedPath}`, 'success');
      }
    } finally {
      if (isMountedRef.current) {
        setExporting(false);
      }
    }
  }

  async function handleDetect(): Promise<void> {
    if (!editorText.trim()) {
      onNotify('请先在左侧输入或载入小说正文', 'error');
      return;
    }

    const originProjectId = project.id;
    setDetecting(true);
    setErrorMsg(null);
    try {
      const res = await api.detectAiFlavor(
        editorText,
        customCliches.length > 0 ? customCliches : undefined,
      );
      if (!isMountedRef.current) {
        return;
      }
      if (isStaleOrigin(originProjectId)) {
        onNotify(STALE_HINT, 'info');
        return;
      }
      if (res.ok) {
        setDetectReport(res.data);
        setRewriteResult(null);
        setActiveSubTab('heatmap');
        onNotify(`AI 味检测完成，综合评分 ${res.data.overallScore} 分`, 'info');
      } else {
        setErrorMsg(res.error.message);
        onNotify(`检测失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current || isStaleOrigin(originProjectId)) {
        return;
      }
      const message = err instanceof Error ? err.message : '执行 AI 检测时发生异常';
      setErrorMsg(message);
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setDetecting(false);
      }
    }
  }

  async function handleRewrite(): Promise<void> {
    if (!editorText.trim()) {
      onNotify('请先在左侧输入或载入待去 AI 味的小说正文', 'error');
      return;
    }

    const originProjectId = project.id;
    const originChapterId = linkedChapter?.id ?? null;
    setRewriting(true);
    setErrorMsg(null);
    try {
      const res = await api.rewriteDeAi(editorText, {
        mode,
        intensity,
        preserveDialogue,
        styleTags: project.styles,
        writerSkillIds: project.writerSkillIds,
        genreProfile,
        customCliches: customCliches.length > 0 ? customCliches : undefined,
        chunkLongText,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (isStaleOrigin(originProjectId, originChapterId)) {
        onNotify(STALE_HINT, 'info');
        return;
      }
      if (res.ok) {
        setRewriteSource({ projectId: originProjectId, chapterId: originChapterId });
        setRewriteResult(res.data);
        setDetectReport(res.data.afterReport);
        setEditableRewritten(res.data.rewrittenText);
        setHeatmapSource('after');
        setActiveSubTab('diff');
        const delta = Math.round(res.data.scoreDelta);
        const deltaText =
          delta < 0
            ? `AI 味下降 ${Math.abs(delta)} 分`
            : delta > 0
              ? `AI 味上升 ${delta} 分`
              : '润色已完成（AI 味持平）';
        onNotify(`一键去 AI 味完成！${deltaText}`, 'success');
      } else {
        setErrorMsg(res.error.message);
        onNotify(`去 AI 味失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current || isStaleOrigin(originProjectId, originChapterId)) {
        return;
      }
      const message = err instanceof Error ? err.message : '去 AI 味处理发生异常';
      setErrorMsg(message);
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setRewriting(false);
      }
    }
  }

  async function handleScanEntireBook(): Promise<void> {
    const originProjectId = project.id;
    setScanningBook(true);
    try {
      const res = await api.scanBookAiHealth(
        customCliches.length > 0 ? customCliches : undefined,
      );
      if (!isMountedRef.current) return;
      if (isStaleOrigin(originProjectId)) {
        onNotify(STALE_HINT, 'info');
        return;
      }
      if (res.ok) {
        setBookScanList(res.data);
        const highCount = res.data.filter((item) => item.riskLevel === 'high').length;
        onNotify(
          `全书 ${res.data.length} 章体检完成：${highCount > 0 ? `发现 ${highCount} 个高 AI 味风险章` : '整体 AI 味可控'}`,
          highCount > 0 ? 'info' : 'success',
        );
      } else {
        onNotify(`全书体检失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setScanningBook(false);
      }
    }
  }

  return { handleExportReport, handleDetect, handleRewrite, handleScanEntireBook };
}
