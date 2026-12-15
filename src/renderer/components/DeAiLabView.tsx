import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  Check,
  Copy,
  Cpu,
  Download,
  FileText,
  FileUp,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  ScanSearch,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { DEAI_GENRE_PROFILES } from '@shared/constants';
import type { DesktopApi } from '@shared/ipc';
import type {
  AiDetectionReport,
  AiMetricsBreakdown,
  ChapterAiSummary,
  ChapterItem,
  DeAiGenreProfile,
  DeAiIntensity,
  DeAiResult,
  NovelProject,
  RiskLevel,
} from '@shared/types';

export interface DeAiLabViewProps {
  api: DesktopApi;
  project: NovelProject;
  chapters: ChapterItem[];
  linkedChapterId: string | null;
  hasLlmConfigured: boolean;
  editorText: string;
  onEditorTextChange: (text: string) => void;
  onSelectLinkedChapter: (chapterId: string | null) => void;
  onWriteBackToChapter: (chapterId: string, content: string, aiScore?: number) => Promise<void>;
  onProjectDraftSynced: (project: NovelProject) => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

type ResultTab = 'heatmap' | 'diff' | 'result';

const INTENSITY_OPTIONS: ReadonlyArray<{ value: DeAiIntensity; label: string; hint: string }> = [
  { value: 'light', label: '轻度', hint: '清除高频套话与冗余连接词' },
  { value: 'medium', label: '标准', hint: '平衡节奏变化、网文口语化与原意保留' },
  { value: 'hardcore', label: '硬核', hint: '深度重塑句式、加动作穿插与强网感' },
];

const LARGE_TEXT_THRESHOLD = 10000;
const PRESET_CUSTOM_CLICHES: readonly string[] = [
  '不禁',
  '嘴唇微张',
  '目光深沉',
  '轻叹一声',
  '沉默片刻',
  '嘴角微勾',
];

function formatDetectionReportMarkdown(
  report: AiDetectionReport,
  projectTitle: string,
  rewriteResult: DeAiResult | null,
): string {
  const m = report.metrics;
  const issueLines = report.sentences
    .filter((s) => s.riskScore >= 20 || s.matchedCliches.length > 0)
    .map(
      (s) =>
        `- **#${s.index + 1}（${Math.round(s.riskScore)} 分）**：${s.text}\n  - 命中：${s.matchedCliches.join('、') || '句式节奏问题'}\n  - 建议：${s.suggestion}`,
    );

  return [
    `# 小说 AI 味体检与去味报告 · ${projectTitle}`,
    '',
    `- **分析时间**：${report.analyzedAt}`,
    `- **字数 / 句数**：${report.charCount} 字 / ${report.sentenceCount} 句`,
    `- **综合 AI 味评分**：${Math.round(report.overallScore)} / 100（风险等级：${report.riskLevel}）`,
    ...(rewriteResult
      ? [
          `- **去 AI 味降分幅度**：${Math.round(rewriteResult.beforeReport.overallScore)} → ${Math.round(rewriteResult.afterReport.overallScore)}（${rewriteResult.scoreDelta > 0 ? `+${Math.round(rewriteResult.scoreDelta)}` : Math.round(rewriteResult.scoreDelta)} 分）`,
        ]
      : []),
    '',
    '## 六维核心指标',
    `- 突发性（句长起伏）：${Math.round(m.burstinessScore)}`,
    `- 套话密度：${Math.round(m.clicheDensity)}`,
    `- 说教指数：${Math.round(m.preachyScore)}`,
    `- 对话占比：${Math.round(m.dialogueRatio)}%`,
    `- 动作穿插：${Math.round(m.actionWeaveScore)}`,
    `- 口语网感：${Math.round(m.colloquialScore)}`,
    ...(typeof report.repetitionScore === 'number'
      ? [`- 句首/短语结构重复度：${Math.round(report.repetitionScore)}`]
      : []),
    '',
    '## 主要风险标记',
    ...(report.topFlags.length > 0 ? report.topFlags.map((f) => `- ${f}`) : ['- 未发现高风险 AI 特征']),
    '',
    '## 问题句逐条定位与改写建议',
    ...(issueLines.length > 0 ? issueLines : ['- 全文句式自然，无明显高风险套话句']),
    '',
  ].join('\n');
}

function estimateSentenceCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  const chunks = trimmed.split(/[。！？!?…\n]+/).filter((part) => part.trim().length > 0);
  return chunks.length;
}

