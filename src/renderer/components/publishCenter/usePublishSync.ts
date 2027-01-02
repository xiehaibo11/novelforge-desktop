import { useEffect, useMemo } from 'react';
import { DEFAULT_PUBLISH_CONFIG } from '@shared/constants';
import type { PublishCenterViewProps, PublishFormState, PublishStats } from './types';
import { chapterHold } from '@shared/chapterIntegrity';
import { chapterMetrics } from '../../app/chapterMetrics';
import { cappedPendingChapterIds } from './publishHelpers';
import type { ChapterItem } from '@shared/types';

export interface PublishSyncState {
  readonly activePortalChapter: ChapterItem | null;
  readonly stats: PublishStats;
}

/** 挂载/切换作品/章节变化时的副作用与派生统计；effect 顺序与原视图一致。 */
export function usePublishSync(options: PublishCenterViewProps, form: PublishFormState): PublishSyncState {
  const { project, chapters, settings, resetVersion = 0, initialSubTab = null, onInitialSubTabConsumed } = options;
  const {
    isMountedRef,
    setSubTab,
    setSelectedIds,
    setQualityResults,
    setLastPublishResults,
    setBypassGate,
    setAiDisclosureChecked,
    setDefaultVolumeName,
    setPortalChapterId,
    portalChapterId,
    setPubConfig,
    pubConfig,
  } = form;

  // 官方后台是独立系统窗口：切换页面或组件卸载不强行关闭，由作者手动关或点击退出登录
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setPubConfig({
      ...DEFAULT_PUBLISH_CONFIG,
      ...(settings.publishing ?? {}),
    });
  }, [settings.publishing]);

  // 切换作品或用新融书蓝图覆盖立项时，清空旧书质检与发布回执缓存并重新勾选新书待发章节
  useEffect(() => {
    setQualityResults({});
    setLastPublishResults([]);
    setBypassGate(false);
    setAiDisclosureChecked(false);
    setDefaultVolumeName('第一卷');
    const nextUnpub = chapters.find((c) => c.publishStatus !== 'published') ?? chapters[0];
    setPortalChapterId(nextUnpub?.id ?? '');
    setSelectedIds(cappedPendingChapterIds(chapters));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, resetVersion]);

  useEffect(() => {
    if (chapters.length === 0) {
      setPortalChapterId('');
    } else if (!chapters.some((c) => c.id === portalChapterId)) {
      const nextUnpub = chapters.find((c) => c.publishStatus !== 'published') ?? chapters[0];
      setPortalChapterId(nextUnpub.id);
    }
    const pendingIdSet = new Set(
      chapters.filter((c) => c.publishStatus !== 'published' && !chapterHold(c)).map((c) => c.id),
    );
    setSelectedIds((prev) => prev.filter((id) => pendingIdSet.has(id)));
  }, [chapters, portalChapterId]);

  const activePortalChapter = useMemo(
    () => chapters.find((c) => c.id === portalChapterId) ?? chapters[0] ?? null,
    [chapters, portalChapterId],
  );

  const stats = useMemo(() => {
    const { total: totalWords, scheduled: scheduledCount, published: publishedCount, words } = chapterMetrics(chapters);
    const threshold = pubConfig.minWordCountGate || 2000;
    let readyCount = 0;
    for (const chapter of chapters) if ((words.get(chapter.id) ?? 0) >= threshold && !chapterHold(chapter)) readyCount++;
    return { totalWords, readyCount, scheduledCount, publishedCount };
  }, [chapters, pubConfig.minWordCountGate]);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
      onInitialSubTabConsumed?.();
    }
  }, [initialSubTab, onInitialSubTabConsumed]);


  return { activePortalChapter, stats };
}
