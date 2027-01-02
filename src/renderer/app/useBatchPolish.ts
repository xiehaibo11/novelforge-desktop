import { useCallback, useRef, useState } from 'react';
import { reconcileChapterEvents } from '@shared/chapterMemory';
import { polishSkipReason } from '@shared/chapterPolish';
import type { DesktopApi } from '@shared/ipc';
import type { ChapterItem } from '@shared/types';
import type { AppNotify } from './appTypes';
import type { AppSession } from './useAppSession';

/** 同时精修几章：每章自己还会开几路 AI，再多会员通道就吃不消 */
const WORKERS = 2;
/** 连着失败这么多章就停，多半是断网或额度用完，不必一章章试到底 */
const MAX_FAILS_IN_A_ROW = 2;

interface PolishState {
  readonly running: boolean;
  readonly stopping: boolean;
  readonly done: number;
  readonly total: number;
  readonly busyIds: readonly string[];
  /** 每一章的处理结果，显示在发布队列里 */
  readonly notes: Readonly<Record<string, string>>;
}

export interface BatchPolish extends PolishState {
  readonly start: (chapterIds: readonly string[]) => Promise<void>;
  readonly stop: () => void;
  readonly swap: (chapterId: string) => Promise<void>;
}

const IDLE: PolishState = { running: false, stopping: false, done: 0, total: 0, busyIds: [], notes: {} };

/** 发布中心的一键精修。放在外壳里，切到别的页面也接着修 */
export function useBatchPolish(api: DesktopApi, session: AppSession, notify: AppNotify): BatchPolish {
  const { workspace, setWorkspace, projectIdRef } = session;
  const [state, setState] = useState<PolishState>(IDLE);
  const runningRef = useRef(false);
  const stopRef = useRef(false);
  const project = workspace?.project;
  const chapters = workspace?.chapters;

  const putChapter = useCallback(
    (projectId: string, chapter: ChapterItem): void =>
      setWorkspace((prev) => {
        if (!prev || prev.project.id !== projectId) return prev;
        const next = prev.chapters.map((c) => c.id === chapter.id ? chapter : c);
        return { ...prev, chapters: next, storyLedger: reconcileChapterEvents(prev.storyLedger, prev.chapters, next) };
      }),
    [setWorkspace],
  );

  const start = async (chapterIds: readonly string[]): Promise<void> => {
    if (runningRef.current || !project || !chapters) return;
    const projectId = project.id;
    const picked = chapters.filter((c) => chapterIds.includes(c.id));
    const queue = picked.filter((c) => polishSkipReason(c) === null);
    if (queue.length === 0) {
      notify('选中的章节都不用精修：没有正文、已经发布，或者已经精修过', 'info');
      return;
    }
    const total = queue.length;
    runningRef.current = true;
    stopRef.current = false;
    setState({ ...IDLE, running: true, total });

    let changed = 0;
    let fails = 0;
    let failsInARow = 0;
    let lastError = '';
    const worker = async (): Promise<void> => {
      while (!stopRef.current && failsInARow < MAX_FAILS_IN_A_ROW && projectIdRef.current === projectId) {
        const chapter = queue.shift();
        if (!chapter) return;
        setState((s) => ({ ...s, busyIds: [...s.busyIds, chapter.id] }));
        let note: string;
        try {
          const res = await api.polishChapter(projectId, chapter.id);
          if (!res.ok) throw new Error(res.error.message);
          failsInARow = 0;
          const { beforeScore, afterScore, changedCount, factFixes, factCheckFailed } = res.data;
          const done = [
            ...(factFixes.length > 0 ? [`和前文对上 ${factFixes.length} 处`] : []),
            ...(changedCount > 0 ? [`改了 ${changedCount} 段`] : []),
          ];
          if (done.length > 0) changed += 1;
          note = done.length > 0 ? `${done.join('，')}，AI 味 ${beforeScore} → ${afterScore}` : `没有要改的，AI 味 ${afterScore}`;
          if (factCheckFailed) note += '。没和前文核对成，发布前自己看一眼人名和称呼';
          putChapter(projectId, res.data.chapter);
        } catch (err: unknown) {
          fails += 1;
          failsInARow += 1;
          lastError = err instanceof Error ? err.message : '精修失败';
          note = `没有改：${lastError}`;
        }
        setState((s) => ({
          ...s,
          done: s.done + 1,
          busyIds: s.busyIds.filter((id) => id !== chapter.id),
          notes: { ...s.notes, [chapter.id]: note },
        }));
      }
    };
    await Promise.all(Array.from({ length: WORKERS }, worker));

    runningRef.current = false;
    setState((s) => ({ ...s, running: false, stopping: false }));
    const left = queue.length > 0 ? `，还有 ${queue.length} 章没修` : '';
    const failed = fails > 0 ? `，${fails} 章没改成（${lastError}）` : '';
    notify(`一键精修${left ? '停下了' : '完成'}：改好 ${changed} 章${failed}${left}`, fails > 0 ? 'error' : 'success');
  };

  const stop = (): void => {
    stopRef.current = true;
    setState((s) => ({ ...s, stopping: true }));
  };

  const swap = async (chapterId: string): Promise<void> => {
    if (!project) return;
    const res = await api.swapPolishedChapter(project.id, chapterId);
    if (!res.ok) {
      notify(`没有换成：${res.error.message}`, 'error');
      return;
    }
    putChapter(project.id, res.data);
    setState((s) => ({ ...s, notes: { ...s.notes, [chapterId]: res.data.otherVersion?.polishedAt ? '已换回精修版' : '已换回原文' } }));
  };

  return { ...state, start, stop, swap };
}
