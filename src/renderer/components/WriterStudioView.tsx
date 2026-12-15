import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  FileText,
  GitMerge,
  Layers,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
  Zap,
} from 'lucide-react';
import type { DesktopApi } from '@shared/ipc';
import type {
  ChapterItem,
  ChapterStatus,
  CharacterCard,
  CharacterRole,
  ContinuationDirection,
  ForeshadowItem,
  FusionBlueprint,
  NovelProject,
} from '@shared/types';

export interface WriterStudioViewProps {
  api: DesktopApi;
  project: NovelProject;
  chapters: ChapterItem[];
  characters: CharacterCard[];
  foreshadows: ForeshadowItem[];
  fusionHistory: FusionBlueprint[];
  hasLlmConfigured: boolean;
  activeChapterId: string | null;
  onSelectChapterId: (id: string) => void;
  onChaptersSaved: (chapters: ChapterItem[]) => void;
  onCharactersSaved: (characters: CharacterCard[]) => void;
  onForeshadowsSaved: (foreshadows: ForeshadowItem[]) => void;
  onSendChapterToDeAi: (chapter: ChapterItem) => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

type BibleTab = 'characters' | 'foreshadows';

const DAILY_TARGET_WORDS = 2000;

const STATUS_META: Readonly<Record<ChapterStatus, { label: string; cls: string }>> = {
  outline: { label: '细纲', cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  draft: { label: '草稿', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35' },
  polished: { label: '已精修', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' },
};

const ROLE_LABELS: Readonly<Record<CharacterRole, string>> = {
  protagonist: '主角',
  antagonist: '反派',
  ally: '队友/女主',
  mentor: '师尊/大佬',
  other: '重要配角',
};

const CONTINUE_DIRECTIONS: ReadonlyArray<{
  readonly value: ContinuationDirection;
  readonly label: string;
}> = [
  { value: 'conflict', label: '打脸冲突' },
  { value: 'comedy', label: '对话玩梗' },
  { value: 'twist', label: '剧情反转' },
  { value: 'cliffhanger', label: '章末断章钩' },
];

function countWords(text: string): number {
  return text.replace(/\s+/g, '').length;
}

function compileBookTxt(project: NovelProject, chapters: readonly ChapterItem[]): string {
  const header = [
    `《${project.title.replace(/^《|》$/g, '').trim() || project.title}》`,
    project.subtitle ? `简介定位：${project.subtitle}` : '',
    '',
    '========================================',
    '',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const body = chapters
    .map((ch) => {
      const heading = ch.title.startsWith('第') ? ch.title : `第${ch.chapterNo}章 ${ch.title}`;
      const content = ch.content.trim() || `【待扩写细纲】\n钩子：${ch.outlineHook}\n冲突：${ch.outlineConflict}\n爽点：${ch.outlinePayoff}`;
      return `${heading}\n\n${content}`;
    })
    .join('\n\n\n');

  return `${header}${body}\n`;
}

function compileBookMarkdown(
  project: NovelProject,
  chapters: readonly ChapterItem[],
  characters: readonly CharacterCard[],
  foreshadows: readonly ForeshadowItem[],
): string {
  const charLines =
    characters.length > 0
      ? characters.map(
          (c) =>
            `- **${c.name}**（${ROLE_LABELS[c.role]}｜${c.archetype}）：${c.traits.join('、') || '无标签'}｜口癖：${c.catchphrase || '无'}｜状态：${c.currentState || '正常'}`,
        )
      : ['- 暂无角色设定卡'];

  const fsLines =
    foreshadows.length > 0
      ? foreshadows.map(
          (f) =>
            `- [${f.status === 'resolved' ? `已于第${f.resolvedChapter ?? '?'}章回收` : '待回收'}] **${f.title}**（第${f.plantedChapter}章埋设）：${f.detail}`,
        )
      : ['- 暂无伏笔条目'];

  const chLines = chapters.map((ch) =>
    [
      `## ${ch.title}`,
      `- 状态：${STATUS_META[ch.status].label} ｜ 字数：${countWords(ch.content)}`,
      ch.outlineHook ? `- 细纲钩子：${ch.outlineHook}` : '',
      ch.outlinePayoff ? `- 章节爽点：${ch.outlinePayoff}` : '',
      '',
      ch.content.trim() || '（本章正文尚未扩写）',
    ]
      .filter((line) => line !== '')
      .join('\n'),
  );

  return [
    `# ${project.title}`,
    '',
    `> ${project.subtitle}`,
    '',
    '## 核心梗概',
    project.premise || '未填写',
    '',
    '## 核心金手指',
    project.goldenFinger || '未填写',
    '',
    '## 角色设定圣经',
    ...charLines,
    '',
    '## 伏笔与爽点回收台账',
    ...fsLines,
    '',
    '---',
    '',
    ...chLines,
    '',
  ].join('\n');
}

export function WriterStudioView({
  api,
  project,
  chapters,
  characters,
  foreshadows,
  fusionHistory,
  hasLlmConfigured,
  activeChapterId,
  onSelectChapterId,
  onChaptersSaved,
  onCharactersSaved,
  onForeshadowsSaved,
  onSendChapterToDeAi,
  onNotify,
}: WriterStudioViewProps): ReactElement {
  const isMountedRef = useRef<boolean>(true);
  const [bibleTab, setBibleTab] = useState<BibleTab>('characters');
  const [showOutlineCard, setShowOutlineCard] = useState<boolean>(true);
  const [useLlm, setUseLlm] = useState<boolean>(false);
  const [direction, setDirection] = useState<ContinuationDirection>('conflict');

  const activeChapter: ChapterItem | null = useMemo(() => {
    if (chapters.length === 0) return null;
    return chapters.find((c) => c.id === activeChapterId) ?? chapters[0];
  }, [activeChapterId, chapters]);

  // Local editable buffer for currently selected chapter
  const [draftTitle, setDraftTitle] = useState<string>(activeChapter?.title ?? '');
  const [draftStatus, setDraftStatus] = useState<ChapterStatus>(activeChapter?.status ?? 'outline');
  const [draftHook, setDraftHook] = useState<string>(activeChapter?.outlineHook ?? '');
  const [draftConflict, setDraftConflict] = useState<string>(activeChapter?.outlineConflict ?? '');
  const [draftPayoff, setDraftPayoff] = useState<string>(activeChapter?.outlinePayoff ?? '');
  const [draftMeme, setDraftMeme] = useState<string>(activeChapter?.memeLine ?? '');
  const [draftContent, setDraftContent] = useState<string>(activeChapter?.content ?? '');

  // Character / Foreshadow creation inline forms
  const [newCharName, setNewCharName] = useState<string>('');
  const [newCharRole, setNewCharRole] = useState<CharacterRole>('ally');
  const [newCharArchetype, setNewCharArchetype] = useState<string>('');
  const [newCharCatchphrase, setNewCharCatchphrase] = useState<string>('');

  const [newFsTitle, setNewFsTitle] = useState<string>('');
  const [newFsDetail, setNewFsDetail] = useState<string>('');

  const [savingChapter, setSavingChapter] = useState<boolean>(false);
  const [generatingMode, setGeneratingMode] = useState<'expand' | 'continue' | null>(null);
  const [exportingType, setExportingType] = useState<'txt' | 'md' | null>(null);
  const [genWarning, setGenWarning] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!activeChapter) {
      setDraftTitle('');
      setDraftStatus('outline');
      setDraftHook('');
      setDraftConflict('');
      setDraftPayoff('');
      setDraftMeme('');
      setDraftContent('');
      return;
    }
    setDraftTitle(activeChapter.title);
    setDraftStatus(activeChapter.status);
    setDraftHook(activeChapter.outlineHook);
    setDraftConflict(activeChapter.outlineConflict);
    setDraftPayoff(activeChapter.outlinePayoff);
    setDraftMeme(activeChapter.memeLine);
    setDraftContent(activeChapter.content);
    setGenWarning(null);
  }, [activeChapter]);

  const isDirty = Boolean(
    activeChapter &&
      (draftTitle !== activeChapter.title ||
        draftStatus !== activeChapter.status ||
        draftHook !== activeChapter.outlineHook ||
        draftConflict !== activeChapter.outlineConflict ||
        draftPayoff !== activeChapter.outlinePayoff ||
        draftMeme !== activeChapter.memeLine ||
        draftContent !== activeChapter.content),
  );

  const totalBookWords = useMemo(
    () =>
      chapters.reduce((sum, ch) => {
        if (activeChapter && ch.id === activeChapter.id) {
          return sum + countWords(draftContent);
        }
        return sum + countWords(ch.content);
      }, 0),
    [activeChapter, chapters, draftContent],
  );

  const currentChapterWords = countWords(draftContent);
  const dailyPct = Math.min(100, Math.round((currentChapterWords / DAILY_TARGET_WORDS) * 100));
  const openForeshadowCount = foreshadows.filter((f) => f.status === 'open').length;

  function buildUpdatedActiveChapter(): ChapterItem | null {
    if (!activeChapter) return null;
    return {
      ...activeChapter,
      title: draftTitle.trim() || `第${activeChapter.chapterNo}章`,
      status: draftStatus,
      outlineHook: draftHook,
      outlineConflict: draftConflict,
      outlinePayoff: draftPayoff,
      memeLine: draftMeme,
      content: draftContent,
      updatedAt: new Date().toISOString(),
    };
  }

  async function persistChapterList(nextList: ChapterItem[], successMsg?: string): Promise<boolean> {
    setSavingChapter(true);
    try {
      const res = await api.saveChapters(nextList);
      if (!isMountedRef.current) return false;
      if (res.ok) {
        onChaptersSaved(res.data);
        if (successMsg) {
          onNotify(successMsg, 'success');
        }
        return true;
      }
      onNotify(`保存章节失败：${res.error.message}`, 'error');
      return false;
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(err instanceof Error ? err.message : '保存章节异常', 'error');
      }
      return false;
    } finally {
      if (isMountedRef.current) {
        setSavingChapter(false);
      }
    }
  }

  async function handleSaveCurrentChapter(): Promise<void> {
    const updated = buildUpdatedActiveChapter();
    if (!updated) return;
    const nextList = chapters.map((ch) => (ch.id === updated.id ? updated : ch));
    await persistChapterList(nextList, `已保存 ${updated.title}`);
  }

  async function handleSwitchChapter(targetId: string): Promise<void> {
    if (targetId === activeChapter?.id) return;
    if (isDirty) {
      const updated = buildUpdatedActiveChapter();
      if (updated) {
        const nextList = chapters.map((ch) => (ch.id === updated.id ? updated : ch));
        await persistChapterList(nextList);
      }
    }
    onSelectChapterId(targetId);
  }

  async function handleAddChapter(): Promise<void> {
    const baseList = isDirty
      ? chapters.map((ch) => (ch.id === activeChapter?.id ? buildUpdatedActiveChapter() ?? ch : ch))
      : [...chapters];
    const nextNo = baseList.length + 1;
    const created: ChapterItem = {
      id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      chapterNo: nextNo,
      title: `第${nextNo}章：新章节待拟标题`,
      outlineHook: '',
      outlineConflict: '',
      outlinePayoff: '',
      memeLine: '',
      content: '',
      status: 'outline',
      updatedAt: new Date().toISOString(),
    };
    const ok = await persistChapterList([...baseList, created], `已新建第 ${nextNo} 章`);
    if (ok) {
      onSelectChapterId(created.id);
    }
  }

  async function handleDeleteChapter(chapterId: string): Promise<void> {
    if (chapters.length <= 1) {
      onNotify('至少需要保留 1 个章节', 'error');
      return;
    }
    const remaining = chapters.filter((ch) => ch.id !== chapterId);
    const ok = await persistChapterList(remaining, '已删除该章节');
    if (ok && activeChapter?.id === chapterId && remaining[0]) {
      onSelectChapterId(remaining[0].id);
    }
  }

  async function handleImportFromBlueprint(): Promise<void> {
    const latest = fusionHistory[0];
    if (!latest || latest.goldenThreeChapters.length === 0) {
      onNotify('请先在「拆书与融书台」生成至少一份融书蓝图', 'error');
      return;
    }
    const existingTitles = new Set(chapters.map((c) => c.title.trim()));
    const baseList = isDirty
      ? chapters.map((ch) => (ch.id === activeChapter?.id ? buildUpdatedActiveChapter() ?? ch : ch))
      : [...chapters];
    const additions: ChapterItem[] = [];
    for (const beat of latest.goldenThreeChapters) {
      if (existingTitles.has(beat.title.trim())) {
        continue;
      }
      additions.push({
        id: `ch-bp-${Date.now()}-${beat.chapterNo}-${Math.random().toString(36).slice(2, 5)}`,
        chapterNo: baseList.length + additions.length + 1,
        title: beat.title,
        outlineHook: beat.hook,
        outlineConflict: beat.conflict,
        outlinePayoff: beat.payoff,
        memeLine: beat.memeLine,
        content: beat.chapterNo === 1 && latest.openingSample ? latest.openingSample : '',
        status: beat.chapterNo === 1 && latest.openingSample ? 'draft' : 'outline',
        updatedAt: new Date().toISOString(),
      });
    }
    if (additions.length === 0) {
      onNotify('最新融书蓝图的全部细纲章节均已导入过', 'info');
      return;
    }
    const ok = await persistChapterList(
      [...baseList, ...additions],
      `已从融书蓝图一键导入 ${additions.length} 个细纲章节`,
    );
    if (ok && additions[0]) {
      onSelectChapterId(additions[0].id);
    }
  }

  async function handleGenerate(mode: 'expand' | 'continue'): Promise<void> {
    const current = buildUpdatedActiveChapter();
    if (!current) return;

    setGeneratingMode(mode);
    setGenWarning(null);
    try {
      const res = await api.generateChapterText({
        mode,
        direction: mode === 'continue' ? direction : undefined,
        chapter: current,
        project: {
          title: project.title,
          premise: project.premise,
          goldenFinger: project.goldenFinger,
          styles: project.styles,
        },
        characters,
        openForeshadows: foreshadows.filter((f) => f.status === 'open'),
        targetWords: mode === 'expand' ? 1800 : 800,
        useLlm,
      });
      if (!isMountedRef.current) return;
      if (res.ok) {
        const nextContent =
          mode === 'continue' && draftContent.trim().length > 0
            ? `${draftContent.trimEnd()}\n\n${res.data.text}`
            : res.data.text;
        const nextStatus: ChapterStatus = draftStatus === 'outline' ? 'draft' : draftStatus;
        setDraftContent(nextContent);
        setDraftStatus(nextStatus);
        if (res.data.warning) {
          setGenWarning(res.data.warning);
        }
        const savedChapter: ChapterItem = {
          ...current,
          content: nextContent,
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        };
        const nextList = chapters.map((ch) => (ch.id === savedChapter.id ? savedChapter : ch));
        await persistChapterList(
          nextList,
          mode === 'expand'
            ? `本章细纲扩写完成（+${res.data.addedChars} 字 · ${res.data.modeUsed === 'llm' ? 'LLM' : '本地引擎'}）`
            : `智能续写完成（+${res.data.addedChars} 字 · ${res.data.modeUsed === 'llm' ? 'LLM' : '本地引擎'}）`,
        );
      } else {
        onNotify(`写作生成失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(err instanceof Error ? err.message : '写作生成异常', 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setGeneratingMode(null);
      }
    }
  }

  async function handleAddCharacter(): Promise<void> {
    const name = newCharName.trim();
    if (!name) {
      onNotify('请输入角色姓名', 'error');
      return;
    }
    const created: CharacterCard = {
      id: `char-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name,
      role: newCharRole,
      archetype: newCharArchetype.trim() || '鲜明人设待补充',
      traits: [],
      catchphrase: newCharCatchphrase.trim(),
      currentState: activeChapter ? `第${activeChapter.chapterNo}章活跃` : '初始状态',
      notes: '',
    };
    const res = await api.saveCharacters([created, ...characters]);
    if (!isMountedRef.current) return;
    if (res.ok) {
      onCharactersSaved(res.data);
      setNewCharName('');
      setNewCharArchetype('');
      setNewCharCatchphrase('');
      onNotify(`已添加角色卡：${name}`, 'success');
    } else {
      onNotify(`保存角色失败：${res.error.message}`, 'error');
    }
  }

  async function handleDeleteCharacter(id: string): Promise<void> {
    const res = await api.saveCharacters(characters.filter((c) => c.id !== id));
    if (!isMountedRef.current) return;
    if (res.ok) {
      onCharactersSaved(res.data);
      onNotify('已移除该角色卡', 'info');
    }
  }

  async function handleAddForeshadow(): Promise<void> {
    const title = newFsTitle.trim();
    if (!title) {
      onNotify('请输入伏笔标题', 'error');
      return;
    }
    const created: ForeshadowItem = {
      id: `fs-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      detail: newFsDetail.trim() || '后续高潮回收点',
      plantedChapter: activeChapter?.chapterNo ?? 1,
      status: 'open',
    };
    const res = await api.saveForeshadows([created, ...foreshadows]);
    if (!isMountedRef.current) return;
    if (res.ok) {
      onForeshadowsSaved(res.data);
      setNewFsTitle('');
      setNewFsDetail('');
      onNotify(`已登记伏笔：${title}`, 'success');
    } else {
      onNotify(`保存伏笔失败：${res.error.message}`, 'error');
    }
  }

  async function handleToggleForeshadowStatus(item: ForeshadowItem): Promise<void> {
    const nextList: ForeshadowItem[] = foreshadows.map((f) => {
      if (f.id !== item.id) return f;
      if (f.status === 'open') {
        return {
          ...f,
          status: 'resolved',
          resolvedChapter: activeChapter?.chapterNo ?? f.plantedChapter,
        };
      }
      return { ...f, status: 'open', resolvedChapter: undefined };
    });
    const res = await api.saveForeshadows(nextList);
    if (!isMountedRef.current) return;
    if (res.ok) {
      onForeshadowsSaved(res.data);
      onNotify(
        item.status === 'open'
          ? `伏笔「${item.title}」已标记在第 ${activeChapter?.chapterNo ?? 1} 章回收`
          : `伏笔「${item.title}」已重新打开`,
        'info',
      );
    }
  }

  async function handleDeleteForeshadow(id: string): Promise<void> {
    const res = await api.saveForeshadows(foreshadows.filter((f) => f.id !== id));
    if (!isMountedRef.current) return;
    if (res.ok) {
      onForeshadowsSaved(res.data);
      onNotify('已删除该伏笔条目', 'info');
    }
  }

  async function handleExportBook(ext: 'txt' | 'md'): Promise<void> {
    const mergedChapters = isDirty
      ? chapters.map((ch) => (ch.id === activeChapter?.id ? buildUpdatedActiveChapter() ?? ch : ch))
      : chapters;
    setExportingType(ext);
    try {
      const safeTitle = project.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '小说整书';
      const content =
        ext === 'txt'
          ? compileBookTxt(project, mergedChapters)
          : compileBookMarkdown(project, mergedChapters, characters, foreshadows);
      const res = await api.exportTextFile({
        defaultFileName: `${safeTitle}-${ext === 'txt' ? '整书合集' : '设定与正文全集'}.${ext}`,
        content,
        extension: ext,
      });
      if (!isMountedRef.current) return;
      if (!res.ok) {
        onNotify(`导出失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`已导出全书至 ${res.data.savedPath}`, 'success');
      }
    } finally {
      if (isMountedRef.current) {
        setExportingType(null);
      }
    }
  }

  async function handleSendToDeAi(): Promise<void> {
    const current = buildUpdatedActiveChapter();
    if (!current || !current.content.trim()) {
      onNotify('当前章节暂无正文，请先扩写或撰写后再送去 AI 味检测', 'error');
      return;
    }
    if (isDirty) {
      const nextList = chapters.map((ch) => (ch.id === current.id ? current : ch));
      await persistChapterList(nextList);
    }
    onSendChapterToDeAi(current);
  }

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-100">
              章节写作与设定工坊
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono tabular-nums bg-cyber/15 text-cyber border border-cyber/30">
              共 {chapters.length} 章 · 全书 {totalBookWords.toLocaleString()} 字
            </span>
            {openForeshadowCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-amber-500/15 text-amber-300 border border-amber-500/30">
                待回收伏笔 {openForeshadowCount}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400 mt-1">
            管理整书分章细纲、角色圣经与伏笔台账；支持按细纲一键扩写、四方向智能续写，并直连去 AI 味实验室与整书导出。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fusionHistory.length > 0 && (
            <button
              type="button"
              onClick={() => void handleImportFromBlueprint()}
              disabled={savingChapter}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
            >
              <GitMerge className="w-3.5 h-3.5" />
              从最新融书蓝图导入细纲
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleExportBook('txt')}
            disabled={exportingType !== null}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
          >
            {exportingType === 'txt' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyber" />
            ) : (
              <Download className="w-3.5 h-3.5 text-cyber" />
            )}
            整书导出 (.txt)
          </button>
          <button
            type="button"
            onClick={() => void handleExportBook('md')}
            disabled={exportingType !== null}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
          >
            {exportingType === 'md' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
            ) : (
              <BookOpen className="w-3.5 h-3.5 text-accent" />
            )}
            导出设定+全集 (.md)
          </button>
        </div>
      </div>

