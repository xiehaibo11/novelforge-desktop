import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactElement } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookMarked,
  Check,
  CheckSquare,
  Copy,
  Cpu,
  Dices,
  Download,
  Flame,
  GitMerge,
  History,
  Layers,
  Loader2,
  MessageSquareQuote,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  UserCheck,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  AVAILABLE_STYLE_TAGS,
  DEFAULT_FUSION_WEIGHTS,
  FUSION_GENRE_OPTIONS,
} from '@shared/constants';
import type { DesktopApi } from '@shared/ipc';
import type {
  DeconstructedBook,
  FusionBlueprint,
  FusionElementMapping,
  FusionGenreFocus,
  FusionWeights,
  NovelProject,
  TitleIdea,
  TitleUniquenessReport,
} from '@shared/types';
import { TitleUniquenessBadge } from './TitleUniquenessBadge';
import { FusionCompanionModal } from './FusionCompanionModal';

export interface FusionStudioViewProps {
  api: DesktopApi;
  project: NovelProject;
  deconstructedBooks: DeconstructedBook[];
  fusionHistory: FusionBlueprint[];
  hasLlmConfigured: boolean;
  preselectedBookIds?: string[] | null;
  onPreselectedBookIdsConsumed?: () => void;
  onBookDeconstructed?: (book: DeconstructedBook) => void;
  onRemoveBook: (id: string) => Promise<void>;
  onBlueprintGenerated: (blueprint: FusionBlueprint) => void;
  onBlueprintUpdated: (blueprint: FusionBlueprint) => void;
  onApplyTitle: (title: string) => Promise<void>;
  onSendToDeAi: (openingSample: string) => void;
  onNavigateToFanqie: () => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

type BlueprintSubTab = 'overview' | 'chapters' | 'opening';

interface SliderMeta {
  key: keyof FusionWeights;
  label: string;
  desc: string;
  accentClass: string;
}

const WEIGHT_SLIDERS: ReadonlyArray<SliderMeta> = [
  {
    key: 'worldBuilding',
    label: '世界观权重',
    desc: '规则体系、底层设定与跨界冲突',
    accentClass: 'studio-slider studio-slider-cyber',
  },
  {
    key: 'goldenFinger',
    label: '金手指权重',
    desc: '硬核外挂机制、升级闭环与降维打击',
    accentClass: 'studio-slider',
  },
  {
    key: 'pacingAndCoolPoints',
    label: '节奏爽点权重',
    desc: '黄金三章勾子、打脸节奏与情绪拉扯',
    accentClass: 'studio-slider',
  },
  {
    key: 'comedyAndMemes',
    label: '风格张力与对话权重',
    desc: '情绪拉扯、对话节奏、反差感或独特文风密度',
    accentClass: 'studio-slider studio-slider-cyber',
  },
];

const QUICK_FREE_STYLES: readonly string[] = [
  '悬疑暗黑',
  '热血燃向',
  '轻松日常',
  '智斗反转',
  '权谋正剧',
  '商战神豪',
  '治愈种田',
  '搞笑',
  '甜宠拉扯',
  '无限流',
  '群像',
];

function formatBlueprintTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatBlueprintMarkdown(bp: FusionBlueprint, projectTitle: string): string {
  const titlesSection = bp.recommendedTitles
    .map(
      (item, idx) =>
        `${idx + 1}. **${item.title}**（吸睛度 ${item.hookScore}/100 · ${item.angle}）— ${item.reason}`
    )
    .join('\n');

  const chaptersSection = bp.goldenThreeChapters
    .map(
      (ch) =>
        [
          `### 第 ${ch.chapterNo} 章：${ch.title}`,
          `- **开篇钩子**：${ch.hook}`,
          `- **核心冲突**：${ch.conflict}`,
          `- **章节爽点**：${ch.payoff}`,
          `- **爆梗台词**：${ch.memeLine}`,
        ].join('\n')
    )
    .join('\n\n');

  const dialogueSection = bp.dialogueStyleGuide.map((line) => `- ${line}`).join('\n');

  const matrixSection =
    bp.fusionMatrix && bp.fusionMatrix.length > 0
      ? [
          '## 四维融书基因映射矩阵',
          ...bp.fusionMatrix.map(
            (row) => `- **${row.dimension}**（权重 ${row.weight}%）← ${row.sourceTitle}：${row.extractedTrait}`,
          ),
        ].join('\n')
      : '';

  return [
    `# 融书创作蓝图 · ${projectTitle}`,
    '',
    `- **生成模式**：${bp.mode === 'llm' ? 'LLM 深度融书' : '本地融书引擎'}`,
    ...(bp.genreApplied ? [`- **应用题材**：${bp.genreApplied}`] : []),
    `- **融合源书**：${bp.sourceBookTitles.join(' + ')}`,
    `- **生成时间**：${bp.createdAt}`,
    '',
    ...(matrixSection ? [matrixSection, ''] : []),
    '## 一句话核心卖点 (Logline)',
    bp.logline,
    '',
    '## 推荐爆款书名',
    titlesSection,
    '',
    '## 世界观规则',
    bp.worldRule,
    '',
    '## 硬核金手指设计',
    bp.goldenFinger,
    '',
    '## 主角人设卡',
    bp.protagonistCard,
    '',
    '## 对话玩梗与节奏指南',
    dialogueSection,
    '',
    `## 分章细纲（共 ${bp.goldenThreeChapters.length} 章）`,
    chaptersSection,
    '',
    '## 试写开篇',
    bp.openingSample,
    '',
  ].join('\n');
}

export function FusionStudioView({
  api,
  project,
  deconstructedBooks,
  fusionHistory,
  hasLlmConfigured,
  preselectedBookIds,
  onPreselectedBookIdsConsumed,
  onBookDeconstructed,
  onRemoveBook,
  onBlueprintGenerated,
  onBlueprintUpdated,
  onApplyTitle,
  onSendToDeAi,
  onNavigateToFanqie,
  onNotify,
}: FusionStudioViewProps): ReactElement {
  const isMountedRef = useRef<boolean>(true);
  const autoCheckedBpIdsRef = useRef<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    deconstructedBooks.slice(0, 3).map((book) => book.id)
  );
  const [weights, setWeights] = useState<FusionWeights>({ ...DEFAULT_FUSION_WEIGHTS });
  const [genreFocus, setGenreFocus] = useState<FusionGenreFocus>('auto');
  const [chapterCount, setChapterCount] = useState<number>(3);
  const [elementMapping, setElementMapping] = useState<FusionElementMapping>({});
  const [sourceDrivenOnly, setSourceDrivenOnly] = useState<boolean>(true);
  const [fusionStyles, setFusionStyles] = useState<string[]>([]);
  const [styleInput, setStyleInput] = useState<string>('');
  const [useLlm, setUseLlm] = useState<boolean>(false);

