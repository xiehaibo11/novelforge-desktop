import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactElement } from 'react';
import {
  AlertCircle,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  Cpu,
  Download,
  GitMerge,
  Info,
  Layers,
  Loader2,
  Moon,
  Palette,
  Pencil,
  Plus,
  Radar,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  APP_DISPLAY_NAME,
  APP_ENGLISH_NAME,
  LLM_PROVIDER_PRESETS,
  PRESET_TITLE_IDEAS,
  THEME_PRESETS,
} from '@shared/constants';
import type {
  AccentColorId,
  AppSettings,
  AppThemeId,
  AppearanceConfig,
  ChapterItem,
  CharacterCard,
  CreateProjectRequest,
  DeconstructedBook,
  FanqieBatchResponse,
  FanqieFetchResponse,
  ForeshadowItem,
  FusionBlueprint,
  NovelProject,
  TitleIdea,
  WorkspaceState,
} from '@shared/types';
import { useDesktopApi } from '@renderer/hooks/useDesktopApi';
import { DeAiLabView } from './components/DeAiLabView';
import { FanqieRadarView } from './components/FanqieRadarView';
import { FusionStudioView } from './components/FusionStudioView';
import { ProjectTitleView } from './components/ProjectTitleView';
import { SettingsView } from './components/SettingsView';
import { WriterStudioView } from './components/WriterStudioView';

export type NavTab = 'project' | 'fanqie' | 'fusion' | 'writer' | 'deai' | 'settings';
export type ToastLevel = 'success' | 'info' | 'error';

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastItem {
  id: number;
  message: string;
  level: ToastLevel;
  action?: ToastAction;
}

function applyDocumentTheme(themeId: AppThemeId, accentId: AccentColorId): void {
  const preset = THEME_PRESETS.find((item) => item.id === themeId) ?? THEME_PRESETS[0];
  const root = document.documentElement;
  root.dataset.theme = preset.id;
  root.dataset.themeMode = preset.mode;
  if (accentId && accentId !== 'theme-default') {
    root.dataset.accent = accentId;
  } else {
    delete root.dataset.accent;
  }
}

function isLlmReady(settings: AppSettings): boolean {
  const preset = settings.llm.providerPreset;
  if (preset === 'openai-oauth' || preset === 'claude-code') {
    return true;
  }
  const presetMeta = LLM_PROVIDER_PRESETS[preset];
  const baseUrl = settings.llm.baseUrl.trim() || presetMeta?.baseUrl || '';
  const model = settings.llm.model.trim() || presetMeta?.defaultModel || '';
  if (!baseUrl || !model) {
    return false;
  }
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
  } catch {
    return false;
  }
  if (preset === 'ollama') {
    return true;
  }
  return settings.llm.apiKey.trim().length > 0;
}

function getLlmStatusBadgeText(settings: AppSettings): string {
  const preset = settings.llm.providerPreset;
  if (preset === 'openai-oauth') {
    return `OpenAI 会员 (${settings.llm.model || 'auto'})`;
  }
  if (preset === 'claude-code') {
    return `Claude 会员 (${settings.llm.model || 'sonnet'})`;
  }
  const shortLabel = LLM_PROVIDER_PRESETS[preset]?.shortLabel ?? 'LLM';
  return `${shortLabel}: ${settings.llm.model || '未命名'}`;
}

function formatWorkspaceExportMarkdown(workspace: WorkspaceState): string {
  const { project, deconstructedBooks, fusionHistory } = workspace;
  const latestBlueprint = fusionHistory[0];

  const bookLines =
    deconstructedBooks.length > 0
      ? deconstructedBooks
          .map(
            (book, idx) =>
              `${idx + 1}. **《${book.title.replace(/^《|》$/g, '').trim() || book.title}》**（${book.category}）\n   - 核心钩子：${book.coreHook}\n   - 金手指模式：${book.goldenFingerPattern}`
          )
          .join('\n')
      : '暂无拆书记录';

  const blueprintSection = latestBlueprint
    ? [
        '## 最新融书蓝图摘要',
        `- **一句话卖点**：${latestBlueprint.logline}`,
        `- **世界观规则**：${latestBlueprint.worldRule}`,
        `- **金手指机制**：${latestBlueprint.goldenFinger}`,
        `- **主角人设卡**：${latestBlueprint.protagonistCard}`,
      ].join('\n')
    : '## 最新融书蓝图摘要\n暂未生成融书蓝图';

  return [
    `# ${project.title}`,
    '',
    `> ${project.subtitle}`,
    '',
    `- **目标平台**：${project.targetPlatform}`,
    `- **风格标签**：${project.styles.join(' / ')}`,
    `- **更新时间**：${project.updatedAt}`,
    '',
    '## 核心脑洞',
    project.premise,
    '',
    '## 核心金手指',
    project.goldenFinger,
    '',
    `## 拆书资产库（共 ${deconstructedBooks.length} 本）`,
    bookLines,
    '',
    blueprintSection,
    '',
    '## 当前草稿正文',
    project.draftText,
    '',
  ].join('\n');
}

