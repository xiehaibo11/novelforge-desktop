import { useEffect, useState } from 'react';
import type { ChapterItem, ChapterOutlineRationale } from '@shared/types';
import { formatChapterTitle, isPlaceholderChapterTitle } from '@shared/chapterTitle';
import { buildNextOutlineRequest } from './writerStudioHelpers';
import type { ChapterListActions, WriterStudioShared } from './writerStudioTypes';

export interface OutlineFields {
  readonly title: string;
  readonly outlineHook: string;
  readonly outlineConflict: string;
  readonly outlinePayoff: string;
  readonly memeLine: string;
}

export interface OutlineProposal {
  readonly fields: OutlineFields;
  readonly rationale?: ChapterOutlineRationale;
  readonly note?: string;
}

export interface OutlineReviewState {
  readonly chapter: ChapterItem;
  /** 还没定标题：打开后先自动规划一版 */
  readonly needsPlan: boolean;
}

export interface OutlineReview {
  readonly outlineReview: OutlineReviewState | null;
  readonly openOutlineReview: (chapter: ChapterItem) => void;
  /** 切章后等新章成为当前章再打开，保证用的是刚同步的账本与角色 */
  readonly queueOutlineReview: (chapterId: string) => void;
  readonly closeOutlineReview: () => void;
  readonly requestOutlineProposal: () => Promise<OutlineProposal>;
  readonly saveOutline: (fields: OutlineFields) => Promise<ChapterItem | null>;
}

/** 「先确认细纲再开写」：AI 只出方案和理由，作者改好、确认后才落盘开写 */
export function useOutlineReview(ctx: WriterStudioShared & ChapterListActions): OutlineReview {
  const {
    api, project, characters, foreshadows, premiseDraft, ledgerDraft, useLlm, activeChapter, generatingMode,
    chaptersRef, activeChapterIdRef, persistChapterList, setDraftTitle, setDraftHook, setDraftConflict, setDraftPayoff, setDraftMeme,
  } = ctx;
  const [outlineReview, setOutlineReview] = useState<OutlineReviewState | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  function openOutlineReview(chapter: ChapterItem): void {
    setOutlineReview({ chapter, needsPlan: isPlaceholderChapterTitle(chapter.title) });
  }

  useEffect(() => {
    if (!pendingId || !activeChapter || generatingMode !== null || activeChapter.id !== pendingId) return;
    setPendingId(null);
    openOutlineReview(activeChapter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingId, activeChapter?.id, generatingMode]);

  async function requestOutlineProposal(): Promise<OutlineProposal> {
    const target = outlineReview?.chapter;
    if (!target) throw new Error('没有待确认的章节');
    const res = await api.generateNextChapterOutline(
      buildNextOutlineRequest({
        chapterNo: target.chapterNo,
        // 按章节号取前文，不依赖目标章是否已出现在列表里
        priorChapters: chaptersRef.current.filter((c) => c.chapterNo < target.chapterNo),
        project,
        premise: premiseDraft,
        characters,
        foreshadows,
        storyLedger: ledgerDraft,
        useLlm,
      }),
    );
    if (!res.ok) throw new Error(res.error.message);
    const p = res.data.chapter;
    return {
      fields: {
        title: formatChapterTitle(target.chapterNo, p.title),
        outlineHook: p.outlineHook,
        outlineConflict: p.outlineConflict,
        outlinePayoff: p.outlinePayoff,
        memeLine: p.memeLine,
      },
      ...(res.data.rationale ? { rationale: res.data.rationale } : {}),
      ...(res.data.warning ? { note: res.data.warning } : {}),
    };
  }

  async function saveOutline(fields: OutlineFields): Promise<ChapterItem | null> {
    const target = outlineReview?.chapter;
    if (!target) return null;
    // 以打开弹窗时的快照为准：它带着编辑器里尚未保存的正文，列表里的旧版本会把这些字冲掉
    const base = target;
    const saved: ChapterItem = {
      ...base,
      title: formatChapterTitle(base.chapterNo, fields.title),
      outlineHook: fields.outlineHook.trim(),
      outlineConflict: fields.outlineConflict.trim(),
      outlinePayoff: fields.outlinePayoff.trim(),
      memeLine: fields.memeLine.trim(),
      updatedAt: new Date().toISOString(),
    };
    const list = chaptersRef.current.some((c) => c.id === saved.id)
      ? chaptersRef.current.map((c) => (c.id === saved.id ? saved : c))
      : [...chaptersRef.current, saved];
    if (!(await persistChapterList(list, `已保存「${saved.title}」细纲`))) return null;
    setOutlineReview(null);
    if (activeChapterIdRef.current === saved.id) {
      setDraftTitle(saved.title);
      setDraftHook(saved.outlineHook);
      setDraftConflict(saved.outlineConflict);
      setDraftPayoff(saved.outlinePayoff);
      setDraftMeme(saved.memeLine);
    }
    return saved;
  }

  return {
    outlineReview,
    openOutlineReview,
    queueOutlineReview: setPendingId,
    closeOutlineReview: () => setOutlineReview(null),
    requestOutlineProposal,
    saveOutline,
  };
}