function getRiskMeta(level: RiskLevel): {
  label: string;
  badgeClass: string;
  scoreClass: string;
} {
  if (level === 'low') {
    return {
      label: '低风险',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      scoreClass: 'text-emerald-400',
    };
  }
  if (level === 'medium') {
    return {
      label: '中风险',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      scoreClass: 'text-amber-400',
    };
  }
  return {
    label: '高AI味风险',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    scoreClass: 'text-rose-400',
  };
}

function getSentenceCardClass(level: RiskLevel): string {
  if (level === 'high') {
    return 'border-rose-500/45 bg-rose-500/10';
  }
  if (level === 'medium') {
    return 'border-amber-500/40 bg-amber-500/10';
  }
  return 'border-emerald-500/25 bg-emerald-500/5';
}

interface MetricCardItem {
  key: keyof AiMetricsBreakdown;
  label: string;
  value: number;
  unit: string;
  barClass: string;
  subLabel: string;
}

function buildMetricCards(metrics: AiMetricsBreakdown): MetricCardItem[] {
  const clicheHigh = metrics.clicheDensity >= 45;
  const preachyHigh = metrics.preachyScore >= 45;
  return [
    {
      key: 'burstinessScore',
      label: '突发性',
      value: Math.round(metrics.burstinessScore),
      unit: '',
      barClass: 'bg-cyber',
      subLabel: '句长起伏节奏',
    },
    {
      key: 'clicheDensity',
      label: '套话密度',
      value: Math.round(metrics.clicheDensity),
      unit: '',
      barClass: clicheHigh ? 'bg-rose-400' : 'bg-emerald-400',
      subLabel: '越低越自然',
    },
    {
      key: 'preachyScore',
      label: '说教指数',
      value: Math.round(metrics.preachyScore),
      unit: '',
      barClass: preachyHigh ? 'bg-amber-400' : 'bg-emerald-400',
      subLabel: '总结升华倾向',
    },
    {
      key: 'dialogueRatio',
      label: '对话占比',
      value: Math.round(metrics.dialogueRatio),
      unit: '%',
      barClass: 'bg-sky-400',
      subLabel: '网文互动密度',
    },
    {
      key: 'actionWeaveScore',
      label: '动作穿插',
      value: Math.round(metrics.actionWeaveScore),
      unit: '',
      barClass: 'bg-emerald-400',
      subLabel: '画面与微动作',
    },
    {
      key: 'colloquialScore',
      label: '口语玩梗',
      value: Math.round(metrics.colloquialScore),
      unit: '',
      barClass: 'bg-accent',
      subLabel: '网感与吐槽感',
    },
  ];
}