export function App(): ReactElement {
  const { api, isElectron } = useDesktopApi();
  const isMountedRef = useRef<boolean>(true);
  const toastSeqRef = useRef<number>(0);
  const appearanceSeqRef = useRef<number>(0);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const headerMenusRef = useRef<HTMLDivElement | null>(null);

  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('project');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Inline editable global project title
  const [isEditingTitle, setIsEditingTitle] = useState<boolean>(false);
  const [titleDraft, setTitleDraft] = useState<string>('');
  const [savingTitle, setSavingTitle] = useState<boolean>(false);
  const [exportingProject, setExportingProject] = useState<boolean>(false);

  // Cross-tab session buffers so switching views feels fluid & instant
  const [titleIdeas, setTitleIdeas] = useState<TitleIdea[]>([...PRESET_TITLE_IDEAS]);
  const [hasGeneratedTitles, setHasGeneratedTitles] = useState<boolean>(false);
  const [fanqieResponse, setFanqieResponse] = useState<FanqieFetchResponse | null>(null);
  const [fanqieBatchResponse, setFanqieBatchResponse] = useState<FanqieBatchResponse | null>(null);
  const [deAiEditorText, setDeAiEditorText] = useState<string>('');
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [linkedDeAiChapterId, setLinkedDeAiChapterId] = useState<string | null>(null);
  const [preselectedFusionIds, setPreselectedFusionIds] = useState<string[] | null>(null);

  // Multi-project switcher & Theme picker popovers
  const [projectMenuOpen, setProjectMenuOpen] = useState<boolean>(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState<boolean>(false);
  const [newProjectTitle, setNewProjectTitle] = useState<string>('');
  const [switchingProject, setSwitchingProject] = useState<boolean>(false);

  const dismissToast = useCallback((id: number): void => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, level: ToastLevel = 'info', action?: ToastAction): void => {
      const id = toastSeqRef.current + 1;
      toastSeqRef.current = id;
      setToasts((prev) => [...prev.slice(-3), { id, message, level, action }]);
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }
      }, 4200);
    },
    []
  );

  const loadWorkspaceData = useCallback(async (): Promise<void> => {
    setLoadingWorkspace(true);
    setLoadError(null);
    try {
      const res = await api.loadWorkspace();
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        setWorkspace(res.data);
        setTitleDraft(res.data.project.title);
        setActiveChapterId((prev) =>
          prev && res.data.chapters.some((c) => c.id === prev)
            ? prev
            : res.data.chapters[0]?.id ?? null,
        );
        setDeAiEditorText((prev) =>
          prev.trim().length > 0
            ? prev
            : res.data.project.draftText || res.data.chapters[0]?.content || '',
        );
      } else {
        setLoadError(res.error.message);
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      setLoadError(err instanceof Error ? err.message : '加载本地工作区失败');
    } finally {
      if (isMountedRef.current) {
        setLoadingWorkspace(false);
      }
    }
  }, [api]);

  useEffect(() => {
    isMountedRef.current = true;
    void loadWorkspaceData();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [isEditingTitle]);

  const currentThemeId: AppThemeId = workspace?.settings.appearance?.theme ?? 'daylight';
  const currentAccentId: AccentColorId = workspace?.settings.appearance?.accent ?? 'theme-default';

  useEffect(() => {
    applyDocumentTheme(currentThemeId, currentAccentId);
  }, [currentThemeId, currentAccentId]);

  useEffect(() => {
    if (!projectMenuOpen && !themeMenuOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent): void => {
      if (
        headerMenusRef.current &&
        event.target instanceof Node &&
        !headerMenusRef.current.contains(event.target)
      ) {
        setProjectMenuOpen(false);
        setThemeMenuOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setProjectMenuOpen(false);
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [projectMenuOpen, themeMenuOpen]);

  const handleProjectUpdated = useCallback((updated: NovelProject): void => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            project: updated,
            projects: prev.projects.map((p) =>
              p.id === updated.id
                ? {
                    ...p,
                    title: updated.title,
                    subtitle: updated.subtitle,
                    targetPlatform: updated.targetPlatform,
                    updatedAt: updated.updatedAt,
                  }
                : p,
            ),
          }
        : prev,
    );
    setTitleDraft(updated.title);
  }, []);

  const applyNewWorkspaceSnapshot = useCallback((next: WorkspaceState): void => {
    setWorkspace(next);
    setTitleDraft(next.project.title);
    setActiveChapterId(next.chapters[0]?.id ?? null);
    setLinkedDeAiChapterId(next.chapters[0]?.id ?? null);
    setDeAiEditorText(next.chapters[0]?.content || next.project.draftText || '');
    setProjectMenuOpen(false);
  }, []);

  const handleCreateProject = useCallback(
    async (req: CreateProjectRequest, jumpTab?: NavTab): Promise<void> => {
      setSwitchingProject(true);
      try {
        const res = await api.createProject(req);
        if (!isMountedRef.current) return;
        if (res.ok) {
          applyNewWorkspaceSnapshot(res.data);
          setNewProjectTitle('');
          if (jumpTab) {
            setActiveTab(jumpTab);
          }
          notify(`已创建并切换至新作品：${res.data.project.title}`, 'success');
        } else {
          notify(`新建作品失败：${res.error.message}`, 'error');
        }
      } finally {
        if (isMountedRef.current) {
          setSwitchingProject(false);
        }
      }
    },
    [api, applyNewWorkspaceSnapshot, notify],
  );

  const handleSwitchProject = useCallback(
    async (projectId: string): Promise<void> => {
      if (workspace?.project.id === projectId) {
        setProjectMenuOpen(false);
        return;
      }
      setSwitchingProject(true);
      try {
        const res = await api.switchProject(projectId);
        if (!isMountedRef.current) return;
        if (res.ok) {
          applyNewWorkspaceSnapshot(res.data);
          notify(`已切换至作品：${res.data.project.title}`, 'info');
        } else {
          notify(`切换作品失败：${res.error.message}`, 'error');
        }
      } finally {
        if (isMountedRef.current) {
          setSwitchingProject(false);
        }
      }
    },
    [api, applyNewWorkspaceSnapshot, notify, workspace?.project.id],
  );

  const handleDeleteProject = useCallback(
    async (projectId: string): Promise<void> => {
      setSwitchingProject(true);
      try {
        const res = await api.deleteProject(projectId);
        if (!isMountedRef.current) return;
        if (res.ok) {
          applyNewWorkspaceSnapshot(res.data);
          notify('已删除该作品工程', 'info');
        } else {
          notify(`删除失败：${res.error.message}`, 'error');
        }
      } finally {
        if (isMountedRef.current) {
          setSwitchingProject(false);
        }
      }
    },
    [api, applyNewWorkspaceSnapshot, notify],
  );

  const handleChaptersSaved = useCallback((nextChapters: ChapterItem[]): void => {
    setWorkspace((prev) => {
      if (!prev) return prev;
      const totalWords = nextChapters.reduce(
        (sum, ch) => sum + ch.content.replace(/\s+/g, '').length,
        0,
      );
      return {
        ...prev,
        chapters: nextChapters,
        projects: prev.projects.map((p) =>
          p.id === prev.project.id
            ? { ...p, chapterCount: nextChapters.length, totalWordCount: totalWords }
            : p,
        ),
      };
    });
  }, []);

  const handleCharactersSaved = useCallback((nextCharacters: CharacterCard[]): void => {
    setWorkspace((prev) => (prev ? { ...prev, characters: nextCharacters } : prev));
  }, []);

  const handleForeshadowsSaved = useCallback((nextForeshadows: ForeshadowItem[]): void => {
    setWorkspace((prev) => (prev ? { ...prev, foreshadows: nextForeshadows } : prev));
  }, []);

  const handleSendChapterToDeAi = useCallback(
    (chapter: ChapterItem): void => {
      setLinkedDeAiChapterId(chapter.id);
      setDeAiEditorText(chapter.content);
      setActiveTab('deai');
      notify(`已将「${chapter.title}」送入去 AI 味实验室，精修后可一键写回该章`, 'success');
    },
    [notify],
  );

  const handleWriteBackToChapter = useCallback(
    async (chapterId: string, content: string, aiScore?: number): Promise<void> => {
      if (!workspace) return;
      const nextChapters: ChapterItem[] = workspace.chapters.map((ch) =>
        ch.id === chapterId
          ? {
              ...ch,
              content,
              status: 'polished',
              ...(typeof aiScore === 'number' ? { aiScore: Math.round(aiScore) } : {}),
              updatedAt: new Date().toISOString(),
            }
          : ch,
      );
      const res = await api.saveChapters(nextChapters);
      if (!isMountedRef.current) return;
      if (res.ok) {
        handleChaptersSaved(res.data);
        const target = res.data.find((c) => c.id === chapterId);
        notify(`已写回「${target?.title ?? '目标章节'}」并标记为已精修`, 'success');
      } else {
        notify(`写回章节失败：${res.error.message}`, 'error');
      }
    },
    [api, handleChaptersSaved, notify, workspace],
  );

  const handleApplyProjectTitle = useCallback(
    async (newTitle: string): Promise<void> => {
      const trimmed = newTitle.trim();
      if (!trimmed) {
        notify('项目书名不能为空', 'error');
        return;
      }
      setSavingTitle(true);
      try {
        const res = await api.updateProject({ title: trimmed });
        if (!isMountedRef.current) {
          return;
        }
        if (res.ok) {
          setWorkspace((prev) => (prev ? { ...prev, project: res.data } : prev));
          setTitleDraft(res.data.title);
          notify(`项目书名已更新为 ${res.data.title}`, 'success');
        } else {
          notify(`更新书名失败：${res.error.message}`, 'error');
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
    [api, notify]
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
    await handleApplyProjectTitle(trimmed);
  }

  function handleInlineTitleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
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

  const handleBookDeconstructed = useCallback((book: DeconstructedBook): void => {
    setWorkspace((prev) => {
      if (!prev) {
        return prev;
      }
      const filtered = prev.deconstructedBooks.filter(
        (item) => item.id !== book.id && item.bookId !== book.bookId
      );
      return {
        ...prev,
        deconstructedBooks: [book, ...filtered],
      };
    });
  }, []);

  const handleRemoveDeconstructedBook = useCallback(
    async (id: string): Promise<void> => {
      try {
        const res = await api.removeDeconstructedBook(id);
        if (!isMountedRef.current) {
          return;
        }
        if (res.ok) {
          setWorkspace((prev) => (prev ? { ...prev, deconstructedBooks: res.data } : prev));
          notify('已从拆书资产库移除该作品', 'info');
        } else {
          notify(`移除失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current) {
          return;
        }
        notify(err instanceof Error ? err.message : '移除拆书记录异常', 'error');
      }
    },
    [api, notify]
  );

  const handleBlueprintGenerated = useCallback((blueprint: FusionBlueprint): void => {
    setWorkspace((prev) => {
      if (!prev) {
        return prev;
      }
      const deduped = prev.fusionHistory.filter((item) => item.id !== blueprint.id);
      return {
        ...prev,
        fusionHistory: [blueprint, ...deduped],
      };
    });
  }, []);

  const handleSendToDeAi = useCallback(
    (openingSample: string): void => {
      setDeAiEditorText(openingSample);
      setActiveTab('deai');
      notify('试写开篇已送入去AI味实验室，可直接检测或一键去味', 'success');
    },
    [notify]
  );

  const handleSettingsSaved = useCallback((nextSettings: AppSettings): void => {
    setWorkspace((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
  }, []);

  const handleQuickAppearanceChange = useCallback(
    async (patch: Partial<AppearanceConfig>): Promise<void> => {
      if (!workspace) {
        return;
      }
      const nextAppearance: AppearanceConfig = {
        theme: patch.theme ?? workspace.settings.appearance?.theme ?? 'daylight',
        accent: patch.accent ?? workspace.settings.appearance?.accent ?? 'theme-default',
      };
      const nextSettings: AppSettings = {
        ...workspace.settings,
        appearance: nextAppearance,
      };
      const seq = appearanceSeqRef.current + 1;
      appearanceSeqRef.current = seq;

      // 立即乐观生效，保证零延迟视觉反馈
      applyDocumentTheme(nextAppearance.theme, nextAppearance.accent);
      setWorkspace((prev) => (prev ? { ...prev, settings: nextSettings } : prev));

      try {
        const res = await api.saveSettings(nextSettings);
        if (!isMountedRef.current || appearanceSeqRef.current !== seq) {
          return;
        }
        if (res.ok) {
          setWorkspace((prev) => (prev ? { ...prev, settings: res.data } : prev));
        } else {
          notify(`保存主题设置失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || appearanceSeqRef.current !== seq) {
          return;
        }
        notify(err instanceof Error ? err.message : '保存主题设置异常', 'error');
      }
    },
    [api, notify, workspace]
  );

  async function handleExportWholeProject(): Promise<void> {
    if (!workspace) {
      return;
    }
    setExportingProject(true);
    try {
      const safeName =
        workspace.project.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '穿书热更项目';
      const res = await api.exportTextFile({
        defaultFileName: `${safeName}-完整项目档案.md`,
        content: formatWorkspaceExportMarkdown(workspace),
        extension: 'md',
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        notify(`导出项目失败：${res.error.message}`, 'error');
      } else if (res.data) {
        notify(`项目档案已导出：${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      notify(err instanceof Error ? err.message : '导出项目异常', 'error');
    } finally {
      if (isMountedRef.current) {
        setExportingProject(false);
      }
    }
  }

  // Loading Screen
  if (loadingWorkspace) {
    return (
      <div className="h-screen w-screen bg-canvas flex flex-col">
        <header className="h-14 pl-20 pr-4 bg-surface border-b border-border app-drag flex items-center justify-between">
          <div className="h-4 w-64 rounded bg-panel animate-pulse" />
          <div className="h-7 w-28 rounded-lg bg-panel animate-pulse" />
        </header>
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-400">
          <div className="w-12 h-12 rounded-2xl bg-surface border border-border flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-accent" />
          </div>
          <p className="text-sm font-medium text-slate-200">正在加载 {APP_DISPLAY_NAME} 工作区…</p>
          <p className="text-xs text-slate-500">{APP_ENGLISH_NAME}</p>
        </div>
      </div>
    );
  }

  // Error Screen
  if (loadError || !workspace) {
    return (
      <div className="h-screen w-screen bg-canvas flex flex-col">
        <header className="h-14 pl-20 pr-4 bg-surface border-b border-border app-drag flex items-center">
          <span className="text-sm font-semibold text-slate-200">{APP_DISPLAY_NAME}</span>
        </header>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface border border-rose-500/30 rounded-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 mx-auto flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-rose-400" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base font-semibold text-slate-100">工作区加载失败</h1>
              <p className="text-xs text-slate-400 leading-relaxed">
                {loadError ?? '未能读取本地工作区数据，请重试。'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadWorkspaceData()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              重新加载工作区
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeThemePreset =
    THEME_PRESETS.find((item) => item.id === currentThemeId) ?? THEME_PRESETS[0];
  const activeAccentPreset =
    ACCENT_PRESETS.find((item) => item.id === currentAccentId) ?? ACCENT_PRESETS[0];
  const effectiveAccentHex =
    activeAccentPreset.id === 'theme-default'
      ? activeThemePreset.accentHex
      : activeAccentPreset.hex;

  const hasLlmConfigured = isLlmReady(workspace.settings);
  const navItems: ReadonlyArray<{
    id: NavTab;
    label: string;
    desc: string;
    icon: ReactElement;
    badge?: number;
  }> = [
    {
      id: 'project',
      label: '项目与标题',
      desc: '设定与爆款书名',
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: 'fanqie',
      label: '番茄热门雷达',
      desc: '榜单趋势与拆书',
      icon: <Radar className="w-4 h-4" />,
    },
    {
      id: 'fusion',
      label: '拆书与融书台',
      desc: '多书融合出蓝图',
      icon: <GitMerge className="w-4 h-4" />,
      badge: workspace.deconstructedBooks.length,
    },
    {
      id: 'writer',
      label: '章节写作工坊',
      desc: '分章续写与设定集',
      icon: <BookMarked className="w-4 h-4" />,
      badge: workspace.chapters.length,
    },
    {
      id: 'deai',
      label: '去AI味与检测',
      desc: '量化评分与润色',
      icon: <Wand2 className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: '主题与接口设置',
      desc: '外观配色、LLM 与抓取',
      icon: <SlidersHorizontal className="w-4 h-4" />,
    },
  ];

  return (
    <div className="h-screen w-screen bg-canvas text-slate-100 flex flex-col overflow-hidden">
      {/* Global macOS hiddenInset Titlebar (pl-20 safe zone for traffic lights) */}
      <header className="h-14 pl-20 pr-4 bg-surface/95 backdrop-blur border-b border-border app-drag flex items-center justify-between gap-4 shrink-0 z-20">
        {/* Left: Global Inline Editable Project Title + Style Badges */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="app-no-drag flex items-center gap-2 min-w-0 max-w-[540px]">
            {isEditingTitle ? (
              <div className="flex items-center gap-1.5 min-w-[280px] sm:min-w-[380px]">
                <input
                  ref={titleInputRef}
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={() => void handleCommitInlineTitle()}
                  onKeyDown={handleInlineTitleKeyDown}
                  aria-label="编辑全局项目书名"
                  className="w-full px-2.5 py-1 rounded-lg bg-panel border border-accent/70 text-sm font-semibold text-slate-100 focus:outline-none focus:ring-1 focus:ring-accent/40"
                />
                {savingTitle && <Loader2 className="w-4 h-4 animate-spin text-accent shrink-0" />}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleStartEditTitle}
                title="点击即可直接编辑项目书名（回车或失焦自动保存）"
                className="group inline-flex items-center gap-2 px-2.5 py-1 rounded-lg hover:bg-panel/90 border border-transparent hover:border-border transition-all min-w-0 max-w-full text-left"
              >
                <BookOpen className="w-4 h-4 text-accent shrink-0" />
                <span className="text-sm font-semibold text-slate-100 truncate">
                  {workspace.project.title}
                </span>
                <Pencil className="w-3.5 h-3.5 text-slate-500 group-hover:text-accent transition-colors shrink-0" />
              </button>
            )}
          </div>

          {/* Style Badges */}
          <div className="hidden lg:flex items-center gap-1.5 shrink-0">
            {workspace.project.styles.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-panel text-slate-300 border border-border"
              >
                {tag}
              </span>
            ))}
            {workspace.project.styles.length > 3 && (
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                +{workspace.project.styles.length - 3}
              </span>
            )}
          </div>
        </div>

        {/* Right: Theme Picker, Multi-Project Switcher, Status Badges & Quick Export */}
        <div ref={headerMenusRef} className="app-no-drag flex items-center gap-2 shrink-0 relative">
          {/* Quick Theme & Accent Switcher */}
          <button
            type="button"
            onClick={() => {
              setThemeMenuOpen((prev) => !prev);
              setProjectMenuOpen(false);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              themeMenuOpen
                ? 'bg-accent/15 text-accent border-accent/50'
                : 'bg-panel hover:bg-canvas text-slate-200 border-border'
            }`}
            title="切换界面浅色/护眼/深色主题与强调色"
          >
            <Palette className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="hidden sm:inline">{activeThemePreset.label}</span>
            <span
              className="w-2.5 h-2.5 rounded-full border border-border shrink-0"
              style={{ backgroundColor: effectiveAccentHex }}
            />
          </button>

          {themeMenuOpen && (
            <div className="absolute right-0 top-11 w-[360px] rounded-2xl bg-surface border border-border shadow-2xl p-4 space-y-3.5 z-50">
              <div className="flex items-center justify-between pb-2.5 border-b border-border/80">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-accent" />
                  <span className="text-xs font-semibold text-slate-100">主题与配色方案</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-panel text-slate-400 border border-border">
                    {activeThemePreset.mode === 'light' ? '浅色护眼' : '深色模式'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setThemeMenuOpen(false)}
                  aria-label="关闭主题选择"
                  className="p-0.5 text-slate-400 hover:text-slate-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 6 Themes Grid */}
              <div className="space-y-2">
                <span className="block text-[11px] font-medium text-slate-400">
                  界面底色主题（4 款浅色护眼 · 2 款深色）
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {THEME_PRESETS.map((preset) => {
                    const selected = preset.id === currentThemeId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => void handleQuickAppearanceChange({ theme: preset.id })}
                        className={`p-2 rounded-xl border text-left transition-all ${
                          selected
                            ? 'bg-accent/10 border-accent shadow-sm'
                            : 'bg-panel/60 border-border hover:border-slate-500'
                        }`}
                      >
                        {/* Mini UI Preview Bar */}
                        <div
                          className="h-7 rounded-lg p-1.5 flex items-center justify-between border border-black/10 mb-1.5"
                          style={{ backgroundColor: preset.canvasHex }}
                        >
                          <div
                            className="h-full w-14 rounded-md border border-black/5 flex items-center gap-1 px-1"
                            style={{ backgroundColor: preset.surfaceHex }}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: preset.accentHex }}
                            />
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: preset.cyberHex }}
                            />
                          </div>
                          {preset.mode === 'light' ? (
                            <Sun className="w-3 h-3 text-amber-500 shrink-0" />
                          ) : (
                            <Moon className="w-3 h-3 text-sky-300 shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-slate-100 truncate">
                            {preset.label}
                          </span>
                          {selected && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 7 Accent Chips */}
              <div className="space-y-2 pt-2 border-t border-border/80">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-400">主强调色搭配</span>
                  <span className="text-[11px] font-semibold text-accent">
                    {activeAccentPreset.label}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  {ACCENT_PRESETS.map((item) => {
                    const selected = item.id === currentAccentId;
                    const swatchColor =
                      item.id === 'theme-default' ? activeThemePreset.accentHex : item.hex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void handleQuickAppearanceChange({ accent: item.id })}
                        title={item.label}
                        aria-label={`选择强调色：${item.label}`}
                        className={`relative w-8 h-8 rounded-full flex items-center justify-center border-2 transition-transform hover:scale-105 ${
                          selected
                            ? 'border-slate-100 ring-2 ring-accent/40 scale-105'
                            : 'border-border'
                        }`}
                        style={{ backgroundColor: swatchColor }}
                      >
                        {selected ? (
                          <Check className="w-3.5 h-3.5 text-white drop-shadow" />
                        ) : item.id === 'theme-default' ? (
                          <Sparkles className="w-3 h-3 text-white/90 drop-shadow" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-border/80 flex items-center justify-between text-[11px] text-slate-400">
                <span>实时切换并自动保存</span>
                <button
                  type="button"
                  onClick={() => {
                    setThemeMenuOpen(false);
                    setActiveTab('settings');
                  }}
                  className="text-cyber hover:underline font-medium"
                >
                  前往外观设置 →
                </button>
              </div>
            </div>
          )}

          {/* Multi-project switcher button */}
          <button
            type="button"
            onClick={() => {
              setProjectMenuOpen((prev) => !prev);
              setThemeMenuOpen(false);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors"
            title="切换或新建多本小说作品工程"
          >
            <Layers className="w-3.5 h-3.5 text-cyber" />
            <span>书库 ({workspace.projects.length})</span>
          </button>

          {projectMenuOpen && (
            <div className="absolute right-0 top-11 w-[340px] rounded-2xl bg-surface border border-border shadow-2xl p-3.5 space-y-3 z-50">
              <div className="flex items-center justify-between pb-2 border-b border-border/80">
                <span className="text-xs font-semibold text-slate-100">多本作品工程管理</span>
                <button
                  type="button"
                  onClick={() => setProjectMenuOpen(false)}
                  className="p-0.5 text-slate-400 hover:text-slate-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-0.5">
                {workspace.projects.map((item) => {
                  const isCurrent = item.id === workspace.project.id;
                  return (
                    <div
                      key={item.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                        isCurrent
                          ? 'bg-accent/15 border-accent/50'
                          : 'bg-panel/70 border-border hover:border-slate-500'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={switchingProject}
                        onClick={() => void handleSwitchProject(item.id)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {item.title}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
                          {item.chapterCount} 章 · {item.totalWordCount.toLocaleString()} 字
                          {isCurrent ? ' · 当前打开' : ''}
                        </div>
                      </button>
                      {workspace.projects.length > 1 && (
                        <button
                          type="button"
                          disabled={switchingProject}
                          onClick={() => void handleDeleteProject(item.id)}
                          title="删除该工程"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-border/80 flex gap-1.5">
                <input
                  type="text"
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newProjectTitle.trim()) {
                      e.preventDefault();
                      void handleCreateProject({ title: newProjectTitle.trim() }, 'project');
                    }
                  }}
                  placeholder="输入新书名快速建工程…"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
                />
                <button
                  type="button"
                  disabled={switchingProject || !newProjectTitle.trim()}
                  onClick={() => void handleCreateProject({ title: newProjectTitle.trim() }, 'project')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white disabled:opacity-45 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  新建
                </button>
              </div>
            </div>
          )}

          {!isElectron && (
            <span className="hidden md:inline-flex items-center px-2 py-1 rounded-lg text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/25">
              预览模式
            </span>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            title="点击配置大模型与抓取接口"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              hasLlmConfigured
                ? 'bg-cyber/15 text-cyber border-cyber/35 hover:bg-cyber/20'
                : 'bg-panel text-slate-300 border-border hover:border-slate-600'
            }`}
          >
            {hasLlmConfigured ? (
              <Cpu className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Zap className="w-3.5 h-3.5 text-accent shrink-0" />
            )}
            <span className="max-w-[180px] truncate">
              {hasLlmConfigured
                ? getLlmStatusBadgeText(workspace.settings)
                : '本地引擎'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportWholeProject()}
            disabled={exportingProject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent/90 hover:bg-accent text-white shadow-sm transition-colors disabled:opacity-50"
          >
            {exportingProject ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            导出项目
          </button>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Navigation Rail (220px) */}
        <aside className="w-[220px] shrink-0 bg-surface border-r border-border flex flex-col justify-between p-3 select-none">
          <div className="space-y-4">
            {/* Brand Logo Block */}
            <div className="px-2.5 py-2.5 rounded-xl bg-gradient-to-br from-panel to-canvas border border-border/80 flex items-center gap-2.5">
              <img
                src="./icon.png"
                alt={APP_DISPLAY_NAME}
                className="w-10 h-10 shrink-0 rounded-xl object-contain"
              />
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-slate-100 truncate">
                  {APP_DISPLAY_NAME}
                </div>
                <div className="text-[10px] font-mono text-cyber truncate">{APP_ENGLISH_NAME}</div>
              </div>
            </div>

            {/* 5 Navigation Tabs */}
            <nav className="space-y-1" aria-label="主功能导航">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all border ${
                      active
                        ? 'bg-accent/15 text-orange-100 border-accent/40 shadow-sm'
                        : 'bg-transparent text-slate-400 border-transparent hover:bg-panel/80 hover:text-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={active ? 'text-accent' : 'text-slate-400'}>{item.icon}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{item.label}</div>
                        <div className="text-[10px] text-slate-500 truncate">{item.desc}</div>
                      </div>
                    </div>

                    {typeof item.badge === 'number' && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-semibold shrink-0 ${
                          active
                            ? 'bg-accent text-white'
                            : 'bg-panel text-slate-300 border border-border'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Studio Metrics Footer */}
          <div className="p-3 rounded-xl bg-panel/60 border border-border/80 space-y-2 text-[11px]">
            <div className="flex items-center justify-between text-slate-400">
              <span>已建章节</span>
              <span className="font-mono tabular-nums font-semibold text-accent">
                {workspace.chapters.length} 章
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>拆书资产</span>
              <span className="font-mono tabular-nums font-semibold text-slate-200">
                {workspace.deconstructedBooks.length} 本
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>融书蓝图</span>
              <span className="font-mono tabular-nums font-semibold text-cyber">
                {workspace.fusionHistory.length} 份
              </span>
            </div>
            <div className="pt-2 border-t border-border/70 flex items-center gap-1.5 text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="truncate">
                {hasLlmConfigured ? '本地 + LLM 双引擎就绪' : '离线本地引擎全功能就绪'}
              </span>
            </div>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto bg-canvas">
          {activeTab === 'project' && (
            <ProjectTitleView
              api={api}
              project={workspace.project}
              hasLlmConfigured={hasLlmConfigured}
              titleIdeas={titleIdeas}
              hasGeneratedTitles={hasGeneratedTitles}
              onProjectUpdated={handleProjectUpdated}
              onApplyTitle={handleApplyProjectTitle}
              onTitleIdeasChange={(ideas, generated) => {
                setTitleIdeas(ideas);
                setHasGeneratedTitles(generated);
              }}
              onNotify={(msg, lvl) => notify(msg, lvl)}
            />
          )}

          {activeTab === 'fanqie' && (
            <FanqieRadarView
              api={api}
              deconstructedBooks={workspace.deconstructedBooks}
              hasLlmConfigured={hasLlmConfigured}
              cachedResponse={fanqieResponse}
              cachedBatchResponse={fanqieBatchResponse}
              onResponseChange={setFanqieResponse}
              onBatchResponseChange={setFanqieBatchResponse}
              onBookDeconstructed={handleBookDeconstructed}
              onCreateProjectFromTrend={(req) => handleCreateProject(req, 'project')}
              onJumpToFusion={() => setActiveTab('fusion')}
              onJumpToFusionWithBooks={(ids) => {
                setPreselectedFusionIds(ids);
                setActiveTab('fusion');
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'fusion' && (
            <FusionStudioView
              api={api}
              project={workspace.project}
              deconstructedBooks={workspace.deconstructedBooks}
              fusionHistory={workspace.fusionHistory}
              hasLlmConfigured={hasLlmConfigured}
              preselectedBookIds={preselectedFusionIds}
              onPreselectedBookIdsConsumed={() => setPreselectedFusionIds(null)}
              onBookDeconstructed={handleBookDeconstructed}
              onRemoveBook={handleRemoveDeconstructedBook}
              onBlueprintGenerated={handleBlueprintGenerated}
              onBlueprintUpdated={handleBlueprintGenerated}
              onApplyTitle={handleApplyProjectTitle}
              onSendToDeAi={handleSendToDeAi}
              onNavigateToFanqie={() => setActiveTab('fanqie')}
              onNotify={(msg, lvl) => notify(msg, lvl)}
            />
          )}

          {activeTab === 'writer' && (
            <WriterStudioView
              api={api}
              project={workspace.project}
              chapters={workspace.chapters}
              characters={workspace.characters}
              foreshadows={workspace.foreshadows}
              fusionHistory={workspace.fusionHistory}
              hasLlmConfigured={hasLlmConfigured}
              activeChapterId={activeChapterId}
              onSelectChapterId={setActiveChapterId}
              onChaptersSaved={handleChaptersSaved}
              onCharactersSaved={handleCharactersSaved}
              onForeshadowsSaved={handleForeshadowsSaved}
              onSendChapterToDeAi={handleSendChapterToDeAi}
              onNotify={(msg, lvl) => notify(msg, lvl)}
            />
          )}

          {activeTab === 'deai' && (
            <DeAiLabView
              api={api}
              project={workspace.project}
              chapters={workspace.chapters}
              linkedChapterId={linkedDeAiChapterId}
              hasLlmConfigured={hasLlmConfigured}
              editorText={deAiEditorText}
              onEditorTextChange={setDeAiEditorText}
              onSelectLinkedChapter={setLinkedDeAiChapterId}
              onWriteBackToChapter={handleWriteBackToChapter}
              onProjectDraftSynced={handleProjectUpdated}
              onNotify={(msg, lvl) => notify(msg, lvl)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              api={api}
              settings={workspace.settings}
              dataDir={workspace.dataDir}
              onSettingsSaved={handleSettingsSaved}
              onQuickAppearanceChange={handleQuickAppearanceChange}
              onNotify={(msg, lvl) => notify(msg, lvl)}
            />
          )}
        </main>
      </div>

      {/* Bottom-Right Non-Blocking Toast Notification Stack */}
      <div
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const styleClass =
            toast.level === 'success'
              ? 'bg-surface/95 border-emerald-500/45 text-emerald-100'
              : toast.level === 'error'
                ? 'bg-surface/95 border-rose-500/45 text-rose-100'
                : 'bg-surface/95 border-cyber/45 text-slate-100';

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto animate-toast-in px-3.5 py-3 rounded-xl border shadow-lg backdrop-blur flex items-center gap-2.5 text-xs ${styleClass}`}
            >
              {toast.level === 'success' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              {toast.level === 'error' && (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              {toast.level === 'info' && <Info className="w-4 h-4 text-cyber shrink-0" />}

              <span className="flex-1 leading-relaxed break-words">{toast.message}</span>

              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick();
                    dismissToast(toast.id);
                  }}
                  className="px-2 py-1 rounded-md bg-accent/20 hover:bg-accent/30 text-orange-200 font-semibold shrink-0 transition-colors"
                >
                  {toast.action.label}
                </button>
              )}

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="关闭通知"
                className="p-0.5 text-slate-400 hover:text-slate-100 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