      {/* 3-Pane Studio Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Pane (3 cols): Chapter Outline Tree */}
        <aside className="xl:col-span-3 bg-surface border border-border rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border/80">
            <div className="flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-accent" />
              <h2 className="text-sm font-semibold text-slate-100">章节目录</h2>
            </div>
            <button
              type="button"
              onClick={() => void handleAddChapter()}
              disabled={savingChapter}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-accent/15 hover:bg-accent/25 text-orange-200 border border-accent/40 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              新建章节
            </button>
          </div>

          <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
            {chapters.map((ch) => {
              const selected = ch.id === activeChapter?.id;
              const wc = selected ? currentChapterWords : countWords(ch.content);
              const meta = STATUS_META[selected ? draftStatus : ch.status];
              return (
                <div
                  key={ch.id}
                  onClick={() => void handleSwitchChapter(ch.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void handleSwitchChapter(ch.id);
                    }
                  }}
                  className={`p-3 rounded-xl border cursor-pointer transition-all space-y-2 ${
                    selected
                      ? 'bg-accent/10 border-accent/60 shadow-sm'
                      : 'bg-panel/60 border-border hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-mono tabular-nums text-cyber font-semibold">
                        CH.{String(ch.chapterNo).padStart(2, '0')}
                      </span>
                      <h3 className="text-xs font-semibold text-slate-100 line-clamp-2 mt-0.5 leading-snug">
                        {selected ? draftTitle || ch.title : ch.title}
                      </h3>
                    </div>
                    {chapters.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteChapter(ch.id);
                        }}
                        title="删除章节"
                        className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`px-1.5 py-0.5 rounded border ${meta.cls}`}>{meta.label}</span>
                    <div className="flex items-center gap-2 font-mono tabular-nums text-slate-400">
                      {typeof ch.aiScore === 'number' && (
                        <span
                          className={
                            ch.aiScore >= 65
                              ? 'text-rose-400'
                              : ch.aiScore >= 35
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }
                        >
                          AI:{ch.aiScore}
                        </span>
                      )}
                      <span>{wc}字</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center Pane (6 cols): Main Chapter Editor */}
        <section className="xl:col-span-6 bg-surface border border-border rounded-2xl p-4 space-y-4 min-h-[680px] flex flex-col">
          {!activeChapter ? (
            <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-400 gap-3">
              <FileText className="w-8 h-8 text-slate-500" />
              <p className="text-sm">暂无章节，点击左侧「新建章节」开始创作</p>
            </div>
          ) : (
            <>
              {/* Chapter Title + Status + Daily Progress */}
              <div className="space-y-3 pb-3 border-b border-border/80">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="输入本章标题…"
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-panel border border-border text-sm font-semibold text-slate-100 focus:outline-none focus:border-accent/70"
                  />
                  <select
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as ChapterStatus)}
                    className="px-2.5 py-2 rounded-xl bg-panel border border-border text-xs text-slate-200 focus:outline-none focus:border-cyber/70"
                  >
                    <option value="outline">状态：细纲</option>
                    <option value="draft">状态：草稿</option>
                    <option value="polished">状态：已精修</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleSaveCurrentChapter()}
                    disabled={savingChapter || !isDirty}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-45"
                  >
                    {savingChapter ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    {isDirty ? '保存本章' : '已保存'}
                  </button>
                </div>

                {/* Tomato 2000-word Chapter Target Progress */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                    <span className="text-slate-400 shrink-0">番茄单章标线</span>
                    <div className="flex-1 h-2 rounded-full bg-canvas border border-border/70 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          currentChapterWords >= DAILY_TARGET_WORDS
                            ? 'bg-emerald-400'
                            : 'bg-gradient-to-r from-accent to-cyber'
                        }`}
                        style={{ width: `${dailyPct}%` }}
                      />
                    </div>
                    <span className="font-mono tabular-nums text-slate-200 shrink-0">
                      {currentChapterWords} / {DAILY_TARGET_WORDS} 字
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowOutlineCard((prev) => !prev)}
                    className="text-cyber hover:underline text-xs shrink-0"
                  >
                    {showOutlineCard ? '收起本章细纲卡' : '展开本章细纲卡'}
                  </button>
                </div>
              </div>

              {/* Collapsible 4-Beat Outline Card */}
              {showOutlineCard && (
                <div className="p-3.5 rounded-xl bg-panel/60 border border-border grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-cyber mb-1">开篇钩子 Hook</label>
                    <input
                      type="text"
                      value={draftHook}
                      onChange={(e) => setDraftHook(e.target.value)}
                      placeholder="300字内切入冲突的开局画面…"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-200 focus:outline-none focus:border-cyber/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-amber-300 mb-1">核心冲突</label>
                    <input
                      type="text"
                      value={draftConflict}
                      onChange={(e) => setDraftConflict(e.target.value)}
                      placeholder="反派施压或生死/利益矛盾…"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-200 focus:outline-none focus:border-cyber/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-emerald-300 mb-1">高燃爽点 / 破局</label>
                    <input
                      type="text"
                      value={draftPayoff}
                      onChange={(e) => setDraftPayoff(e.target.value)}
                      placeholder="主角如何反杀、打脸或获利…"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-200 focus:outline-none focus:border-cyber/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-accent mb-1">预埋爆梗台词</label>
                    <input
                      type="text"
                      value={draftMeme}
                      onChange={(e) => setDraftMeme(e.target.value)}
                      placeholder="本章最具记忆点的一句吐槽/金句…"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-200 focus:outline-none focus:border-accent/60"
                    />
                  </div>
                </div>
              )}

              {/* AI Co-Writing Action Toolbar */}
              <div className="p-3 rounded-xl bg-panel/75 border border-border flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Local / LLM toggle */}
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-surface border border-border text-[11px]">
                    <button
                      type="button"
                      onClick={() => setUseLlm(false)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium ${
                        !useLlm ? 'bg-panel text-slate-100' : 'text-slate-400'
                      }`}
                    >
                      <Zap className="w-3 h-3 text-accent" />
                      本地
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseLlm(true)}
                      title={!hasLlmConfigured ? '未配置 LLM 密钥时自动回退本地引擎' : '使用大模型写作'}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium ${
                        useLlm ? 'bg-panel text-cyber' : 'text-slate-400'
                      }`}
                    >
                      <Cpu className="w-3 h-3" />
                      LLM
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleGenerate('expand')}
                    disabled={generatingMode !== null}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-50"
                  >
                    {generatingMode === 'expand' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    按细纲扩写本章
                  </button>

                  <div className="inline-flex items-center gap-1 bg-surface border border-border rounded-lg p-0.5">
                    {CONTINUE_DIRECTIONS.map((dir) => (
                      <button
                        key={dir.value}
                        type="button"
                        onClick={() => setDirection(dir.value)}
                        className={`px-2 py-1 rounded text-[11px] transition-colors ${
                          direction === dir.value
                            ? 'bg-cyber/20 text-cyber font-semibold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {dir.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleGenerate('continue')}
                    disabled={generatingMode !== null}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
                  >
                    {generatingMode === 'continue' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    智能续写
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSendToDeAi()}
                  disabled={!draftContent.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors disabled:opacity-45"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  送去AI味精修
                </button>
              </div>

              {genWarning && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{genWarning}</span>
                </div>
              )}

              {/* Main Novel Prose Textarea */}
              <textarea
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                placeholder="在此撰写本章正文，或点击上方「按细纲扩写本章」与「智能续写」快速起草…"
                className="flex-1 w-full min-h-[380px] p-4 rounded-xl bg-canvas border border-border text-sm leading-7 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60 resize-y font-sans"
              />
            </>
          )}
        </section>

        {/* Right Pane (3 cols): Story Bible (Characters + Foreshadowing) */}
        <aside className="xl:col-span-3 bg-surface border border-border rounded-2xl p-4 space-y-4">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-panel border border-border">
            <button
              type="button"
              onClick={() => setBibleTab('characters')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                bibleTab === 'characters'
                  ? 'bg-surface text-cyber shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              角色卡 ({characters.length})
            </button>
            <button
              type="button"
              onClick={() => setBibleTab('foreshadows')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                bibleTab === 'foreshadows'
                  ? 'bg-surface text-accent shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              伏笔 ({openForeshadowCount}/{foreshadows.length})
            </button>
          </div>

          {bibleTab === 'characters' ? (
            <div className="space-y-3">
              {/* Quick Add Character Form */}
              <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2 text-xs">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCharName}
                    onChange={(e) => setNewCharName(e.target.value)}
                    placeholder="角色姓名"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
                  />
                  <select
                    value={newCharRole}
                    onChange={(e) => setNewCharRole(e.target.value as CharacterRole)}
                    className="px-2 py-1.5 rounded-lg bg-surface border border-border text-slate-200"
                  >
                    <option value="protagonist">主角</option>
                    <option value="antagonist">反派</option>
                    <option value="ally">队友</option>
                    <option value="mentor">大佬</option>
                    <option value="other">配角</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={newCharArchetype}
                  onChange={(e) => setNewCharArchetype(e.target.value)}
                  placeholder="人设定位（如：毒舌冷静架构师）"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
                />
                <input
                  type="text"
                  value={newCharCatchphrase}
                  onChange={(e) => setNewCharCatchphrase(e.target.value)}
                  placeholder="标志口癖/微动作（选填）"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
                />
                <button
                  type="button"
                  onClick={() => void handleAddCharacter()}
                  className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/35 font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加角色卡（扩写自动注入）
                </button>
              </div>

              <div className="space-y-2.5 max-h-[450px] overflow-y-auto pr-1">
                {characters.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    暂无角色卡，添加后扩写/续写会自动保持人设与口癖一致
                  </p>
                ) : (
                  characters.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-panel/60 border border-border space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-slate-100 truncate">{c.name}</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-cyber/15 text-cyber border border-cyber/30 shrink-0">
                            {ROLE_LABELS[c.role]}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCharacter(c.id)}
                          className="p-1 text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-300">{c.archetype}</p>
                      {c.catchphrase && (
                        <p className="text-[11px] text-accent italic leading-relaxed">
                          口癖：{c.catchphrase}
                        </p>
                      )}
                      {c.currentState && (
                        <p className="text-[11px] text-slate-400">当前：{c.currentState}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Quick Add Foreshadow Form */}
              <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2 text-xs">
                <input
                  type="text"
                  value={newFsTitle}
                  onChange={(e) => setNewFsTitle(e.target.value)}
                  placeholder="伏笔/暗线标题"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
                />
                <textarea
                  rows={2}
                  value={newFsDetail}
                  onChange={(e) => setNewFsDetail(e.target.value)}
                  placeholder="埋设细节与预计回收爽点…"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60 resize-none"
                />
                <button
                  type="button"
                  onClick={() => void handleAddForeshadow()}
                  className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-accent/15 hover:bg-accent/25 text-orange-200 border border-accent/40 font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  登记第 {activeChapter?.chapterNo ?? 1} 章伏笔
                </button>
              </div>

              <div className="space-y-2.5 max-h-[450px] overflow-y-auto pr-1">
                {foreshadows.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    暂无伏笔台账，登记伏笔防止长篇吃书
                  </p>
                ) : (
                  foreshadows.map((f) => {
                    const resolved = f.status === 'resolved';
                    return (
                      <div
                        key={f.id}
                        className={`p-3 rounded-xl border space-y-2 text-xs ${
                          resolved
                            ? 'bg-emerald-500/5 border-emerald-500/25 opacity-80'
                            : 'bg-panel/60 border-amber-500/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-mono text-[10px] text-slate-400">
                              第 {f.plantedChapter} 章埋设
                              {resolved && f.resolvedChapter ? ` → 第 ${f.resolvedChapter} 章回收` : ''}
                            </span>
                            <h4
                              className={`font-semibold mt-0.5 ${
                                resolved ? 'line-through text-slate-400' : 'text-slate-100'
                              }`}
                            >
                              {f.title}
                            </h4>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteForeshadow(f.id)}
                            className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>

                        {f.detail && (
                          <p className="text-[11px] text-slate-400 leading-relaxed">{f.detail}</p>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleToggleForeshadowStatus(f)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border ${
                            resolved
                              ? 'bg-surface text-slate-300 border-border hover:text-white'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {resolved ? '重新标记待回收' : `标记在第 ${activeChapter?.chapterNo ?? 1} 章回收`}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