export function DeAiLabView({
  api,
  project,
  chapters,
  linkedChapterId,
  hasLlmConfigured,
  editorText,
  onEditorTextChange,
  onSelectLinkedChapter,
  onWriteBackToChapter,
  onProjectDraftSynced,
  onNotify,
}: DeAiLabViewProps): ReactElement {
  const isMountedRef = useRef<boolean>(true);
  const [intensity, setIntensity] = useState<DeAiIntensity>('medium');
  const [mode, setMode] = useState<'local' | 'llm'>('local');
  const [genreProfile, setGenreProfile] = useState<DeAiGenreProfile>('general');
  const [preserveDialogue, setPreserveDialogue] = useState<boolean>(true);
  const [injectCoderMemes, setInjectCoderMemes] = useState<boolean>(true);
  const [chunkLongText, setChunkLongText] = useState<boolean>(true);
  const [customCliches, setCustomCliches] = useState<string[]>([]);
  const [customClicheInput, setCustomClicheInput] = useState<string>('');

  const [detecting, setDetecting] = useState<boolean>(false);
  const [rewriting, setRewriting] = useState<boolean>(false);
  const [syncingDraft, setSyncingDraft] = useState<boolean>(false);
  const [importingTxt, setImportingTxt] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detectReport, setDetectReport] = useState<AiDetectionReport | null>(null);
  const [rewriteResult, setRewriteResult] = useState<DeAiResult | null>(null);
  const [editableRewritten, setEditableRewritten] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<ResultTab>('heatmap');
  const [heatmapSource, setHeatmapSource] = useState<'after' | 'before'>('after');
  const [copiedRewritten, setCopiedRewritten] = useState<boolean>(false);
  const [scanningBook, setScanningBook] = useState<boolean>(false);
  const [bookScanList, setBookScanList] = useState<ChapterAiSummary[] | null>(null);
  const [writingBack, setWritingBack] = useState<boolean>(false);

  const linkedChapter = useMemo(
    () => chapters.find((ch) => ch.id === linkedChapterId) ?? null,
    [chapters, linkedChapterId],
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const charCount = editorText.length;
  const sentenceEstimate = useMemo(() => estimateSentenceCount(editorText), [editorText]);

  const activeReport: AiDetectionReport | null = useMemo(() => {
    if (rewriteResult) {
      return heatmapSource === 'before' ? rewriteResult.beforeReport : rewriteResult.afterReport;
    }
    return detectReport;
  }, [detectReport, heatmapSource, rewriteResult]);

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
      if (!isMountedRef.current) {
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

    setRewriting(true);
    setErrorMsg(null);
    try {
      const res = await api.rewriteDeAi(editorText, {
        mode,
        intensity,
        preserveDialogue,
        injectCoderMemes,
        styleTags: project.styles,
        genreProfile,
        customCliches: customCliches.length > 0 ? customCliches : undefined,
        chunkLongText,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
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
      if (!isMountedRef.current) {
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

  function handleLoadProjectDraft(): void {
    onSelectLinkedChapter(null);
    onEditorTextChange(project.draftText);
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

  async function handleScanEntireBook(): Promise<void> {
    setScanningBook(true);
    try {
      const res = await api.scanBookAiHealth(
        customCliches.length > 0 ? customCliches : undefined,
      );
      if (!isMountedRef.current) return;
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

  async function handleSyncToDraft(): Promise<void> {
    setSyncingDraft(true);
    try {
      const res = await api.updateProject({ draftText: editorText });
      if (!isMountedRef.current) {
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

  function handleAdoptRewritten(): void {
    const nextText = editableRewritten.trim() || rewriteResult?.rewrittenText || '';
    if (!nextText) {
      return;
    }
    onEditorTextChange(nextText);
    onNotify('已采用润色正文并覆盖左侧编辑器', 'success');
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

  const busy = detecting || rewriting;
  const metricCards = activeReport ? buildMetricCards(activeReport.metrics) : [];
  const riskMeta = activeReport ? getRiskMeta(activeReport.riskLevel) : null;
  const wordDeltaPct =
    rewriteResult === null
      ? null
      : typeof rewriteResult.wordCountDeltaPct === 'number'
        ? rewriteResult.wordCountDeltaPct
        : rewriteResult.originalText.replace(/\s+/g, '').length > 0
          ? Math.round(
              ((rewriteResult.rewrittenText.replace(/\s+/g, '').length -
                rewriteResult.originalText.replace(/\s+/g, '').length) /
                rewriteResult.originalText.replace(/\s+/g, '').length) *
                100,
            )
          : 0;

  return (
    <div className="p-6 max-w-[1560px] mx-auto space-y-5">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            一键去 AI 味 & 小说检测实验室
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            六维网文特征量化检测、逐句热力图定位套话与说教，一键分档改写并呈现红绿 Diff 对照。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {chapters.length > 0 && (
            <select
              value={linkedChapterId ?? ''}
              onChange={(e) => handleLoadChapter(e.target.value)}
              aria-label="载入指定章节"
              className="px-3 py-2 rounded-lg text-xs font-medium bg-panel text-slate-200 border border-border focus:outline-none focus:border-cyber/70 max-w-[240px]"
            >
              <option value="">关联章节（载入/写回）…</option>
              {chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  第{ch.chapterNo}章 · {ch.title.replace(/^第\d+章[：:\s]*/, '')}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => void handleScanEntireBook()}
            disabled={scanningBook || chapters.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
          >
            {scanningBook ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ScanSearch className="w-3.5 h-3.5" />
            )}
            全书章节 AI 体检
          </button>
          <button
            type="button"
            onClick={handleLoadProjectDraft}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-panel/80 text-slate-200 border border-border transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-accent" />
            载入项目草稿
          </button>
          <button
            type="button"
            onClick={() => void handleImportTxt()}
            disabled={importingTxt}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-panel/80 text-slate-200 border border-border transition-colors disabled:opacity-50"
          >
            {importingTxt ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyber" />
            ) : (
              <FileUp className="w-3.5 h-3.5 text-cyber" />
            )}
            导入 TXT
          </button>
        </div>
      </div>

      {/* Whole-Book Batch AI Health Scan Panel */}
      {bookScanList && bookScanList.length > 0 && (
        <div className="bg-surface border border-cyber/35 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <ScanSearch className="w-4 h-4 text-cyber" />
              <span className="font-semibold text-slate-100">
                全书章节 AI 味健康度总览（共 {bookScanList.length} 章 · 点击任意章节立即载入精修）
              </span>
            </div>
            <button
              type="button"
              onClick={() => setBookScanList(null)}
              className="p-1 rounded text-slate-400 hover:text-slate-100"
              aria-label="关闭全书体检面板"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[210px] overflow-y-auto pr-1">
            {bookScanList.map((row) => {
              const rm = getRiskMeta(row.riskLevel);
              return (
                <button
                  key={row.chapterId}
                  type="button"
                  onClick={() => handleLoadChapter(row.chapterId)}
                  className={`p-3 rounded-xl border text-left transition-all hover:border-cyber/60 space-y-1.5 ${
                    linkedChapterId === row.chapterId
                      ? 'bg-cyber/10 border-cyber/50'
                      : 'bg-panel/70 border-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {row.title}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-mono tabular-nums font-bold border shrink-0 ${rm.badgeClass}`}
                    >
                      {row.charCount > 0 ? `${Math.round(row.overallScore)}分` : '空白'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="truncate">{row.topFlag}</span>
                    <span className="font-mono tabular-nums shrink-0">{row.charCount}字</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Top Action & Strategy Bar */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Intensity Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">去味强度</span>
            <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
              {INTENSITY_OPTIONS.map((opt) => {
                const active = intensity === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    title={opt.hint}
                    onClick={() => setIntensity(opt.value)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                      active
                        ? 'bg-accent text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode Selector */}
          <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
            <button
              type="button"
              onClick={() => setMode('local')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                mode === 'local'
                  ? 'bg-surface text-slate-100 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-accent" />
              本地极速引擎
            </button>
            <button
              type="button"
              onClick={() => setMode('llm')}
              title={!hasLlmConfigured ? '未配置 API Key 时自动回退本地极速引擎' : '使用大模型精修'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                mode === 'llm'
                  ? 'bg-surface text-cyber shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              LLM 深度精修
            </button>
          </div>

          {/* Toggle Switches */}
          <label className="inline-flex items-center gap-2 cursor-pointer select-none px-2.5 py-1.5 rounded-xl bg-panel/70 border border-border text-xs text-slate-200">
            <input
              type="checkbox"
              checked={preserveDialogue}
              onChange={(e) => setPreserveDialogue(e.target.checked)}
              className="sr-only"
            />
            <span
              className={`w-7 h-4 rounded-full transition-colors flex items-center px-0.5 ${
                preserveDialogue ? 'bg-cyber' : 'bg-slate-600'
              }`}
            >
              <span
                className={`w-3 h-3 rounded-full bg-canvas transition-transform ${
                  preserveDialogue ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
            保留对话骨架
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none px-2.5 py-1.5 rounded-xl bg-panel/70 border border-border text-xs text-slate-200">
            <input
              type="checkbox"
              checked={injectCoderMemes}
              onChange={(e) => setInjectCoderMemes(e.target.checked)}
              className="sr-only"
            />
            <span
              className={`w-7 h-4 rounded-full transition-colors flex items-center px-0.5 ${
                injectCoderMemes ? 'bg-accent' : 'bg-slate-600'
              }`}
            >
              <span
                className={`w-3 h-3 rounded-full bg-canvas transition-transform ${
                  injectCoderMemes ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
            注入程序员玩梗
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none px-2.5 py-1.5 rounded-xl bg-panel/70 border border-border text-xs text-slate-200">
            <input
              type="checkbox"
              checked={chunkLongText}
              onChange={(e) => setChunkLongText(e.target.checked)}
              className="sr-only"
            />
            <span
              className={`w-7 h-4 rounded-full transition-colors flex items-center px-0.5 ${
                chunkLongText ? 'bg-emerald-400' : 'bg-slate-600'
              }`}
            >
              <span
                className={`w-3 h-3 rounded-full bg-canvas transition-transform ${
                  chunkLongText ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
            长文自动分段
          </label>
        </div>

        {/* Genre Profile + Custom Cliche Blacklist Strip */}
        <div className="w-full pt-3 border-t border-border/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">题材语感：</span>
            {DEAI_GENRE_PROFILES.map((profile) => {
              const active = genreProfile === profile.value;
              return (
                <button
                  key={profile.value}
                  type="button"
                  title={profile.hint}
                  onClick={() => setGenreProfile(profile.value)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                    active
                      ? 'bg-cyber/15 text-cyber border-cyber/50 font-semibold'
                      : 'bg-panel text-slate-400 border-border hover:text-slate-200'
                  }`}
                >
                  {profile.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400">自定义违禁词：</span>
            {customCliches.map((word) => (
              <span
                key={word}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-rose-500/15 text-rose-200 border border-rose-500/35"
              >
                {word}
                <button
                  type="button"
                  onClick={() => handleRemoveCustomCliche(word)}
                  aria-label={`删除违禁词 ${word}`}
                  className="hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <div className="inline-flex items-center gap-1">
              <input
                type="text"
                value={customClicheInput}
                onChange={(e) => setCustomClicheInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomCliche();
                  }
                }}
                placeholder="输入套话回车添加…"
                className="w-[140px] px-2.5 py-1 rounded-lg bg-panel border border-border text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
              />
              <button
                type="button"
                onClick={() => handleAddCustomCliche()}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] bg-panel hover:bg-canvas text-slate-300 border border-border"
              >
                <Plus className="w-3 h-3" />
                添加
              </button>
            </div>
            {PRESET_CUSTOM_CLICHES.filter((w) => !customCliches.includes(w))
              .slice(0, 3)
              .map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAddCustomCliche(preset)}
                  className="px-1.5 py-0.5 rounded text-[10px] bg-panel/60 hover:bg-panel text-slate-400 border border-border/70"
                >
                  +{preset}
                </button>
              ))}
          </div>
        </div>

        {/* Primary Action CTAs */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleDetect()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
          >
            {detecting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ScanSearch className="w-4 h-4" />
            )}
            检测 AI 味
          </button>

          <button
            type="button"
            onClick={() => void handleRewrite()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-all disabled:opacity-50"
          >
            {rewriting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Wand2 className="w-4 h-4" />
            )}
            {rewriting ? '正在去除 AI 味…' : '一键去除 AI 味'}
          </button>
        </div>
      </div>

      {/* Dual-Pane Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left Pane: Novel Editor */}
        <section className="xl:col-span-5 bg-surface border border-border rounded-2xl flex flex-col overflow-hidden min-h-[580px]">
          <div className="px-4 py-3 border-b border-border/80 flex items-center justify-between gap-2 bg-panel/40">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyber" />
              <span className="text-xs font-semibold text-slate-200">待检测 / 润色正文</span>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-400">
              <span>{charCount.toLocaleString()} 字</span>
              <span>约 {sentenceEstimate} 句</span>
            </div>
          </div>

          {charCount > LARGE_TEXT_THRESHOLD && (
            <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/25 flex items-center gap-2 text-xs text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>当前正文超过 10,000 字，建议按单章分段处理以获得最佳精修质量。</span>
            </div>
          )}

          <textarea
            value={editorText}
            onChange={(e) => onEditorTextChange(e.target.value)}
            placeholder="在此粘贴或撰写需要检测与去除 AI 味的小说正文…"
            className="flex-1 w-full p-4 bg-canvas/50 text-sm leading-7 text-slate-100 placeholder:text-slate-500 focus:outline-none resize-none font-sans"
          />

          <div className="px-4 py-3 border-t border-border/80 bg-panel/40 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {mode === 'llm' && !hasLlmConfigured
                ? '未配置 LLM 密钥，将自动使用本地规则引擎'
                : '默认预载高 AI 味示例草稿，可直接一键体验'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSyncToDraft()}
                disabled={syncingDraft}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
              >
                {syncingDraft ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-accent" />
                )}
                同步到项目草稿
              </button>
              <button
                type="button"
                onClick={() => void handleExportText(editorText, '正文')}
                disabled={exporting || !editorText.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-cyber" />
                导出正文
              </button>
            </div>
          </div>
        </section>

        {/* Right Pane: Diagnostics Dashboard + Sub-tabs */}
        <section className="xl:col-span-7 bg-surface border border-border rounded-2xl p-5 flex flex-col gap-5 min-h-[580px]">
          {errorMsg && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => void (rewriteResult ? handleRewrite() : handleDetect())}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-medium shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                重试
              </button>
            </div>
          )}

          {rewriteResult?.warning && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{rewriteResult.warning}</span>
            </div>
          )}

          {busy && !activeReport ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-cyber" />
              <p className="text-sm">
                {rewriting ? '正在重塑句式并降低 AI 味评分…' : '正在逐句扫描套话、说教与节奏指标…'}
              </p>
            </div>
          ) : !activeReport || !riskMeta ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-16 px-6 rounded-xl border border-dashed border-border bg-panel/25 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-panel border border-border flex items-center justify-center">
                <ScanSearch className="w-6 h-6 text-cyber" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <p className="text-sm font-semibold text-slate-100">等待启动 AI 味诊断与去味引擎</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  左侧已预载一篇典型高 AI 味示例草稿，点击下方即可立即查看 6 维量化体检报告，或直接一键去 AI 味查看红绿 Diff 降分效果。
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleDetect()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40"
                >
                  <ScanSearch className="w-3.5 h-3.5" />
                  立即检测示例稿
                </button>
                <button
                  type="button"
                  onClick={() => void handleRewrite()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  直接一键去 AI 味
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* AI Flavor Diagnostics Dashboard */}
              <div className="p-4 rounded-2xl bg-panel/75 border border-border space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  {/* Overall Score + Risk Pill */}
                  <div className="flex items-center gap-4">
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`text-4xl font-bold font-mono tabular-nums tracking-tight ${riskMeta.scoreClass}`}
                      >
                        {Math.round(activeReport.overallScore)}
                      </span>
                      <span className="text-xs font-mono text-slate-500">/ 100</span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${riskMeta.badgeClass}`}
                        >
                          {activeReport.riskLevel === 'low' ? (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          ) : activeReport.riskLevel === 'medium' ? (
                            <Shield className="w-3.5 h-3.5" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5" />
                          )}
                          {riskMeta.label}
                        </span>
                        {rewriteResult && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] bg-surface text-slate-400 border border-border">
                            {rewriteResult.modeUsed === 'llm' ? 'LLM 精修' : '本地引擎'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono tabular-nums text-slate-400">
                        共分析 {activeReport.charCount} 字 · {activeReport.sentenceCount} 句
                        {typeof activeReport.repetitionScore === 'number' && (
                          <span className="ml-2 text-cyber">
                            结构重复度 {Math.round(activeReport.repetitionScore)}
                          </span>
                        )}
                        {rewriteResult?.chunksProcessed && rewriteResult.chunksProcessed > 1 && (
                          <span className="ml-2 text-emerald-300">
                            分 {rewriteResult.chunksProcessed} 段精修
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Score Delta Badge when rewrite completed */}
                  {rewriteResult && (
                    <div className="flex flex-col items-end gap-1">
                      <div
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono tabular-nums text-sm font-bold ${
                          rewriteResult.scoreDelta < 0
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                            : rewriteResult.scoreDelta > 0
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                              : 'bg-surface text-slate-300 border-border'
                        }`}
                      >
                        <span className="text-slate-400">
                          {Math.round(rewriteResult.beforeReport.overallScore)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                        <span
                          className={
                            rewriteResult.scoreDelta <= 0 ? 'text-emerald-300' : 'text-amber-300'
                          }
                        >
                          {Math.round(rewriteResult.afterReport.overallScore)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded-md ${
                            rewriteResult.scoreDelta < 0
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : rewriteResult.scoreDelta > 0
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-panel text-slate-300'
                          }`}
                        >
                          {rewriteResult.scoreDelta < 0 && (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          {rewriteResult.scoreDelta < 0
                            ? `↓ ${Math.abs(Math.round(rewriteResult.scoreDelta))} 分`
                            : rewriteResult.scoreDelta > 0
                              ? `↑ +${Math.round(rewriteResult.scoreDelta)} 分`
                              : '持平 0 分'}
                        </span>
                      </div>
                      {wordDeltaPct !== null && (
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          字数波动 {wordDeltaPct > 0 ? `+${wordDeltaPct}%` : `${wordDeltaPct}%`}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* 6-Metric Mini Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {metricCards.map((item) => {
                    const widthPct = Math.max(0, Math.min(100, item.value));
                    return (
                      <div
                        key={item.key}
                        className="p-2.5 rounded-xl bg-surface/90 border border-border/80 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300 font-medium">{item.label}</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-100">
                            {item.value}
                            {item.unit}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-canvas overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${item.barClass}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <span className="block text-[10px] text-slate-500">{item.subLabel}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Top Flags */}
                {activeReport.topFlags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs text-slate-400 mr-1">主要特征标记：</span>
                    {activeReport.topFlags.map((flag) => (
                      <span
                        key={flag}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-200 border border-amber-500/30"
                      >
                        {flag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Sub-Tabs Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
                <div className="flex items-center gap-2">
                  {(
                    [
                      { id: 'heatmap', label: `热力图逐句检测 (${activeReport.sentences.length})` },
                      { id: 'diff', label: '前后 Diff 对比' },
                      { id: 'result', label: '润色后正文' },
                    ] as const
                  ).map((tab) => {
                    const active = activeSubTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveSubTab(tab.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                          active
                            ? 'bg-accent text-white shadow-sm'
                            : 'bg-panel text-slate-400 hover:text-slate-100 border border-border'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleExportReport()}
                    disabled={exporting}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
                  >
                    <Download className="w-3 h-3 text-cyber" />
                    导出检测报告 (.md)
                  </button>
                  {activeSubTab === 'heatmap' && rewriteResult && (
                    <div className="inline-flex items-center p-0.5 rounded-lg bg-panel border border-border text-[11px]">
                      <button
                        type="button"
                        onClick={() => setHeatmapSource('after')}
                        className={`px-2 py-1 rounded-md font-medium ${
                          heatmapSource === 'after' ? 'bg-surface text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        润色后 ({Math.round(rewriteResult.afterReport.overallScore)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeatmapSource('before')}
                        className={`px-2 py-1 rounded-md font-medium ${
                          heatmapSource === 'before' ? 'bg-surface text-rose-300' : 'text-slate-400'
                        }`}
                      >
                        润色前 ({Math.round(rewriteResult.beforeReport.overallScore)})
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Sub-tab 1: Sentence Heatmap */}
              {activeSubTab === 'heatmap' && (
                <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
                  {activeReport.sentences.map((issue) => {
                    const issueRisk = getRiskMeta(issue.level);
                    return (
                      <div
                        key={`${issue.index}-${issue.text.slice(0, 12)}`}
                        className={`p-3.5 rounded-xl border space-y-2 ${getSentenceCardClass(
                          issue.level
                        )}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm text-slate-100 leading-relaxed flex-1">
                            <span className="inline-block mr-2 font-mono tabular-nums text-[11px] text-slate-400">
                              #{issue.index + 1}
                            </span>
                            {issue.text}
                          </p>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-semibold border shrink-0 ${issueRisk.badgeClass}`}
                          >
                            {Math.round(issue.riskScore)} 分
                          </span>
                        </div>

                        {(issue.matchedCliches.length > 0 || issue.reasons.length > 0) && (
                          <div className="flex flex-wrap gap-1.5">
                            {issue.matchedCliches.map((cliche) => (
                              <span
                                key={`${issue.index}-cliche-${cliche}`}
                                className="px-2 py-0.5 rounded text-[11px] bg-rose-500/20 text-rose-200 border border-rose-500/35"
                              >
                                套话：{cliche}
                              </span>
                            ))}
                            {issue.reasons.map((reason) => (
                              <span
                                key={`${issue.index}-reason-${reason}`}
                                className="px-2 py-0.5 rounded text-[11px] bg-surface/80 text-slate-300 border border-border"
                              >
                                {reason}
                              </span>
                            ))}
                          </div>
                        )}

                        {issue.suggestion && (
                          <p className="text-xs text-sky-200/90 bg-canvas/60 px-2.5 py-1.5 rounded-lg border border-border/60">
                            <span className="text-cyber font-semibold">改写建议：</span>
                            {issue.suggestion}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Sub-tab 2: Before/After Diff */}
              {activeSubTab === 'diff' && (
                <div className="space-y-3.5">
                  {!rewriteResult ? (
                    <div className="py-12 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
                      <p className="text-xs text-slate-400">
                        当前仅执行了检测，尚未生成改写 Diff 对照。
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleRewrite()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        立即一键去除 AI 味
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs text-slate-400">应用规则：</span>
                          {rewriteResult.appliedRules.map((rule) => (
                            <span
                              key={rule}
                              className="px-2 py-0.5 rounded-md text-[11px] bg-cyber/15 text-cyber border border-cyber/30"
                            >
                              {rule}
                            </span>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={handleAdoptRewritten}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          采用润色正文
                        </button>
                      </div>

                      <div className="rounded-xl border border-border bg-canvas overflow-hidden max-h-[370px] overflow-y-auto divide-y divide-border/40 font-sans text-xs leading-6">
                        {rewriteResult.diff.map((line, idx) => {
                          if (line.type === 'removed') {
                            return (
                              <div
                                key={`diff-${idx}`}
                                className="flex items-start gap-2.5 px-3.5 py-2 bg-rose-500/10 text-rose-200 border-l-2 border-rose-500"
                              >
                                <span className="font-mono font-bold text-rose-400 select-none shrink-0">
                                  -
                                </span>
                                <span className="whitespace-pre-wrap break-words line-through decoration-rose-400/50">
                                  {line.text}
                                </span>
                              </div>
                            );
                          }
                          if (line.type === 'added') {
                            return (
                              <div
                                key={`diff-${idx}`}
                                className="flex items-start gap-2.5 px-3.5 py-2 bg-emerald-500/10 text-emerald-100 border-l-2 border-emerald-400"
                              >
                                <span className="font-mono font-bold text-emerald-400 select-none shrink-0">
                                  +
                                </span>
                                <span className="whitespace-pre-wrap break-words">{line.text}</span>
                              </div>
                            );
                          }
                          return (
                            <div
                              key={`diff-${idx}`}
                              className="flex items-start gap-2.5 px-3.5 py-2 text-slate-400 border-l-2 border-transparent"
                            >
                              <span className="font-mono text-slate-600 select-none shrink-0">
                                &nbsp;
                              </span>
                              <span className="whitespace-pre-wrap break-words">{line.text}</span>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Sub-tab 3: Rewritten Clean Result */}
              {activeSubTab === 'result' && (
                <div className="space-y-3">
                  {!rewriteResult ? (
                    <div className="py-12 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
                      <p className="text-xs text-slate-400">
                        点击上方「一键去除 AI 味」后，润色正文将展示在此处。
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleRewrite()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        开始去 AI 味润色
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-mono tabular-nums text-slate-400">
                          润色稿字数：{editableRewritten.length} 字（支持微调后导出或覆盖左侧）
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopyRewritten()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border"
                          >
                            {copiedRewritten ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            复制到剪贴板
                          </button>
                          <button
                            type="button"
                            onClick={handleAdoptRewritten}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40"
                          >
                            <Check className="w-3.5 h-3.5" />
                            覆盖左侧正文
                          </button>
                          {linkedChapter && (
                            <button
                              type="button"
                              onClick={() => void handleWriteBackChapter(editableRewritten)}
                              disabled={writingBack}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyber/20 hover:bg-cyber/30 text-cyber border border-cyber/45 disabled:opacity-50"
                            >
                              {writingBack ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                              写回第 {linkedChapter.chapterNo} 章
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleExportText(editableRewritten, '去AI味润色稿')}
                            disabled={exporting}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-accent/90 hover:bg-accent text-white"
                          >
                            <Download className="w-3.5 h-3.5" />
                            导出润色稿
                          </button>
                        </div>
                      </div>

                      <textarea
                        value={editableRewritten}
                        onChange={(e) => setEditableRewritten(e.target.value)}
                        rows={13}
                        className="w-full p-4 rounded-xl bg-canvas border border-border text-sm leading-7 text-slate-100 focus:outline-none focus:border-cyber/60 resize-y"
                      />
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
