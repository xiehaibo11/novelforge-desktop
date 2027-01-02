import { useRef } from 'react';
import { chapterHold } from '@shared/chapterIntegrity';
import { MAX_PUBLISH_BATCH } from '@shared/constants';
import type { PublishCenterViewProps, PublishFormState } from './types';
import type { ChapterItem, ChapterQualityGateResult } from '@shared/types';
import { cappedPendingChapterIds, formatDateInput, pendingChapterIds } from './publishHelpers';

export interface ScheduleActions {
  readonly handleToggleSelect: (id: string) => void;
  readonly handleToggleSelectAll: () => void;
  readonly handleAutoSchedule: () => Promise<void>;
  readonly handleRunQualityCheck: () => Promise<void>;
}

/** 连载排期与发布前质检动作。 */
export function useScheduleActions(options: PublishCenterViewProps, form: PublishFormState): ScheduleActions {
  const { api, project, chapters, onChaptersSaved, onNotify } = options;
  const projectIdRef = useRef(project.id);
  projectIdRef.current = project.id;
  const {
    isMountedRef,
    selectedIds,
    setSelectedIds,
    scheduleStartDate,
    chaptersPerDay,
    slotTime1,
    slotTime2,
    defaultVolumeName,
    setSavingSchedule,
    setCheckingQuality,
    setQualityResults,
  } = form;

  function handleToggleSelect(id: string): void {
    if (!selectedIds.includes(id) && selectedIds.length >= MAX_PUBLISH_BATCH) {
      onNotify(`单次最多勾选 ${MAX_PUBLISH_BATCH} 章批量发布，请分批发布`, 'info');
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleToggleSelectAll(): void {
    const allPending = pendingChapterIds(chapters);
    const capped = cappedPendingChapterIds(chapters);
    const allSelected = capped.length > 0 && capped.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(capped);
    if (allPending.length > MAX_PUBLISH_BATCH) {
      onNotify(`当前待发共 ${allPending.length} 章，已按单次上限自动勾选前 ${MAX_PUBLISH_BATCH} 章`, 'info');
    }
  }

  async function handleAutoSchedule(): Promise<void> {
    const targets = chapters.filter((ch) => ch.publishStatus !== 'published' && !chapterHold(ch));
    if (targets.length === 0) {
      onNotify('没有可以排期的章节，请检查发布状态和待核稿提示', 'info');
      return;
    }
    const baseDate = new Date(`${scheduleStartDate}T00:00:00`);
    if (Number.isNaN(baseDate.getTime())) {
      onNotify('请选择有效的起始排期日期', 'error');
      return;
    }

    setSavingSchedule(true);
    try {
      const targetMap = new Map<string, { scheduledAt: string; volumeName: string }>();
      targets.forEach((ch, idx) => {
        const dayOffset =
          chaptersPerDay === 2 ? Math.floor(idx / 2) : chaptersPerDay === 0 ? idx * 2 : idx;
        const slot = chaptersPerDay === 2 && idx % 2 === 1 ? slotTime2 : slotTime1;
        const d = new Date(baseDate.getTime());
        d.setDate(d.getDate() + dayOffset);
        targetMap.set(ch.id, {
          scheduledAt: `${formatDateInput(d)} ${slot}`,
          volumeName: ch.volumeName?.trim() || defaultVolumeName.trim() || '第一卷',
        });
      });

      const updated: ChapterItem[] = chapters.map((ch) => {
        const plan = targetMap.get(ch.id);
        if (!plan) return ch;
        return {
          ...ch,
          volumeName: plan.volumeName,
          scheduledAt: plan.scheduledAt,
          publishStatus: 'scheduled',
          updatedAt: new Date().toISOString(),
        };
      });

      const originProjectId = project.id;
      const res = await api.saveChapters(updated, originProjectId);
      if (!isMountedRef.current) return;
      if (projectIdRef.current !== originProjectId) {
        onNotify('已切换到其他作品，排期已保存到原作品，当前列表未刷新', 'info');
        return;
      }
      if (res.ok) {
        onChaptersSaved(res.data);
        onNotify(`已为 ${targets.length} 个待发章节自动排满连载日历`, 'success');
      } else {
        onNotify(`保存连载排期失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setSavingSchedule(false);
      }
    }
  }

  async function handleRunQualityCheck(): Promise<void> {
    setCheckingQuality(true);
    try {
      const ids = selectedIds.length > 0 ? selectedIds : chapters.map((c) => c.id);
      const res = await api.checkPublishQuality(ids);
      if (!isMountedRef.current) return;
      if (res.ok) {
        const nextMap: Record<string, ChapterQualityGateResult> = {};
        for (const item of res.data) {
          nextMap[item.chapterId] = item;
        }
        setQualityResults((prev) => ({ ...prev, ...nextMap }));
        const passed = res.data.filter((r) => r.passed).length;
        onNotify(
          `发布前质检完成：${passed}/${res.data.length} 章达标可发布`,
          passed === res.data.length ? 'success' : 'info',
        );
      } else {
        onNotify(`质检失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setCheckingQuality(false);
      }
    }
  }

  return { handleToggleSelect, handleToggleSelectAll, handleAutoSchedule, handleRunQualityCheck };
}
