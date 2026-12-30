import { useRef } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { ChapterItem, NovelProject } from '@shared/types';
import type { OverusedPhrase } from '@shared/bookRepetition';
import { describeRewrite, formatDetectionReportMarkdown } from './deAiLabFormat';
import type { ChapterScanRow } from './deAiLabFormat';
import type { DeAiLabState, DeAiNotify } from './useDeAiLabState';

export interface DeAiAnalysisDeps {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly chapters: readonly ChapterItem[];
  readonly editorText: string;
  readonly overusedPhrases: readonly OverusedPhrase[];
  readonly onChapterScored: (chapterId: string, content: string, aiScore: number) => void;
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
  const { api, project, chapters, editorText, overusedPhrases, onChapterScored, onNotify, state } = deps;
  const scanRunRef = useRef<number>(0);
  const {
    isMountedRef,
    intensity,
    genreProfile,
    preserveDialogue,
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
    scanningBook,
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
    // 编辑框里就是这一章存着的正文时，分数一并存到章节上
    const scoredChapterId = linkedChapter?.content === editorText ? linkedChapter.id : undefined;
    setDetecting(true);
    setErrorMsg(null);
    try {
      const res = await api.detectAiFlavor(
        editorText,
        customCliches.length > 0 ? customCliches : undefined,
        scoredChapterId,
      );
      if (!isMountedRef.current) {
        return;
      }
      if (isStaleOrigin(originProjectId)) {
        onNotify(STALE_HINT, 'info');
        return;
      }
      if (res.ok) {
        if (scoredChapterId) onChapterScored(scoredChapterId, editorText, res.data.overallScore);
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
            intensity,
        preserveDialogue,
        styleTags: project.styles,
        writerSkillIds: project.writerSkillIds,
        genreProfile,
        customCliches: customCliches.length > 0 ? customCliches : undefined,
        overusedPhrases: overusedPhrases.map((p) => p.phrase),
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
        onNotify(describeRewrite(res.data), 'success');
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

  /** 逐章检测，出一章显示一章；检测中再点一次就停，已出的结果留着 */
  async function handleScanEntireBook(): Promise<void> {
    const run = (scanRunRef.current += 1);
    if (scanningBook) {
      setScanningBook(false);
      onNotify('已停止体检，检测过的章节分数已保存', 'info');
      return;
    }
    const originProjectId = project.id;
    const queue = chapters.filter((ch) => ch.content.trim().length > 0);
    if (queue.length === 0) {
      onNotify('还没有写好正文的章节', 'info');
      return;
    }
    const order = queue.map((ch) => ch.id);
    const rows: ChapterScanRow[] = [];
    let failure: string | null = null;
    const active = (): boolean => isMountedRef.current && scanRunRef.current === run && !isStaleOrigin(originProjectId);
    const worker = async (): Promise<void> => {
      for (let ch = queue.shift(); ch && active() && !failure; ch = queue.shift()) {
        const res = await api.detectAiFlavor(ch.content, customCliches.length > 0 ? customCliches : undefined, ch.id);
        if (!active()) return;
        if (!res.ok) {
          failure = res.error.message;
          return;
        }
        onChapterScored(ch.id, ch.content, res.data.overallScore);
        rows.push({ chapterId: ch.id, title: ch.title, report: res.data });
        setBookScanList([...rows].sort((x, y) => order.indexOf(x.chapterId) - order.indexOf(y.chapterId)));
      }
    };
    setBookScanList([]);
    setScanningBook(true);
    // 同时跑 3 章：每章都要开一个 AI 进程，再多会拖慢电脑
    await Promise.all([worker(), worker(), worker()]);
    if (!active()) return;
    setScanningBook(false);
    if (failure) {
      onNotify(`体检停在第 ${rows.length + 1} 章：${failure}。再点一次会接着测`, 'error');
      return;
    }
    const highCount = rows.filter((row) => row.report.riskLevel === 'high').length;
    onNotify(
      `全书 ${rows.length} 章体检完成：${highCount > 0 ? `${highCount} 章 AI 味偏重` : '没有 AI 味偏重的章节'}`,
      highCount > 0 ? 'info' : 'success',
    );
  }

  return { handleExportReport, handleDetect, handleRewrite, handleScanEntireBook };
}
