// 连续写作：写完一章接着记账、规划、写下一章，直到作者点「停止」。AI 写哪一章和作者正在看哪一章互不影响。
import { chapterHold } from '@shared/chapterIntegrity';
import { useEffect, useState } from 'react';
import type { ChapterItem } from '@shared/types';
import { createPlaceholderChapter, replaceWith } from './writerStudioHelpers';
import type { ChapterGenerateAction, ChapterListActions, ContinuousWritingActions, GenerateArgs, LedgerActions, WriterStudioShared } from './writerStudioTypes';

const AUTO_NEXT_KEY = 'nf-auto-next-chapter';

function readAutoNext(): boolean {
  try {
    return window.localStorage.getItem(AUTO_NEXT_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function useContinuousWriting(ctx: WriterStudioShared & ChapterListActions & LedgerActions & ChapterGenerateAction): ContinuousWritingActions {
  const {
    api, storyLedger, preferredTargetWords, autoWriteChapterId, onAutoWriteConsumed, onNotify, onSelectChapterId, isMountedRef, stopRequestedRef,
    projectIdRef, activeChapter, activeChapterIdRef, chaptersRef, targetChapterWordsRef, generatingMode, writingChapterId, setWritingChapterId,
    isDirty, buildUpdatedActiveChapter, persistChapterList, handleExtractLedger, generateChapter,
  } = ctx;
  // 下一步要做的事：写这一章（write），或这一章写完了、接着写下一章（next）
  const [queued, setQueued] = useState<{ readonly chapterId: string; readonly step: 'write' | 'next' } | null>(null);
  const [autoNextChapter, setAutoNextChapter] = useState<boolean>(readAutoNext);

  function handleToggleAutoNext(on: boolean): void {
    setAutoNextChapter(on);
    try {
      window.localStorage.setItem(AUTO_NEXT_KEY, on ? 'on' : 'off');
    } catch {
      // 存不下只影响下次打开的默认值
    }
  }

  /** 立刻停下：正在写的章保留已写完的几幕，后面的章不再开写 */
  async function handleStopWriting(): Promise<void> {
    stopRequestedRef.current = true;
    const res = await api.stopWriting();
    if (!res.ok) onNotify(`停止失败：${res.error.message}`, 'error');
  }

  async function handleGenerate(...args: GenerateArgs): Promise<void> {
    const finishedId = await generateChapter(...args);
    if (finishedId && isMountedRef.current) setQueued({ chapterId: finishedId, step: 'next' });
  }

  /** 某一章的最新内容：正在看的章以编辑器为准，里面可能有没保存的改动 */
  function latestOf(chapterId: string): ChapterItem | null {
    if (activeChapter?.id === chapterId) return buildUpdatedActiveChapter();
    return chaptersRef.current.find((ch) => ch.id === chapterId) ?? null;
  }

  function chapterAfter(chapterId: string): ChapterItem | undefined {
    const idx = chaptersRef.current.findIndex((ch) => ch.id === chapterId);
    return idx >= 0 ? chaptersRef.current[idx + 1] : undefined;
  }

  /**
   * 写下一章：这一章写过但还没做过账本同步时先同步（记下真实发生的事、新角色和伏笔），再写下一章（没有就新建）。
   * 作者正看着这一章就跟着切过去；看的是别的章就留在原处，AI 在后台写。这一章空着时只切换、不跳写，防止断档。
   */
  async function writeNextAfter(current: ChapterItem | null): Promise<void> {
    if (!current || writingChapterId !== null) return;
    const hold = chapterHold(current);
    if (hold && current.publishStatus !== 'published') {
      onNotify(`请先核对本章。${hold}`, 'error');
      return;
    }
    const hasContent = current.content.trim().length > 0;
    if (!chapterAfter(current.id) && !hasContent) return;
    const originProjectId = projectIdRef.current;
    const hasUnsaved = activeChapter?.id === current.id && isDirty;
    stopRequestedRef.current = false;
    setWritingChapterId(current.id);
    try {
      const needSync = hasContent && !current.chapterSummary;
      const synced = needSync && (await handleExtractLedger(current));
      if (!isMountedRef.current || projectIdRef.current !== originProjectId) return;
      if (stopRequestedRef.current) {
        onNotify('已停止，没有开写下一章', 'info');
        return;
      }
      if (needSync && !synced) return;
      if (!synced && hasUnsaved && !(await persistChapterList(replaceWith(current)))) return;
      let target = chapterAfter(current.id);
      if (!target) {
        // 已是最后一章：先建一个待规划的空白章并继承上一章卷名，开写前会按前文自动规划高质量标题与细纲
        const created = createPlaceholderChapter(chaptersRef.current.length + 1, current.volumeName);
        if (!(await persistChapterList((latest) => [...latest, created]))) return;
        target = created;
      }
      if (activeChapterIdRef.current === current.id) onSelectChapterId(target.id);
      if (hasContent && target.content.trim().length === 0) setQueued({ chapterId: target.id, step: 'write' });
    } finally {
      if (isMountedRef.current) setWritingChapterId(null);
    }
  }

  // 等写完或切章后的这一轮渲染再走下一步，用的才是刚同步的账本与角色；换了书就找不到这一章，自动作废
  useEffect(() => {
    if (!queued || generatingMode !== null) return;
    setQueued(null);
    const chapter = latestOf(queued.chapterId);
    if (!chapter || stopRequestedRef.current) return;
    if (queued.step === 'next') {
      if (autoNextChapter && !chapterAfter(chapter.id)?.content.trim()) void writeNextAfter(chapter);
    } else if (chapter.content.trim()) {
      onNotify(`第 ${chapter.chapterNo} 章你已经动笔了，AI 没有接着写`, 'info');
    } else {
      void handleGenerate('expand', chapter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queued, generatingMode]);

  // 支持从融书蓝图弹窗勾选「进入后自动写满第 X 章」：强制走四幕重写并读取最新 prop 账本与目标字数，绝不沿用上一本书旧状态
  useEffect(() => {
    if (!autoWriteChapterId || !activeChapter || generatingMode !== null) {
      return;
    }
    if (activeChapter.id !== autoWriteChapterId) {
      return;
    }
    onAutoWriteConsumed?.();
    const targetWordsNow = preferredTargetWords ?? targetChapterWordsRef.current;
    void handleGenerate('expand', activeChapter, targetWordsNow, storyLedger);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoWriteChapterId, activeChapter?.id, generatingMode]);

  return {
    handleGenerate,
    handleWriteNextChapter: () => writeNextAfter(buildUpdatedActiveChapter()),
    isWriting: writingChapterId !== null || generatingMode !== null || queued !== null,
    handleStopWriting,
    autoNextChapter,
    handleToggleAutoNext,
  };
}
