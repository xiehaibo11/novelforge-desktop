import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, ReactElement } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  Cpu,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
  Zap,
} from 'lucide-react';
import { AVAILABLE_STYLE_TAGS } from '@shared/constants';
import type { DesktopApi } from '@shared/ipc';
import type {
  NovelProject,
  TargetPlatform,
  TitleIdea,
  TitleUniquenessReport,
} from '@shared/types';
import { TitleUniquenessBadge } from './TitleUniquenessBadge';

export interface ProjectTitleViewProps {
  api: DesktopApi;
  project: NovelProject;
  hasLlmConfigured: boolean;
  titleIdeas: TitleIdea[];
  hasGeneratedTitles: boolean;
  onProjectUpdated: (project: NovelProject) => void;
  onApplyTitle: (title: string) => Promise<void>;
  onTitleIdeasChange: (ideas: TitleIdea[], generated: boolean) => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

const PLATFORM_OPTIONS: ReadonlyArray<{ value: TargetPlatform; label: string }> = [
  { value: 'fanqie', label: '番茄小说' },
  { value: 'qidian', label: '起点中文网' },
  { value: 'feilu', label: '飞卢小说' },
  { value: 'custom', label: '自定义' },
];

const DEFAULT_KEYWORDS: readonly string[] = [];

const QUICK_KEYWORD_POOL: readonly string[] = [
  '暴富',
  '规则怪谈',
  '无限流',
  '隐藏职业',
  '商战逆袭',
  '香火成神',
  '反套路',
  '先知',
  '迪化',
  '末世囤货',
];

function formatProjectMarkdown(project: NovelProject, titleIdeas: TitleIdea[]): string {
  const platformLabel =
    PLATFORM_OPTIONS.find((item) => item.value === project.targetPlatform)?.label ?? project.targetPlatform;
  const candidateLines =
    titleIdeas.length > 0
      ? titleIdeas
          .map(
            (idea, index) =>
              `${index + 1}. **${idea.title}**（吸睛度 ${idea.hookScore}/100 · ${idea.angle}）\n   - 推荐理由：${idea.reason}`
          )
          .join('\n')
      : '暂无候选书名';

  return [
    `# ${project.title}`,
    '',
    `> ${project.subtitle}`,
    '',
    `- **目标平台**：${platformLabel}`,
    `- **风格标签**：${project.styles.join(' / ') || '未设置'}`,
    `- **最后更新**：${project.updatedAt}`,
    '',
    '## 核心脑洞 / 故事梗概',
    project.premise,
    '',
    '## 核心金手指',
    project.goldenFinger,
    '',
    '## 爆款候选书名',
    candidateLines,
    '',
  ].join('\n');
}

function formatUpdatedAt(iso: string): string {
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

export function ProjectTitleView({
  api,
  project,
  hasLlmConfigured,
  titleIdeas,
  hasGeneratedTitles,
  onProjectUpdated,
  onApplyTitle,
  onTitleIdeasChange,
  onNotify,
}: ProjectTitleViewProps): ReactElement {
  const isMountedRef = useRef<boolean>(true);
  const [title, setTitle] = useState<string>(project.title);
  const [subtitle, setSubtitle] = useState<string>(project.subtitle);
  const [targetPlatform, setTargetPlatform] = useState<TargetPlatform>(project.targetPlatform);
  const [styles, setStyles] = useState<string[]>([...project.styles]);
  const [premise, setPremise] = useState<string>(project.premise);
  const [goldenFinger, setGoldenFinger] = useState<string>(project.goldenFinger);

  const [saving, setSaving] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);

  const [keywords, setKeywords] = useState<string[]>([...DEFAULT_KEYWORDS]);
  const [keywordInput, setKeywordInput] = useState<string>('');
  const [customStyleInput, setCustomStyleInput] = useState<string>('');
  const [useLlm, setUseLlm] = useState<boolean>(false);
  const [generating, setGenerating] = useState<boolean>(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [applyingTitleId, setApplyingTitleId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Full-web title uniqueness checker state
  const [checkingProjectTitle, setCheckingProjectTitle] = useState<boolean>(false);
  const [projectTitleReport, setProjectTitleReport] = useState<TitleUniquenessReport | null>(null);
  const [checkingBatch, setCheckingBatch] = useState<boolean>(false);
  const [titleReports, setTitleReports] = useState<Record<string, TitleUniquenessReport>>({});
  const [replacingId, setReplacingId] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setTitle(project.title);
    setSubtitle(project.subtitle);
    setTargetPlatform(project.targetPlatform);
    setStyles([...project.styles]);
    setPremise(project.premise);
    setGoldenFinger(project.goldenFinger);
  }, [project]);

  const isDirty =
    title !== project.title ||
    subtitle !== project.subtitle ||
    targetPlatform !== project.targetPlatform ||
    premise !== project.premise ||
    goldenFinger !== project.goldenFinger ||
    styles.join('|') !== project.styles.join('|');

  function handleToggleStyle(tag: string): void {
    setStyles((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  function handleAddCustomStyle(): void {
    const val = customStyleInput.trim();
    if (!val) {
      return;
    }
    setStyles((prev) => (prev.includes(val) ? prev : [...prev, val]));
    setCustomStyleInput('');
  }

  async function handleCheckProjectTitle(): Promise<void> {
    const clean = title.trim();
    if (!clean) {
      onNotify('请先填写作品书名后再执行全网查重', 'error');
      return;
    }
    setCheckingProjectTitle(true);
    try {
      const res = await api.checkTitlesUniqueness([clean], true);
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok && res.data[0]) {
        setProjectTitleReport(res.data[0]);
        if (res.data[0].status === 'duplicate') {
          onNotify(`当前书名在全网已存在重名，建议更换唯一书名`, 'error');
        } else if (res.data[0].status === 'similar') {
          onNotify(`当前书名存在近似撞名风险（${res.data[0].maxSimilarity}%），建议微调`, 'info');
        } else if (res.data[0].status === 'unique') {
          onNotify('全网查重通过：未发现重名或高危撞名！', 'success');
        }
      } else if (!res.ok) {
        onNotify(`查重失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setCheckingProjectTitle(false);
      }
    }
  }

  async function runBatchCheckOnIdeas(
    ideas: readonly TitleIdea[],
    forceRefresh: boolean,
    silent = false,
  ): Promise<void> {
    if (ideas.length === 0) {
      return;
    }
    setCheckingBatch(true);
    try {
      const res = await api.checkTitlesUniqueness(
        ideas.map((i) => i.title),
        forceRefresh,
      );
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
          const dup = res.data.filter((r) => r.status === 'duplicate').length;
          const uniq = res.data.filter((r) => r.status === 'unique').length;
          onNotify(
            dup > 0
              ? `全网查重完成：${uniq} 个唯一，发现 ${dup} 个重名已拦截`
              : `全网查重完成：${uniq}/${res.data.length} 个候选书名全网唯一`,
            dup > 0 ? 'error' : 'success',
          );
        }
      } else if (!silent) {
        onNotify(`批量查重失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setCheckingBatch(false);
      }
    }
  }

  async function handleReplaceTitleIdea(idea: TitleIdea): Promise<void> {
    setReplacingId(idea.id);
    try {
      const res = await api.replaceDuplicateTitle({
        conflictTitle: idea.title,
        premise: premise.trim(),
        styles,
        avoidTitles: titleIdeas.map((t) => t.title),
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
        setTitleReports((prev) => ({ ...prev, [nextIdea.title.trim()]: res.data.report }));
        onTitleIdeasChange(
          titleIdeas.map((t) => (t.id === idea.id ? nextIdea : t)),
          hasGeneratedTitles,
        );
        onNotify(`已替换为唯一新书名：${nextIdea.title}`, 'success');
      } else {
        onNotify(`换名失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setReplacingId(null);
      }
    }
  }

  async function handleSaveProject(event?: FormEvent): Promise<void> {
    if (event) {
      event.preventDefault();
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      onNotify('项目书名不能为空', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateProject({
        title: cleanTitle,
        subtitle: subtitle.trim(),
        targetPlatform,
        styles,
        premise: premise.trim(),
        goldenFinger: goldenFinger.trim(),
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        onProjectUpdated(res.data);
        onNotify('项目设定已保存到本地工作区', 'success');
      } else {
        onNotify(`保存失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '保存项目时发生未知异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  }

  async function handleExportMarkdown(): Promise<void> {
    setExporting(true);
    try {
      const currentSnapshot: NovelProject = {
        ...project,
        title: title.trim() || project.title,
        subtitle: subtitle.trim(),
        targetPlatform,
        styles,
        premise: premise.trim(),
        goldenFinger: goldenFinger.trim(),
      };
      const safeFileBase = currentSnapshot.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '项目设定';
      const res = await api.exportTextFile({
        defaultFileName: `${safeFileBase}-项目设定.md`,
        content: formatProjectMarkdown(currentSnapshot, titleIdeas),
        extension: 'md',
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导出失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`已导出 Markdown：${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '导出 Markdown 异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setExporting(false);
      }
    }
  }

  function handleAddKeyword(rawValue?: string): void {
    const value = (rawValue ?? keywordInput).trim();
    if (!value) {
      return;
    }
    if (!keywords.includes(value)) {
      setKeywords((prev) => [...prev, value]);
    }
    if (rawValue === undefined) {
      setKeywordInput('');
    }
  }

  function handleKeywordKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddKeyword();
    }
  }

  function handleRemoveKeyword(target: string): void {
    setKeywords((prev) => prev.filter((item) => item !== target));
  }

  async function handleGenerateTitles(): Promise<void> {
    setGenerating(true);
    setGenerateError(null);
    try {
      const res = await api.generateTitles({
        premise: premise.trim() || project.premise,
        styles: styles.length > 0 ? styles : project.styles,
        keywords,
        count: 6,
        useLlm,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        onTitleIdeasChange(res.data, true);
        onNotify(`已生成 ${res.data.length} 个候选书名，正在自动执行全网查重…`, 'success');
        void runBatchCheckOnIdeas(res.data, false, false);
      } else {
        setGenerateError(res.error.message);
        onNotify(`生成标题失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '生成标题时发生网络或服务异常';
      setGenerateError(message);
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setGenerating(false);
      }
    }
  }

  async function handleSelectTitle(idea: TitleIdea): Promise<void> {
    setApplyingTitleId(idea.id);
    try {
      await onApplyTitle(idea.title);
    } finally {
      if (isMountedRef.current) {
        setApplyingTitleId(null);
      }
    }
  }

  async function handleCopyTitle(idea: TitleIdea): Promise<void> {
    try {
      await navigator.clipboard.writeText(idea.title);
      if (!isMountedRef.current) {
        return;
      }
      setCopiedId(idea.id);
      onNotify(`已复制书名：${idea.title}`, 'info');
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedId((prev) => (prev === idea.id ? null : prev));
        }
      }, 1500);
    } catch {
      onNotify('无法访问剪贴板', 'error');
    }
  }

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-100">
              项目设定与爆款标题工坊
            </h1>
            {isDirty ? (
              <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                有未保存修改
              </span>
            ) : (
              <span className="px-2 py-0.5 text-xs font-mono tabular-nums rounded-full bg-surface text-slate-400 border border-border">
                更新于 {formatUpdatedAt(project.updatedAt)}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400 mt-1">
            打磨核心脑洞、金手指与题材调性，一键批量孵化高点击率番茄爆款书名。
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleExportMarkdown()}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-panel hover:bg-panel/80 text-slate-200 border border-border transition-colors disabled:opacity-50"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 text-cyber" />}
            导出 Markdown
          </button>
          <button
            type="button"
            onClick={() => void handleSaveProject()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/20 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            保存项目设定
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Editable Project Card */}
        <form
          onSubmit={(e) => void handleSaveProject(e)}
          className="xl:col-span-5 bg-surface border border-border rounded-2xl p-5 space-y-5"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-border/80">
            <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-accent" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">当前创作项目卡</h2>
              <p className="text-xs text-slate-400">修改书名后将实时同步至顶部全局标题栏与融书引擎</p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Title + Full-Web Check */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-300" htmlFor="project-title-input">
                作品书名
              </label>
              <div className="flex gap-2">
                <input
                  id="project-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setProjectTitleReport(null);
                  }}
                  placeholder="输入一个自带爆款点击率的书名…"
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-panel border border-border text-sm font-medium text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/70 focus:ring-1 focus:ring-accent/40 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => void handleCheckProjectTitle()}
                  disabled={checkingProjectTitle || !title.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-45 shrink-0"
                >
                  {checkingProjectTitle ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  全网查重
                </button>
              </div>
              {projectTitleReport && (
                <div className="pt-0.5 space-y-1">
                  <TitleUniquenessBadge report={projectTitleReport} />
                  <p className="text-[11px] text-slate-400">{projectTitleReport.summary}</p>
                </div>
              )}
            </div>

            {/* Subtitle */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="project-subtitle-input">
                副标题 / 一句话卖点定位
              </label>
              <input
                id="project-subtitle-input"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="如：程序员写网文穿书 · 搞笑硬核爽文"
                className="w-full px-3.5 py-2 rounded-xl bg-panel border border-border text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70 focus:ring-1 focus:ring-cyber/40 transition-colors"
              />
            </div>

            {/* Target Platform */}
            <div>
              <span className="block text-xs font-medium text-slate-300 mb-1.5">目标发布平台</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PLATFORM_OPTIONS.map((option) => {
                  const selected = targetPlatform === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTargetPlatform(option.value)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                        selected
                          ? 'bg-accent/15 text-accent border-accent/50 shadow-sm'
                          : 'bg-panel text-slate-300 border-border hover:border-slate-600'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Style Tag Pills */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-slate-300">风格基因标签</span>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  已选 {styles.length} 项
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...AVAILABLE_STYLE_TAGS, ...styles])).map((tag) => {
                  const active = styles.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleToggleStyle(tag)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                        active
                          ? 'bg-accent/20 text-orange-200 border-accent/60'
                          : 'bg-panel/80 text-slate-400 border-border hover:text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      {active ? <Check className="w-3 h-3 text-accent" /> : <Tag className="w-3 h-3 opacity-60" />}
                      {tag}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1.5 mt-2">
                <input
                  type="text"
                  value={customStyleInput}
                  onChange={(e) => setCustomStyleInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomStyle();
                    }
                  }}
                  placeholder="自由添加任意自定义风格标签（不限范围，回车添加）…"
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
                />
                <button
                  type="button"
                  onClick={handleAddCustomStyle}
                  disabled={!customStyleInput.trim()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border disabled:opacity-45 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加风格
                </button>
              </div>
            </div>

            {/* Core Premise */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-300" htmlFor="project-premise-input">
                  核心脑洞 / 故事梗概
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-500">{premise.length} 字</span>
              </div>
              <textarea
                id="project-premise-input"
                rows={4}
                value={premise}
                onChange={(e) => setPremise(e.target.value)}
                placeholder="描述主角穿越背景、核心矛盾、爽点与笑点循环…"
                className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-sm leading-relaxed text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70 focus:ring-1 focus:ring-cyber/40 resize-y transition-colors"
              />
            </div>

            {/* Golden Finger */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="project-gf-input">
                硬核金手指设定
              </label>
              <textarea
                id="project-gf-input"
                rows={2}
                value={goldenFinger}
                onChange={(e) => setGoldenFinger(e.target.value)}
                placeholder="例如：天道源码热更新终端（可查看万物注释与堆栈报错、支持在线 Hotfix）"
                className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-sm leading-relaxed text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-accent/70 focus:ring-1 focus:ring-accent/40 resize-y transition-colors"
              />
            </div>
          </div>
        </form>

        {/* Right: Viral Title Workshop */}
        <section className="xl:col-span-7 bg-surface border border-border rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/80">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-cyber/15 border border-cyber/30 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-cyber" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">爆款标题工坊</h2>
                <p className="text-xs text-slate-400">
                  输入关键词触发番茄高转化标题公式，点击即可设为项目书名
                </p>
              </div>
            </div>

            {/* Local vs LLM toggle */}
            <div className="inline-flex items-center rounded-xl bg-panel border border-border p-1">
              <button
                type="button"
                onClick={() => setUseLlm(false)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  !useLlm ? 'bg-surface text-slate-100 shadow-sm' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-accent" />
                本地极速
              </button>
              <button
                type="button"
                onClick={() => setUseLlm(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  useLlm ? 'bg-surface text-cyber shadow-sm' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                LLM 增强
              </button>
            </div>
          </div>

          {/* Keyword Chips Input */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">核心爽点 / 玩梗关键词</span>
              {useLlm && !hasLlmConfigured && (
                <span className="text-xs text-amber-300">
                  未配置 API Key，生成时将自动回退本地标题引擎
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-panel border border-border">
              {keywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-cyber/15 text-sky-200 border border-cyber/30"
                >
                  #{kw}
                  <button
                    type="button"
                    onClick={() => handleRemoveKeyword(kw)}
                    aria-label={`移除关键词 ${kw}`}
                    className="text-sky-300/70 hover:text-white transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <div className="flex items-center gap-1.5 flex-1 min-w-[160px]">
                <input
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  onKeyDown={handleKeywordKeyDown}
                  placeholder="输入关键词按回车添加…"
                  className="flex-1 bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none py-1 px-1"
                />
                <button
                  type="button"
                  onClick={() => handleAddKeyword()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-surface hover:bg-canvas text-slate-300 border border-border transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  添加
                </button>
              </div>
            </div>

            {/* Quick keyword suggestions + Generate button */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-500">快捷词：</span>
                {QUICK_KEYWORD_POOL.filter((item) => !keywords.includes(item)).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleAddKeyword(item)}
                    className="px-2 py-0.5 rounded-md text-xs bg-panel/70 hover:bg-panel text-slate-400 hover:text-slate-200 border border-border/70 transition-colors"
                  >
                    + {item}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleGenerateTitles()}
                disabled={generating}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-all disabled:opacity-60"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {generating ? '正在孵化爆款书名…' : '生成爆款标题'}
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {generateError && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{generateError}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleGenerateTitles()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                重试
              </button>
            </div>
          )}

          {/* Title Candidates */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">
                {hasGeneratedTitles ? '最新生成的爆款候选书名' : '候选参考书名（支持一键批量全网查重）'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void runBatchCheckOnIdeas(titleIdeas, true)}
                  disabled={checkingBatch || titleIdeas.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-cyber border border-cyber/35 transition-colors disabled:opacity-45"
                >
                  {checkingBatch ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3 h-3" />
                  )}
                  {checkingBatch ? '全网查重中…' : '批量全网查重'}
                </button>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  共 {titleIdeas.length} 个候选
                </span>
              </div>
            </div>

            {generating ? (
              <div className="space-y-3">
                {[1, 2, 3].map((slot) => (
                  <div
                    key={slot}
                    className="p-4 rounded-xl bg-panel/70 border border-border animate-pulse space-y-2.5"
                  >
                    <div className="h-4 w-3/4 rounded bg-border/80" />
                    <div className="h-2 w-1/3 rounded bg-border/60" />
                    <div className="h-3 w-full rounded bg-border/50" />
                  </div>
                ))}
              </div>
            ) : titleIdeas.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
                <p className="text-sm text-slate-400">暂无候选标题，点击下方一键孵化高吸睛书名</p>
                <button
                  type="button"
                  onClick={() => void handleGenerateTitles()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-accent text-white hover:bg-orange-500"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  立即生成标题
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {titleIdeas.map((idea) => {
                  const isCurrent = idea.title.trim() === project.title.trim();
                  const scoreClamped = Math.max(0, Math.min(100, Math.round(idea.hookScore)));
                  const report = titleReports[idea.title.trim()] ?? idea.uniqueness;
                  const isDuplicate = report?.status === 'duplicate';
                  const isSimilar = report?.status === 'similar';
                  return (
                    <div
                      key={idea.id}
                      className={`p-4 rounded-xl border transition-all ${
                        isDuplicate
                          ? 'bg-rose-500/5 border-rose-500/40'
                          : isCurrent
                            ? 'bg-accent/10 border-accent/50'
                            : 'bg-panel/80 border-border hover:border-slate-600'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5 flex-1 min-w-[220px]">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                              {idea.title}
                            </h3>
                            {isCurrent && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-accent/20 text-orange-200 border border-accent/40">
                                当前项目标题
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-cyber/15 text-cyber border border-cyber/30">
                              {idea.angle}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-slate-400">吸睛指数</span>
                              <div className="w-24 h-1.5 rounded-full bg-canvas overflow-hidden border border-border/60">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-accent to-amber-400"
                                  style={{ width: `${scoreClamped}%` }}
                                />
                              </div>
                              <span className="text-xs font-mono tabular-nums font-semibold text-accent">
                                {scoreClamped}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopyTitle(idea)}
                            title="复制书名"
                            className="p-2 rounded-lg bg-surface hover:bg-canvas text-slate-400 hover:text-slate-100 border border-border transition-colors"
                          >
                            {copiedId === idea.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {(isDuplicate || isSimilar) && (
                            <button
                              type="button"
                              onClick={() => void handleReplaceTitleIdea(idea)}
                              disabled={replacingId === idea.id}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
                                isDuplicate
                                  ? 'bg-rose-500 hover:bg-rose-600 text-white'
                                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40'
                              }`}
                            >
                              {replacingId === idea.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RefreshCw className="w-3.5 h-3.5" />
                              )}
                              换唯一新名
                            </button>
                          )}
                          {!isDuplicate && (
                            <button
                              type="button"
                              onClick={() => void handleSelectTitle(idea)}
                              disabled={isCurrent || applyingTitleId === idea.id}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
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
                              {isCurrent ? '已设为标题' : '设为项目标题'}
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-slate-400 mt-2.5 leading-relaxed">{idea.reason}</p>
                      <div className="mt-2">
                        <TitleUniquenessBadge
                          report={report}
                          checking={checkingBatch && !report}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