  const [generating, setGenerating] = useState<boolean>(false);
  const [fusionError, setFusionError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [activeBlueprintId, setActiveBlueprintId] = useState<string | null>(
    fusionHistory[0]?.id ?? null
  );
  const [subTab, setSubTab] = useState<BlueprintSubTab>('overview');
  const [applyingTitleId, setApplyingTitleId] = useState<string | null>(null);
  const [exportingMd, setExportingMd] = useState<boolean>(false);
  const [copiedOpening, setCopiedOpening] = useState<boolean>(false);

  // Full-web title uniqueness check & auto-dedup state
  const [titleReports, setTitleReports] = useState<Record<string, TitleUniquenessReport>>({});
  const [checkingTitles, setCheckingTitles] = useState<boolean>(false);
  const [replacingTitleId, setReplacingTitleId] = useState<string | null>(null);
  const [batchReplacing, setBatchReplacing] = useState<boolean>(false);
  const [customCheckInput, setCustomCheckInput] = useState<string>('');
  const [customCheckLoading, setCustomCheckLoading] = useState<boolean>(false);
  const [customCheckReport, setCustomCheckReport] = useState<TitleUniquenessReport | null>(null);
  const [companionSeedDecon, setCompanionSeedDecon] = useState<DeconstructedBook | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Keep selectedIds valid when deconstructedBooks list changes
  useEffect(() => {
    const validIds = new Set(deconstructedBooks.map((book) => book.id));
    if (preselectedBookIds && preselectedBookIds.length > 0) {
      const matched = preselectedBookIds.filter((id) => validIds.has(id));
      if (matched.length > 0) {
        setSelectedIds(matched);
        onPreselectedBookIdsConsumed?.();
        return;
      }
    }
    setSelectedIds((prev) => {
      const kept = prev.filter((id) => validIds.has(id));
      if (kept.length === 0 && deconstructedBooks.length > 0) {
        return deconstructedBooks.slice(0, Math.min(3, deconstructedBooks.length)).map((b) => b.id);
      }
      return kept;
    });
  }, [deconstructedBooks, onPreselectedBookIdsConsumed, preselectedBookIds]);

  // Prune stale elementMapping entries when selectedIds changes
  useEffect(() => {
    const selectedSet = new Set(selectedIds);
    setElementMapping((prev) => {
      const next: FusionElementMapping = {
        ...(prev.worldSourceId && selectedSet.has(prev.worldSourceId)
          ? { worldSourceId: prev.worldSourceId }
          : {}),
        ...(prev.goldenFingerSourceId && selectedSet.has(prev.goldenFingerSourceId)
          ? { goldenFingerSourceId: prev.goldenFingerSourceId }
          : {}),
        ...(prev.pacingSourceId && selectedSet.has(prev.pacingSourceId)
          ? { pacingSourceId: prev.pacingSourceId }
          : {}),
        ...(prev.comedySourceId && selectedSet.has(prev.comedySourceId)
          ? { comedySourceId: prev.comedySourceId }
          : {}),
      };
      const same =
        next.worldSourceId === prev.worldSourceId &&
        next.goldenFingerSourceId === prev.goldenFingerSourceId &&
        next.pacingSourceId === prev.pacingSourceId &&
        next.comedySourceId === prev.comedySourceId;
      return same ? prev : next;
    });
  }, [selectedIds]);

  // Ensure activeBlueprintId points to an existing history entry
  useEffect(() => {
    if (fusionHistory.length === 0) {
      setActiveBlueprintId(null);
      return;
    }
    const exists = fusionHistory.some((bp) => bp.id === activeBlueprintId);
    if (!exists) {
      setActiveBlueprintId(fusionHistory[0].id);
    }
  }, [fusionHistory, activeBlueprintId]);

  const activeBlueprint: FusionBlueprint | null =
    fusionHistory.find((bp) => bp.id === activeBlueprintId) ?? fusionHistory[0] ?? null;

  const getReportForIdea = useCallback(
    (idea: TitleIdea): TitleUniquenessReport | undefined =>
      titleReports[idea.title.trim()] ?? idea.uniqueness,
    [titleReports],
  );

  const runBatchTitleCheck = useCallback(
    async (titles: readonly string[], forceRefresh: boolean, silent = false): Promise<void> => {
      const cleaned = titles.map((t) => t.trim()).filter((t) => t.length > 0);
      if (cleaned.length === 0) {
        return;
      }
      setCheckingTitles(true);
      try {
        const res = await api.checkTitlesUniqueness(cleaned, forceRefresh);
        if (!isMountedRef.current) {
          return;
        }
        if (res.ok) {
          setTitleReports((prev) => {
            const next = { ...prev };
            for (const rep of res.data) {
              next[rep.title.trim()] = rep;
            }
            return next;
          });
          if (!silent) {
            const dupCount = res.data.filter((r) => r.status === 'duplicate').length;
            const simCount = res.data.filter((r) => r.status === 'similar').length;
            const uniqCount = res.data.filter((r) => r.status === 'unique').length;
            if (dupCount > 0) {
              onNotify(
                `全网查重完成：发现 ${dupCount} 个重名书名（已拦截）、${simCount} 个疑似撞名，建议一键替换`,
                'error',
              );
            } else if (simCount > 0) {
              onNotify(
                `全网查重完成：${uniqCount} 个全网唯一，${simCount} 个高度相似可按需微调`,
                'info',
              );
            } else {
              onNotify(`全网查重通过：全部 ${uniqCount} 个候选书名均未发现重名！`, 'success');
            }
          }
        } else if (!silent) {
          onNotify(`全网查重失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || silent) {
          return;
        }
        onNotify(err instanceof Error ? err.message : '全网查重异常', 'error');
      } finally {
        if (isMountedRef.current) {
          setCheckingTitles(false);
        }
      }
    },
    [api, onNotify],
  );

  // 自动对未附带查重报告的蓝图书名执行一次后台全网查重
  useEffect(() => {
    if (!activeBlueprint) {
      return;
    }
    const missing = activeBlueprint.recommendedTitles.filter(
      (idea) => !idea.uniqueness && !titleReports[idea.title.trim()],
    );
    if (missing.length === 0 || autoCheckedBpIdsRef.current.has(activeBlueprint.id)) {
      return;
    }
    autoCheckedBpIdsRef.current.add(activeBlueprint.id);
    void runBatchTitleCheck(
      missing.map((m) => m.title),
      false,
      true,
    );
  }, [activeBlueprint, runBatchTitleCheck, titleReports]);

  function handleAddFreeStyle(raw?: string): void {
    const val = (raw ?? styleInput).trim();
    if (!val) {
      return;
    }
    setFusionStyles((prev) => (prev.includes(val) ? prev : [...prev, val]));
    if (raw === undefined) {
      setStyleInput('');
    }
  }

  function handleToggleFreeStyle(tag: string): void {
    setFusionStyles((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  }

  function handleRandomizeFreeStyles(): void {
    const shuffled = [...AVAILABLE_STYLE_TAGS].sort(() => Math.random() - 0.5);
    setFusionStyles(shuffled.slice(0, 2 + Math.floor(Math.random() * 2)));
  }

  function handleStyleInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddFreeStyle();
    }
  }

  async function handleReplaceConflictingTitle(idea: TitleIdea): Promise<void> {
    if (!activeBlueprint) {
      return;
    }
    setReplacingTitleId(idea.id);
    try {
      const res = await api.replaceDuplicateTitle({
        conflictTitle: idea.title,
        sourceIds: selectedIds,
        premise: sourceDrivenOnly ? '' : project.premise,
        styles: fusionStyles,
        avoidTitles: [
          ...deconstructedBooks.map((b) => b.title),
          ...activeBlueprint.recommendedTitles.map((t) => t.title),
        ],
        blueprintId: activeBlueprint.id,
        titleIdeaId: idea.id,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        const nextIdea: TitleIdea = {
          ...res.data.idea,
          id: idea.id,
          uniqueness: res.data.report,
        };
        setTitleReports((prev) => ({
          ...prev,
          [nextIdea.title.trim()]: res.data.report,
        }));
        onBlueprintUpdated({
          ...activeBlueprint,
          recommendedTitles: activeBlueprint.recommendedTitles.map((t) =>
            t.id === idea.id ? nextIdea : t,
          ),
        });
        onNotify(
          `已替换为全网查重通过的新书名：${nextIdea.title}`,
          res.data.report.status === 'unique' ? 'success' : 'info',
        );
      } else {
        onNotify(`自动换名失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      onNotify(err instanceof Error ? err.message : '替换书名异常', 'error');
    } finally {
      if (isMountedRef.current) {
        setReplacingTitleId(null);
      }
    }
  }

  async function handleBatchReplaceConflicts(): Promise<void> {
    if (!activeBlueprint) {
      return;
    }
    const conflicts = activeBlueprint.recommendedTitles.filter((idea) => {
      const rep = getReportForIdea(idea);
      return rep && (rep.status === 'duplicate' || rep.status === 'similar');
    });
    if (conflicts.length === 0) {
      onNotify('当前所有推荐书名均无重名或高危撞名', 'info');
      return;
    }
    setBatchReplacing(true);
    try {
      let currentTitles = [...activeBlueprint.recommendedTitles];
      let replacedCount = 0;
      const avoidPool = new Set<string>([
        ...deconstructedBooks.map((b) => b.title),
        ...currentTitles.map((t) => t.title),
      ]);

      for (const target of conflicts) {
        const res = await api.replaceDuplicateTitle({
          conflictTitle: target.title,
          sourceIds: selectedIds,
          premise: sourceDrivenOnly ? '' : project.premise,
          styles: fusionStyles,
          avoidTitles: Array.from(avoidPool),
          blueprintId: activeBlueprint.id,
          titleIdeaId: target.id,
        });
        if (!isMountedRef.current) {
          return;
        }
        if (res.ok) {
          const nextIdea: TitleIdea = {
            ...res.data.idea,
            id: target.id,
            uniqueness: res.data.report,
          };
          avoidPool.add(nextIdea.title);
          replacedCount += 1;
          currentTitles = currentTitles.map((t) => (t.id === target.id ? nextIdea : t));
          setTitleReports((prev) => ({
            ...prev,
            [nextIdea.title.trim()]: res.data.report,
          }));
        }
      }

      if (replacedCount > 0) {
        onBlueprintUpdated({
          ...activeBlueprint,
          recommendedTitles: currentTitles,
        });
        onNotify(`已自动替换 ${replacedCount} 个冲突书名并通过全网复检`, 'success');
      }
    } finally {
      if (isMountedRef.current) {
        setBatchReplacing(false);
      }
    }
  }

  async function handleCheckCustomTitle(): Promise<void> {
    const trimmed = customCheckInput.trim();
    if (!trimmed) {
      onNotify('请先输入待全网查重的书名', 'error');
      return;
    }
    setCustomCheckLoading(true);
    setCustomCheckReport(null);
    try {
      const res = await api.checkTitlesUniqueness([trimmed], true);
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok && res.data[0]) {
        const rep = res.data[0];
        setCustomCheckReport(rep);
        setTitleReports((prev) => ({ ...prev, [rep.title.trim()]: rep }));
      } else if (!res.ok) {
        onNotify(`查重失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setCustomCheckLoading(false);
      }
    }
  }

  function handleToggleSelect(bookId: string): void {
    setSelectedIds((prev) =>
      prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId]
    );
  }

  function handleToggleSelectAll(): void {
    if (selectedIds.length === deconstructedBooks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(deconstructedBooks.map((book) => book.id));
    }
  }

  function handleWeightChange(key: keyof FusionWeights, value: number): void {
    setWeights((prev) => ({ ...prev, [key]: value }));
  }

  async function handleDeleteBook(id: string): Promise<void> {
    setRemovingId(id);
    try {
      await onRemoveBook(id);
    } finally {
      if (isMountedRef.current) {
        setRemovingId(null);
      }
    }
  }

  async function handleGenerateFusion(): Promise<void> {
    if (selectedIds.length === 0) {
      onNotify('请先在左侧拆书资产库中勾选至少 1 本参考作品', 'error');
      return;
    }

    setGenerating(true);
    setFusionError(null);
    try {
      const res = await api.generateFusion({
        sourceIds: selectedIds,
        projectTitle: sourceDrivenOnly ? '' : project.title,
        premise: sourceDrivenOnly ? '' : project.premise,
        styles: fusionStyles,
        weights,
        useLlm,
        genreFocus,
        chapterCount,
        elementMapping,
        sourceDrivenOnly,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        const nextReports: Record<string, TitleUniquenessReport> = {};
        for (const idea of res.data.recommendedTitles) {
          if (idea.uniqueness) {
            nextReports[idea.title.trim()] = idea.uniqueness;
          }
        }
        setTitleReports((prev) => ({ ...prev, ...nextReports }));
        autoCheckedBpIdsRef.current.add(res.data.id);
        onBlueprintGenerated(res.data);
        setActiveBlueprintId(res.data.id);
        setSubTab('overview');
        const uniqueCount = res.data.recommendedTitles.filter(
          (t) => t.uniqueness?.status === 'unique',
        ).length;
        onNotify(
          `融书蓝图已生成，并完成全网书名查重（${uniqueCount}/${res.data.recommendedTitles.length} 个全网唯一）`,
          'success',
        );
      } else {
        setFusionError(res.error.message);
        onNotify(`融书失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '生成融书蓝图时发生异常';
      setFusionError(message);
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setGenerating(false);
      }
    }
  }

  async function handleApplyRecommendedTitle(id: string, title: string): Promise<void> {
    setApplyingTitleId(id);
    try {
      await onApplyTitle(title);
    } finally {
      if (isMountedRef.current) {
        setApplyingTitleId(null);
      }
    }
  }

  async function handleExportBlueprint(bp: FusionBlueprint): Promise<void> {
    setExportingMd(true);
    try {
      const cleanName = project.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '融书蓝图';
      const res = await api.exportTextFile({
        defaultFileName: `${cleanName}-融书蓝图.md`,
        content: formatBlueprintMarkdown(bp, project.title),
        extension: 'md',
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导出蓝图失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`蓝图已导出：${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '导出蓝图异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setExportingMd(false);
      }
    }
  }

  async function handleCopyOpening(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      if (!isMountedRef.current) {
        return;
      }
      setCopiedOpening(true);
      onNotify('已复制试写开篇到剪贴板', 'info');
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedOpening(false);
        }
      }, 1500);
    } catch {
      onNotify('复制剪贴板失败', 'error');
    }
  }

  return (
    <div className="p-6 max-w-[1520px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-100">拆书与融书工作台</h1>
            <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-cyber/15 text-cyber border border-cyber/30">
              已入库 {deconstructedBooks.length} 本 · 历史蓝图 {fusionHistory.length} 份
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            勾选拆书资产并调配四维基因权重，自动融合产出高粘性世界观、黄金三章细纲与可润色开篇。
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateToFanqie}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-panel/80 text-slate-200 border border-border transition-colors"
        >
          <Radar className="w-4 h-4 text-accent" />
          去番茄雷达抓书
        </button>
      </div>

      {/* Two-Column Workbench: 42% Left / 58% Right */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Column (42%): Deconstructed Assets */}
        <section className="w-full lg:w-[42%] bg-surface border border-border rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/80">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center">
                <Layers className="w-4 h-4 text-accent" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">拆书资产库</h2>
                <p className="text-xs font-mono tabular-nums text-slate-400">
                  已选 {selectedIds.length} / {deconstructedBooks.length} 本参与融书
                </p>
              </div>
            </div>

            {deconstructedBooks.length > 0 && (
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
              >
                {selectedIds.length === deconstructedBooks.length ? '全部取消' : '全选'}
              </button>
            )}
          </div>

          {deconstructedBooks.length === 0 ? (
            <div className="py-14 px-4 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-panel border border-border mx-auto flex items-center justify-center">
                <BookMarked className="w-5 h-5 text-slate-500" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-200">拆书资产库为空</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  先前往「番茄热门雷达」抓取榜单并点击“一键拆书入库”，或导入本地 TXT 样章，即可在此勾选融书。
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateToFanqie}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
              >
                <Radar className="w-3.5 h-3.5" />
                去番茄雷达抓书
              </button>
            </div>
          ) : (
            <div className="space-y-3 max-h-[calc(100vh-250px)] overflow-y-auto pr-1">
              {deconstructedBooks.map((book) => {
                const selected = selectedIds.includes(book.id);
                const isRemoving = removingId === book.id;
                return (
                  <div
                    key={book.id}
                    onClick={() => handleToggleSelect(book.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleToggleSelect(book.id);
                      }
                    }}
                    className={`p-4 rounded-xl border cursor-pointer transition-all space-y-3 ${
                      selected
                        ? 'bg-accent/10 border-accent/60 shadow-sm shadow-accent/10'
                        : 'bg-panel/75 border-border hover:border-slate-600'
                    }`}
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="mt-0.5 shrink-0">
                          {selected ? (
                            <CheckSquare className="w-4 h-4 text-accent" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="text-sm font-semibold text-slate-100 truncate">
                              {book.title}
                            </h3>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                                book.mode === 'llm'
                                  ? 'bg-cyber/15 text-cyber border-cyber/30'
                                  : 'bg-surface text-slate-400 border-border'
                              }`}
                            >
                              {book.mode === 'llm' ? 'LLM' : '本地'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {book.author} · <span className="text-cyber">{book.category}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCompanionSeedDecon(book);
                          }}
                          title="以此书为主书，智能推荐相近高分融书搭档"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-accent hover:bg-accent/15 border border-transparent hover:border-accent/35 transition-colors"
                        >
                          <GitMerge className="w-3.5 h-3.5" />
                          <span>找搭档</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteBook(book.id);
                          }}
                          disabled={isRemoving}
                          title="移出拆书库"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          {isRemoving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Core Hook & Golden Finger */}
                    <div className="space-y-1.5 text-xs">
                      <div className="p-2.5 rounded-lg bg-canvas/70 border border-border/80">
                        <span className="text-accent font-medium">核心钩子：</span>
                        <span className="text-slate-200">{book.coreHook}</span>
                      </div>
                      <p className="text-slate-300 leading-relaxed">
                        <span className="text-cyber font-medium">金手指模式：</span>
                        {book.goldenFingerPattern}
                      </p>
                    </div>

                    {/* Metrics Strip */}
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                      <div className="px-2.5 py-1.5 rounded-lg bg-surface border border-border/80 flex items-center justify-between">
                        <span className="text-slate-400 font-sans">对话占比</span>
                        <span className="text-cyber font-semibold">{Math.round(book.dialogueRatio)}%</span>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-lg bg-surface border border-border/80 flex items-center justify-between">
                        <span className="text-slate-400 font-sans">冲突密度</span>
                        <span className="text-accent font-semibold">{Math.round(book.conflictDensity)}</span>
                      </div>
                    </div>

                    {/* Comedy & Meme Techniques */}
                    {book.comedyAndMemeTechniques.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {book.comedyAndMemeTechniques.map((tech) => (
                          <span
                            key={`${book.id}-${tech}`}
                            className="px-2 py-0.5 rounded-md text-[11px] bg-cyber/10 text-sky-200 border border-cyber/25"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column (58%): Fusion Configurator + Blueprint Viewer */}
        <section className="w-full lg:w-[58%] space-y-5">
          {/* Fusion Configurator Card */}
          <div className="bg-surface border border-border rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/80">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-cyber/15 border border-cyber/30 flex items-center justify-center">
                  <GitMerge className="w-4 h-4 text-cyber" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">多书融合与自由风格配置</h2>
                  <p className="text-xs text-slate-400">
                    {sourceDrivenOnly
                      ? '完全依据已勾选拆书内容与自由风格生成标题和蓝图（不限题材，自动全网查重）'
                      : `结合当前项目设定（${project.title}）与已选拆书融合生成`}
                  </p>
                </div>
              </div>

              {/* Local vs LLM toggle */}
              <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
                <button
                  type="button"
                  onClick={() => setUseLlm(false)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    !useLlm ? 'bg-surface text-slate-100 shadow-sm' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 text-accent" />
                  本地融书
                </button>
                <button
                  type="button"
                  onClick={() => setUseLlm(true)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    useLlm ? 'bg-surface text-cyber shadow-sm' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  LLM 深度融书
                </button>
              </div>
            </div>

            {/* Single-Book Smart Companion Recommender Banner */}
            {selectedIds.length === 1 && (() => {
              const soloBook = deconstructedBooks.find((b) => b.id === selectedIds[0]);
              if (!soloBook) return null;
              return (
                <div className="p-3.5 rounded-xl bg-accent/10 border border-accent/35 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="text-xs font-semibold text-accent flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      当前仅勾选了单书《{soloBook.title.replace(/^《|》$/g, '')}》
                    </div>
                    <p className="text-[11px] text-slate-400">
                      可一键智能检索同赛道/卖点互补的热门高分书目，勾选相近搭档后再融书效果更佳。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCompanionSeedDecon(soloBook)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white shrink-0 transition-colors"
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    推荐相近融书搭档
                  </button>
                </div>
              );
            })()}

            {/* Source-driven toggle + Open-ended Style Selector */}
            <div className="space-y-3 p-3.5 rounded-xl bg-panel/60 border border-border">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border/70">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={sourceDrivenOnly}
                    onChange={(e) => setSourceDrivenOnly(e.target.checked)}
                    className="rounded border-border accent-accent"
                  />
                  <span>完全按所选拆书内容生成标题与大纲（不套用旧项目/程序员模板）</span>
                </label>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                  <ShieldCheck className="w-3 h-3" />
                  生成后自动全网查重
                </span>
              </div>

              {/* Open-ended Free Style Picker */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    自由风格（随意输入或留空不限范围）
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleRandomizeFreeStyles}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-surface hover:bg-canvas text-cyber border border-cyber/35 transition-colors"
                    >
                      <Dices className="w-3 h-3" />
                      随机混搭
                    </button>
                    {fusionStyles.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setFusionStyles([])}
                        className="px-2 py-0.5 rounded-md text-[11px] bg-surface hover:bg-canvas text-slate-400 border border-border transition-colors"
                      >
                        清空（完全不限）
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={styleInput}
                    onChange={(e) => setStyleInput(e.target.value)}
                    onKeyDown={handleStyleInputKeyDown}
                    placeholder="输入任意想要的风格按回车（如：暗黑悬疑、治愈日常、热血商战、蒸汽朋克…留空则完全随拆书自由发挥）"
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-surface border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddFreeStyle()}
                    disabled={!styleInput.trim()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-panel hover:bg-canvas text-slate-200 border border-border disabled:opacity-45 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    添加
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {fusionStyles.length === 0 && (
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-accent/15 text-accent border border-accent/40">
                      当前：不限风格 · 随拆书内容自由生成
                    </span>
                  )}
                  {fusionStyles.map((tag) => (
                    <button
                      key={`active-style-${tag}`}
                      type="button"
                      onClick={() => handleToggleFreeStyle(tag)}
                      title="点击移除该风格"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-accent text-white"
                    >
                      <span>{tag}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                  {QUICK_FREE_STYLES.filter((tag) => !fusionStyles.includes(tag)).map((tag) => (
                    <button
                      key={`preset-style-${tag}`}
                      type="button"
                      onClick={() => handleToggleFreeStyle(tag)}
                      className="px-2 py-0.5 rounded-md text-[11px] bg-surface text-slate-400 border border-border hover:text-slate-100 hover:border-slate-500 transition-colors"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70">
                <span className="text-xs font-semibold text-slate-200">题材方向与细纲规模</span>
                <div className="inline-flex items-center p-0.5 rounded-lg bg-surface border border-border text-[11px]">
                  {[3, 5, 10].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setChapterCount(cnt)}
                      className={`px-2.5 py-1 rounded-md font-mono tabular-nums font-medium transition-colors ${
                        chapterCount === cnt
                          ? 'bg-accent text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {cnt === 3 ? '黄金3章' : cnt === 5 ? '前5章' : '前10章卷纲'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {FUSION_GENRE_OPTIONS.map((opt) => {
                  const active = genreFocus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      title={opt.desc}
                      onClick={() => setGenreFocus(opt.value)}
                      className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                        active
                          ? 'bg-cyber/15 text-cyber border-cyber/50 font-semibold'
                          : 'bg-surface text-slate-400 border-border hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Per-dimension source gene mapping when >= 2 books selected */}
              {selectedIds.length >= 2 && (
                <div className="pt-2.5 border-t border-border/70 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      { key: 'worldSourceId', label: '世界观优先取自' },
                      { key: 'goldenFingerSourceId', label: '金手指优先取自' },
                      { key: 'pacingSourceId', label: '节奏爽点优先取自' },
                      { key: 'comedySourceId', label: '人设玩梗优先取自' },
                    ] as const
                  ).map((slot) => {
                    const selectedPool = deconstructedBooks.filter((b) => selectedIds.includes(b.id));
                    return (
                      <label key={slot.key} className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span className="shrink-0">{slot.label}</span>
                        <select
                          value={elementMapping[slot.key] ?? ''}
                          onChange={(e) =>
                            setElementMapping((prev) => ({
                              ...prev,
                              [slot.key]: e.target.value || undefined,
                            }))
                          }
                          className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-surface border border-border text-xs text-slate-200 focus:outline-none focus:border-cyber/60"
                        >
                          <option value="">自动均衡轮转</option>
                          {selectedPool.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4 Range Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {WEIGHT_SLIDERS.map((slider) => {
                const value = weights[slider.key];
                return (
                  <div
                    key={slider.key}
                    className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor={`slider-${slider.key}`}
                        className="text-xs font-semibold text-slate-200"
                      >
                        {slider.label}
                      </label>
                      <span className="text-xs font-mono tabular-nums font-bold text-accent">
                        {value}%
                      </span>
                    </div>
                    <input
                      id={`slider-${slider.key}`}
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={value}
                      onChange={(e) => handleWeightChange(slider.key, Number(e.target.value))}
                      className={`w-full ${slider.accentClass}`}
                    />
                    <p className="text-[11px] text-slate-400">{slider.desc}</p>
                  </div>
                );
              })}
            </div>

            {/* Generate CTA Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-400">
                {useLlm && !hasLlmConfigured ? (
                  <span className="text-amber-300">
                    提示：尚未配置 LLM API Key，将自动回退本地融书引擎
                  </span>
                ) : selectedIds.length === 0 ? (
                  <span className="text-amber-300">请在左侧至少勾选 1 本已拆书目</span>
                ) : (
                  <span>
                    已就绪：将融合{' '}
                    <strong className="font-mono tabular-nums text-slate-200">
                      {selectedIds.length}
                    </strong>{' '}
                    本参考书的爆款结构基因
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleGenerateFusion()}
                disabled={generating || selectedIds.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-all disabled:opacity-50"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {generating ? '正在融书推演蓝图…' : '一键融书生成蓝图'}
              </button>
            </div>

            {fusionError && (
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{fusionError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleGenerateFusion()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-medium shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  重试
                </button>
              </div>
            )}
          </div>

          {/* Blueprint Preview Card */}
          <div className="bg-surface border border-border rounded-2xl p-5 space-y-5">
            {generating && !activeBlueprint ? (
              <div className="py-14 flex flex-col items-center justify-center gap-3 text-slate-400">
                <Loader2 className="w-7 h-7 animate-spin text-accent" />
                <p className="text-sm">正在重组世界观规则、黄金三章冲突与试写开篇…</p>
              </div>
            ) : !activeBlueprint ? (
              <div className="py-14 px-6 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-2.5">
                <div className="w-11 h-11 rounded-2xl bg-panel border border-border mx-auto flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-cyber" />
                </div>
                <p className="text-sm font-medium text-slate-200">尚未生成融书蓝图</p>
                <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                  勾选左侧拆书库作品并调整上方四维权重，点击「一键融书生成蓝图」，即可获得爆款书名候选、硬核设定、黄金三章细纲以及可直接去 AI 味的试写开篇。
                </p>
              </div>
            ) : (
              <>
                {/* Blueprint Top Meta + History Selector */}
                <div className="space-y-3 pb-4 border-b border-border/80">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          activeBlueprint.mode === 'llm'
                            ? 'bg-cyber/15 text-cyber border-cyber/30'
                            : 'bg-accent/15 text-accent border-accent/30'
                        }`}
                      >
                        {activeBlueprint.mode === 'llm' ? 'LLM 深度蓝图' : '本地融书蓝图'}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        {formatBlueprintTime(activeBlueprint.createdAt)}
                      </span>
                      {activeBlueprint.genreApplied && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-panel text-cyber border border-cyber/30">
                          {FUSION_GENRE_OPTIONS.find((g) => g.value === activeBlueprint.genreApplied)
                            ?.label ?? activeBlueprint.genreApplied}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSendToDeAi(activeBlueprint.openingSample)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent/15 hover:bg-accent/25 text-orange-200 border border-accent/40 transition-colors"
                      >
                        <Wand2 className="w-3.5 h-3.5 text-accent" />
                        送到去AI味实验室
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExportBlueprint(activeBlueprint)}
                        disabled={exportingMd}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
                      >
                        {exportingMd ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5 text-cyber" />
                        )}
                        导出蓝图 (.md)
                      </button>
                    </div>
                  </div>

                  {/* Historical Blueprints Selector when > 1 */}
                  {fusionHistory.length > 1 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400 shrink-0">
                        <History className="w-3.5 h-3.5" />
                        历史蓝图：
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {fusionHistory.map((item, idx) => {
                          const isSelected = item.id === activeBlueprint.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setActiveBlueprintId(item.id)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums border transition-colors ${
                                isSelected
                                  ? 'bg-cyber/15 text-cyber border-cyber/40'
                                  : 'bg-panel text-slate-400 border-border hover:text-slate-200'
                              }`}
                            >
                              #{fusionHistory.length - idx} · {formatBlueprintTime(item.createdAt)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Source Books Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-slate-500">融合源书：</span>
                    {activeBlueprint.sourceBookTitles.map((srcTitle) => (
                      <span
                        key={`${activeBlueprint.id}-${srcTitle}`}
                        className="px-2 py-0.5 rounded-md bg-panel text-slate-300 border border-border/80"
                      >
                        《{srcTitle.replace(/^《|》$/g, '').trim() || srcTitle}》
                      </span>
                    ))}
                  </div>

                  {activeBlueprint.warning && (
                    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>{activeBlueprint.warning}</span>
                    </div>
                  )}
                </div>

                {/* Blueprint Sub-Tabs */}
                <div className="flex items-center gap-2 border-b border-border/80 pb-3">
                  {(
                    [
                      { id: 'overview', label: '推荐标题与核心设定' },
                      {
                        id: 'chapters',
                        label: `分章细纲 (${activeBlueprint.goldenThreeChapters.length}章)`,
                      },
                      { id: 'opening', label: '试写开篇' },
                    ] as const
                  ).map((tab) => {
                    const active = subTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSubTab(tab.id)}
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

                {/* Sub-tab 1: Recommended Titles & Core World/Golden Finger/Protagonist/Dialogue */}
                {subTab === 'overview' && (
                  <div className="space-y-5">
                    {/* Recommended Titles + Full-Web Uniqueness Checker */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <Flame className="w-3.5 h-3.5 text-accent" />
                            推荐融书书名（全网查重防重复）
                          </h3>
                          {(() => {
                            const reports = activeBlueprint.recommendedTitles
                              .map((idea) => getReportForIdea(idea))
                              .filter((r): r is TitleUniquenessReport => Boolean(r));
                            if (reports.length === 0) return null;
                            const uniq = reports.filter((r) => r.status === 'unique').length;
                            const sim = reports.filter((r) => r.status === 'similar').length;
                            const dup = reports.filter((r) => r.status === 'duplicate').length;
                            return (
                              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                                <span className="text-emerald-300 font-semibold">{uniq} 唯一</span>
                                {sim > 0 && (
                                  <span className="text-amber-300 font-semibold ml-1.5">{sim} 相似</span>
                                )}
                                {dup > 0 && (
                                  <span className="text-rose-300 font-semibold ml-1.5">{dup} 重名</span>
                                )}
                              </span>
                            );
                          })()}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {activeBlueprint.recommendedTitles.some((idea) => {
                            const rep = getReportForIdea(idea);
                            return rep && (rep.status === 'duplicate' || rep.status === 'similar');
                          }) && (
                            <button
                              type="button"
                              onClick={() => void handleBatchReplaceConflicts()}
                              disabled={batchReplacing || checkingTitles}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 transition-colors disabled:opacity-50"
                            >
                              {batchReplacing ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <RefreshCw className="w-3 h-3" />
                              )}
                              一键替换冲突书名
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              void runBatchTitleCheck(
                                activeBlueprint.recommendedTitles.map((t) => t.title),
                                true,
                              )
                            }
                            disabled={checkingTitles}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-cyber border border-cyber/35 transition-colors disabled:opacity-50"
                          >
                            {checkingTitles ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <ShieldCheck className="w-3 h-3" />
                            )}
                            {checkingTitles ? '全网查重中…' : '重新全网查重'}
                          </button>
                        </div>
                      </div>

                      {/* Quick Custom Book Title Full-Web Checker */}
                      <div className="p-2.5 rounded-xl bg-panel/60 border border-border/80 space-y-2">
                        <div className="flex gap-1.5">
                          <div className="relative flex-1 min-w-0">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={customCheckInput}
                              onChange={(e) => setCustomCheckInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleCheckCustomTitle();
                                }
                              }}
                              placeholder="自定义书名全网查重（同时检测番茄 / 纵横 / 百度百科 / 全网热词 / 本地拆书库）…"
                              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-surface border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCheckCustomTitle()}
                            disabled={customCheckLoading || !customCheckInput.trim()}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-45 shrink-0"
                          >
                            {customCheckLoading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            )}
                            全网查重
                          </button>
                        </div>

                        {customCheckReport && (
                          <div className="flex flex-wrap items-start justify-between gap-2 pt-1">
                            <div className="flex-1 min-w-[200px]">
                              <TitleUniquenessBadge report={customCheckReport} />
                              <p className="text-[11px] text-slate-400 mt-1">
                                {customCheckReport.summary}
                              </p>
                            </div>
                            {customCheckReport.status !== 'duplicate' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleApplyRecommendedTitle(
                                    'custom-checked-title',
                                    customCheckInput.trim().startsWith('《')
                                      ? customCheckInput.trim()
                                      : `《${customCheckInput.trim()}》`,
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white shrink-0"
                              >
                                设为项目标题
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        {activeBlueprint.recommendedTitles.map((idea) => {
                          const isCurrent = idea.title.trim() === project.title.trim();
                          const report = getReportForIdea(idea);
                          const isDuplicate = report?.status === 'duplicate';
                          const isSimilar = report?.status === 'similar';
                          const isReplacing = replacingTitleId === idea.id;

                          return (
                            <div
                              key={idea.id}
                              className={`p-3 rounded-xl border flex flex-wrap items-start justify-between gap-3 ${
                                isDuplicate
                                  ? 'bg-rose-500/5 border-rose-500/40'
                                  : isCurrent
                                    ? 'bg-accent/10 border-accent/50'
                                    : 'bg-panel/80 border-border'
                              }`}
                            >
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold text-slate-100">
                                    {idea.title}
                                  </span>
                                  <span className="px-2 py-0.5 rounded text-[11px] bg-cyber/15 text-cyber border border-cyber/30">
                                    {idea.angle}
                                  </span>
                                  <span className="text-xs font-mono tabular-nums text-accent font-semibold">
                                    {idea.hookScore} 分
                                  </span>
                                </div>
                                <p className="text-xs text-slate-400">{idea.reason}</p>
                                <TitleUniquenessBadge
                                  report={report}
                                  checking={checkingTitles && !report}
                                />
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {(isDuplicate || isSimilar) && (
                                  <button
                                    type="button"
                                    onClick={() => void handleReplaceConflictingTitle(idea)}
                                    disabled={isReplacing || batchReplacing}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
                                      isDuplicate
                                        ? 'bg-rose-500 hover:bg-rose-600 text-white'
                                        : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40'
                                    }`}
                                  >
                                    {isReplacing ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <RefreshCw className="w-3.5 h-3.5" />
                                    )}
                                    {isReplacing ? '换名并查重…' : '换唯一新名'}
                                  </button>
                                )}

                                {!isDuplicate && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleApplyRecommendedTitle(idea.id, idea.title)
                                    }
                                    disabled={isCurrent || applyingTitleId === idea.id}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                                      isCurrent
                                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 cursor-default'
                                        : 'bg-accent/90 hover:bg-accent text-white disabled:opacity-50'
                                    }`}
                                  >
                                    {applyingTitleId === idea.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : isCurrent ? (
                                      <Check className="w-3.5 h-3.5" />
                                    ) : null}
                                    {isCurrent ? '当前项目标题' : '设为项目标题'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Logline */}
                    <div className="p-4 rounded-xl bg-gradient-to-br from-accent/10 via-panel to-panel border border-accent/30 space-y-1.5">
                      <span className="text-xs font-semibold text-accent">一句话核心卖点 (Logline)</span>
                      <p className="text-sm text-slate-100 leading-relaxed font-medium">
                        {activeBlueprint.logline}
                      </p>
                    </div>

                    {/* Fusion Gene Matrix */}
                    {activeBlueprint.fusionMatrix && activeBlueprint.fusionMatrix.length > 0 && (
                      <div className="p-4 rounded-xl bg-panel/80 border border-border space-y-2.5">
                        <h4 className="text-xs font-semibold text-cyber flex items-center gap-1.5">
                          <GitMerge className="w-3.5 h-3.5" />
                          四维融书基因映射矩阵
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {activeBlueprint.fusionMatrix.map((row) => (
                            <div
                              key={`${activeBlueprint.id}-${row.dimension}`}
                              className="p-3 rounded-lg bg-surface border border-border/80 space-y-1 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-200">{row.dimension}</span>
                                <span className="font-mono tabular-nums text-accent font-semibold">
                                  {row.weight}%
                                </span>
                              </div>
                              <p className="text-[11px] text-cyber truncate">来源：{row.sourceTitle}</p>
                              <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
                                {row.extractedTrait}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* World Rule + Golden Finger + Protagonist Card */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="p-4 rounded-xl bg-panel/80 border border-border space-y-1.5">
                        <h4 className="text-xs font-semibold text-cyber flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5" />
                          世界观底层规则
                        </h4>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          {activeBlueprint.worldRule}
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-panel/80 border border-border space-y-1.5">
                        <h4 className="text-xs font-semibold text-accent flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5" />
                          硬核金手指机制
                        </h4>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          {activeBlueprint.goldenFinger}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-panel/80 border border-border space-y-1.5">
                      <h4 className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5" />
                        主角人设卡
                      </h4>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {activeBlueprint.protagonistCard}
                      </p>
                    </div>

                    {/* Dialogue Meme Guide */}
                    <div className="p-4 rounded-xl bg-panel/80 border border-border space-y-2.5">
                      <h4 className="text-xs font-semibold text-cyber flex items-center gap-1.5">
                        <MessageSquareQuote className="w-3.5 h-3.5" />
                        对话玩梗与喜剧节奏指南
                      </h4>
                      <ul className="space-y-1.5">
                        {activeBlueprint.dialogueStyleGuide.map((rule, idx) => (
                          <li
                            key={`${activeBlueprint.id}-guide-${idx}`}
                            className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed"
                          >
                            <span className="font-mono tabular-nums text-accent font-semibold shrink-0">
                              0{idx + 1}.
                            </span>
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Sub-tab 2: Golden Three Chapters */}
                {subTab === 'chapters' && (
                  <div className="space-y-3.5">
                    {activeBlueprint.goldenThreeChapters.map((chapter) => (
                      <article
                        key={`${activeBlueprint.id}-ch-${chapter.chapterNo}`}
                        className="p-4 rounded-xl bg-panel/80 border border-border space-y-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="px-2.5 py-1 rounded-lg bg-accent/15 text-accent border border-accent/30 font-mono tabular-nums text-xs font-bold">
                            第 {chapter.chapterNo} 章
                          </span>
                          <h3 className="text-sm font-semibold text-slate-100">{chapter.title}</h3>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                          <div className="p-3 rounded-lg bg-surface border border-border/80 space-y-1">
                            <span className="text-cyber font-semibold block">开篇 Hook</span>
                            <p className="text-slate-300 leading-relaxed">{chapter.hook}</p>
                          </div>
                          <div className="p-3 rounded-lg bg-surface border border-border/80 space-y-1">
                            <span className="text-amber-300 font-semibold block">核心冲突</span>
                            <p className="text-slate-300 leading-relaxed">{chapter.conflict}</p>
                          </div>
                          <div className="p-3 rounded-lg bg-surface border border-border/80 space-y-1">
                            <span className="text-emerald-300 font-semibold block">高燃爽点</span>
                            <p className="text-slate-300 leading-relaxed">{chapter.payoff}</p>
                          </div>
                        </div>

                        <div className="p-3 rounded-lg bg-canvas/80 border border-accent/25 flex items-start gap-2 text-xs">
                          <span className="px-1.5 py-0.5 rounded bg-accent/20 text-orange-200 font-semibold shrink-0">
                            爆梗台词
                          </span>
                          <span className="text-slate-200 italic leading-relaxed">
                            {chapter.memeLine}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {/* Sub-tab 3: Opening Sample */}
                {subTab === 'opening' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        试写开篇样稿 · {activeBlueprint.openingSample.length} 字
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyOpening(activeBlueprint.openingSample)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors"
                        >
                          {copiedOpening ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          复制开篇
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleExportBlueprint(activeBlueprint)}
                          disabled={exportingMd}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors"
                        >
                          <Download className="w-3.5 h-3.5 text-cyber" />
                          导出蓝图 (.md)
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendToDeAi(activeBlueprint.openingSample)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm"
                        >
                          <Send className="w-3.5 h-3.5" />
                          送到去AI味实验室
                        </button>
                      </div>
                    </div>

                    <div className="p-5 rounded-xl bg-canvas border border-border text-sm leading-7 text-slate-200 whitespace-pre-wrap">
                      {activeBlueprint.openingSample}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {/* Smart Similar Book Recommender Modal directly inside Fusion Studio */}
      {companionSeedDecon && (
        <FusionCompanionModal
          api={api}
          seedBook={{
            bookId: companionSeedDecon.bookId,
            title: companionSeedDecon.title,
            author: companionSeedDecon.author,
            category: companionSeedDecon.category,
            tags: companionSeedDecon.tags,
            abstract: companionSeedDecon.coreHook,
          }}
          deconstructedBooks={deconstructedBooks}
          useLlmDeconstruct={useLlm}
          confirmLabel="拆书并加入本次融书"
          onBookDeconstructed={(b) => onBookDeconstructed?.(b)}
          onConfirmFusionSelection={(ids) => {
            setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
          }}
          onClose={() => setCompanionSeedDecon(null)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
