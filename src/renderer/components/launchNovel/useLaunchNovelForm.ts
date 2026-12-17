import { useEffect, useMemo, useRef, useState } from 'react';
import { useDesktopApi } from '@renderer/hooks/useDesktopApi';
import { titleDeepVerdict } from '@shared/titleVerdict';
import type {
  FusionBlueprint,
  LaunchFromBlueprintRequest,
  TitleUniquenessReport,
} from '@shared/types';

export interface UseLaunchNovelFormOptions {
  readonly blueprint: FusionBlueprint;
  readonly defaultTargetWords: number;
  readonly initialMode: 'new-project' | 'apply-current';
  readonly initialStartChapterNo: number;
  readonly titleReports?: Record<string, TitleUniquenessReport>;
  readonly launching: boolean;
  readonly hasWrittenChapters?: boolean;
  readonly onConfirm: (req: LaunchFromBlueprintRequest, autoStartWrite: boolean) => Promise<void>;
  readonly onClose: () => void;
}

export function useLaunchNovelForm({
  blueprint,
  defaultTargetWords,
  initialMode,
  initialStartChapterNo,
  titleReports,
  launching,
  hasWrittenChapters,
  onConfirm,
  onClose,
}: UseLaunchNovelFormOptions): {
  readonly bestDefaultTitle: string;
  readonly chosenTitle: string;
  readonly setChosenTitle: (value: string) => void;
  readonly mode: 'new-project' | 'apply-current';
  readonly setMode: (value: 'new-project' | 'apply-current') => void;
  readonly chapterMergeMode: 'replace' | 'append';
  readonly setChapterMergeMode: (value: 'replace' | 'append') => void;
  readonly targetChapterWords: number;
  readonly setTargetChapterWords: (value: number) => void;
  readonly autoStartWrite: boolean;
  readonly setAutoStartWrite: (value: boolean) => void;
  readonly confirmingReplace: boolean;
  /** 新建或覆盖立项时第 1 章一定是空的，必须先按平台开篇规范自动写第 1 章 */
  readonly forceChapterOne: boolean;
  readonly checkingTitle: boolean;
  readonly titleCheckError: string | null;
  /** 番茄已确认不重名、但其他站点没查到时的提醒；再点一次即立项 */
  readonly titleCheckNote: string | null;
  readonly handleSubmit: () => Promise<void>;
} {
  const bestDefaultTitle = useMemo(() => {
    const getRep = (title: string, fallback?: TitleUniquenessReport): TitleUniquenessReport | undefined =>
      titleReports?.[title.trim()] ?? fallback;
    const uniq = blueprint.recommendedTitles.find((t) => getRep(t.title, t.uniqueness)?.status === 'unique');
    const nonDup = blueprint.recommendedTitles.find((t) => getRep(t.title, t.uniqueness)?.status !== 'duplicate');
    return (uniq ?? nonDup ?? blueprint.recommendedTitles[0])?.title ?? '《融书原创新作》';
  }, [blueprint.recommendedTitles, titleReports]);

  const [chosenTitle, setChosenTitle] = useState<string>(bestDefaultTitle);
  const [mode, setMode] = useState<'new-project' | 'apply-current'>(initialMode);
  const [chapterMergeMode, setChapterMergeMode] = useState<'replace' | 'append'>('replace');
  const [targetChapterWords, setTargetChapterWords] = useState<number>(defaultTargetWords);
  // 新建/覆盖立项必须先按平台开篇规范写第 1 章；只有追加章节时由作者决定是否自动开写
  const [autoStartOverride, setAutoStartOverride] = useState<boolean | null>(null);
  const forceChapterOne = mode === 'new-project' || chapterMergeMode === 'replace';
  const autoStartWrite = forceChapterOne || (autoStartOverride ?? false);
  const setAutoStartWrite = (value: boolean): void => setAutoStartOverride(value);
  const [confirmingReplace, setConfirmingReplace] = useState<boolean>(false);
  const { api } = useDesktopApi();
  const [checkingTitle, setCheckingTitle] = useState<boolean>(false);
  const [titleCheckError, setTitleCheckError] = useState<string | null>(null);
  const [titleCheckNote, setTitleCheckNote] = useState<string | null>(null);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  const needsReplaceConfirm = mode === 'apply-current' && chapterMergeMode === 'replace' && hasWrittenChapters === true;

  useEffect(() => {
    setChosenTitle(bestDefaultTitle);
  }, [bestDefaultTitle]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setConfirmingReplace(false);
  }, [mode, chapterMergeMode]);

  useEffect(() => {
    setTitleCheckError(null);
    setTitleCheckNote(null);
  }, [chosenTitle]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !launching && !checkingTitle) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkingTitle, launching, onClose]);

  async function handleSubmit(): Promise<void> {
    if (needsReplaceConfirm && !confirmingReplace) {
      setConfirmingReplace(true);
      return;
    }
    const title = chosenTitle.trim() || bestDefaultTitle;
    // 书名不能与全网重复：立项前强制刷新深度查重，查不全或撞名都不放行
    setTitleCheckError(null);
    setCheckingTitle(true);
    let blocked: string | null;
    let note: string | null = null;
    try {
      const res = await api.checkTitlesUniqueness([title], true);
      const report = res.ok ? res.data[0] : undefined;
      const verdict = report ? titleDeepVerdict(report) : null;
      note = verdict?.note ?? null;
      blocked = !res.ok
        ? `深度查重失败：${res.error.message}`
        : verdict
          ? verdict.blocked
          : '深度查重没有返回结果';
    } catch (err: unknown) {
      blocked = err instanceof Error ? `深度查重异常：${err.message}` : '深度查重异常';
    } finally {
      if (isMountedRef.current) setCheckingTitle(false);
    }
    if (!isMountedRef.current) return;
    if (blocked) {
      setTitleCheckError(`书名未通过全网深度查重：${blocked}`);
      return;
    }
    // 部分站点没查到：先把提醒亮给作者，再点一次才立项
    if (note && titleCheckNote === null) {
      setTitleCheckNote(note);
      return;
    }
    await onConfirm(
      {
        blueprintId: blueprint.id,
        mode,
        ...(mode === 'apply-current' ? { chapterMergeMode } : {}),
        chosenTitle: title,
        targetChapterWords,
        startChapterNo: forceChapterOne ? 1 : initialStartChapterNo,
      },
      autoStartWrite,
    );
  }

  return {
    bestDefaultTitle,
    chosenTitle,
    setChosenTitle,
    mode,
    setMode,
    chapterMergeMode,
    setChapterMergeMode,
    targetChapterWords,
    setTargetChapterWords,
    autoStartWrite,
    setAutoStartWrite,
    confirmingReplace,
    forceChapterOne,
    checkingTitle,
    titleCheckError,
    titleCheckNote,
    handleSubmit,
  };
}
