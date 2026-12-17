import { useEffect, useMemo } from 'react';
import { DEFAULT_PUBLISH_CONFIG } from '@shared/constants';
import type { PublishCenterViewProps, PublishFormState, PublishStats } from './types';
import { countWords } from './publishHelpers';
import type { ChapterItem } from '@shared/types';

export interface PublishSyncState {
  readonly activePortalChapter: ChapterItem | null;
  readonly stats: PublishStats;
}

/** 挂载/切换作品/章节变化时的副作用与派生统计；effect 顺序与原视图一致。 */
export function usePublishSync(options: PublishCenterViewProps, form: PublishFormState): PublishSyncState {
  const { api, project, chapters, settings, resetVersion = 0, initialSubTab = null, onInitialSubTabConsumed } = options;
  const {
    isMountedRef,
    portalOpenRef,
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

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (portalOpenRef.current) {
        portalOpenRef.current = false;
        void api.closeCreatorPortal();
      }
    };
  }, [api]);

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
    setSelectedIds(
      chapters
        .filter((c) => countWords(c.content) > 0 && c.publishStatus !== 'published')
        .map((c) => c.id),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, resetVersion]);

  useEffect(() => {
    if (chapters.length === 0) {
      setPortalChapterId('');
    } else if (!chapters.some((c) => c.id === portalChapterId)) {
      const nextUnpub = chapters.find((c) => c.publishStatus !== 'published') ?? chapters[0];
      setPortalChapterId(nextUnpub.id);
    }
    setSelectedIds((prev) => prev.filter((id) => chapters.some((c) => c.id === id)));
  }, [chapters, portalChapterId]);

  const activePortalChapter = useMemo(
    () => chapters.find((c) => c.id === portalChapterId) ?? chapters[0] ?? null,
    [chapters, portalChapterId],
  );

  const stats = useMemo(() => {
    const totalWords = chapters.reduce((sum, ch) => sum + countWords(ch.content), 0);
    const readyCount = chapters.filter(
      (ch) => countWords(ch.content) >= (pubConfig.minWordCountGate || 2000),
    ).length;
    const scheduledCount = chapters.filter((ch) => ch.publishStatus === 'scheduled').length;
    const publishedCount = chapters.filter((ch) => ch.publishStatus === 'published').length;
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
