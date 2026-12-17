import { useEffect, useMemo } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import { DEFAULT_COMFYUI_CONFIG } from '@shared/constants';
import type {
  AppSettings,
  ChapterItem,
  ComfyUiConfig,
  DramaEpisode,
  DramaShot,
  NovelProject,
  VideoPipelineProgressEvent,
} from '@shared/types';
import type { SourceMode } from './constants';

export interface VideoDramaSyncOptions {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly resetVersion: number;
  readonly settings: AppSettings;
  readonly chapters: ChapterItem[];
  readonly episodes: DramaEpisode[];
  readonly initialChapterId?: string | null;
  readonly onInitialChapterConsumed?: () => void;
  readonly onEpisodesUpdated: (episodes: DramaEpisode[]) => void;
  readonly onRunningStateChange?: (info: { active: boolean; label: string } | null) => void;
  readonly isMountedRef: MutableRefObject<boolean>;
  readonly projectIdRef: MutableRefObject<string>;
  readonly runningPipeline: boolean;
  readonly composingVideo: boolean;
  readonly renderingShotId: string | null;
  readonly progress: VideoPipelineProgressEvent | null;
  readonly selectedChapterId: string;
  readonly activeEpisodeId: string | null;
  readonly setComfyDraft: Dispatch<SetStateAction<ComfyUiConfig>>;
  readonly setSourceMode: Dispatch<SetStateAction<SourceMode>>;
  readonly setCustomTitle: Dispatch<SetStateAction<string>>;
  readonly setCustomScript: Dispatch<SetStateAction<string>>;
  readonly setProgress: Dispatch<SetStateAction<VideoPipelineProgressEvent | null>>;
  readonly setSelectedChapterId: Dispatch<SetStateAction<string>>;
  readonly setActiveEpisodeId: Dispatch<SetStateAction<string | null>>;
  readonly setEditingShots: Dispatch<SetStateAction<DramaShot[] | null>>;
  readonly setShotsDirty: Dispatch<SetStateAction<boolean>>;
  readonly setMediaCacheKey: Dispatch<SetStateAction<string>>;
}

/** 副作用与派生的当前分集；effect 顺序与原视图一致，不可调换。 */
export function useVideoDramaSync(options: VideoDramaSyncOptions): DramaEpisode | null {
  const {
    api,
    project,
    resetVersion,
    settings,
    chapters,
    episodes,
    initialChapterId,
    onInitialChapterConsumed,
    onEpisodesUpdated,
    onRunningStateChange,
    isMountedRef,
    projectIdRef,
    runningPipeline,
    composingVideo,
    renderingShotId,
    progress,
    selectedChapterId,
    activeEpisodeId,
    setComfyDraft,
    setSourceMode,
    setCustomTitle,
    setCustomScript,
    setProgress,
    setSelectedChapterId,
    setActiveEpisodeId,
    setEditingShots,
    setShotsDirty,
    setMediaCacheKey,
  } = options;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setComfyDraft({
      ...DEFAULT_COMFYUI_CONFIG,
      ...(settings.comfyui ?? {}),
    });
  }, [settings.comfyui]);

  // 切换作品或用新融书蓝图覆盖立项时，清空旧书自定义剧本、进度条与分集选择缓存
  useEffect(() => {
    setCustomTitle('');
    setCustomScript('');
    setSourceMode('chapter');
    setProgress(null);
    setSelectedChapterId(chapters[0]?.id ?? '');
    setActiveEpisodeId(episodes[0]?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, resetVersion]);

  useEffect(() => {
    if (initialChapterId && chapters.some((c) => c.id === initialChapterId)) {
      setSourceMode('chapter');
      setSelectedChapterId(initialChapterId);
      onInitialChapterConsumed?.();
    } else if (chapters.length === 0) {
      setSelectedChapterId('');
    } else if (!chapters.some((c) => c.id === selectedChapterId)) {
      setSelectedChapterId(chapters[0].id);
    }
  }, [chapters, initialChapterId, onInitialChapterConsumed, selectedChapterId]);

  useEffect(() => {
    if (episodes.length > 0 && !episodes.some((ep) => ep.id === activeEpisodeId)) {
      setActiveEpisodeId(episodes[0].id);
    } else if (episodes.length === 0) {
      setActiveEpisodeId(null);
    }
  }, [activeEpisodeId, episodes]);

  const activeEpisode = useMemo(
    () => episodes.find((ep) => ep.id === activeEpisodeId) ?? episodes[0] ?? null,
    [activeEpisodeId, episodes],
  );

  useEffect(() => {
    setEditingShots(activeEpisode ? activeEpisode.shots.map((s) => ({ ...s })) : null);
    setShotsDirty(false);
  }, [activeEpisode]);

  // Subscribe to live pipeline progress from main process (strictly scoped to current project)
  useEffect(() => {
    const unsubscribe = api.onVideoProgress((evt) => {
      if (!isMountedRef.current) return;
      if (evt.episode && evt.episode.projectId !== projectIdRef.current) {
        return;
      }
      setProgress(evt);
      if (evt.episode) {
        const updatedEp = evt.episode;
        const nextList = [updatedEp, ...episodes.filter((ep) => ep.id !== updatedEp.id)];
        onEpisodesUpdated(nextList);
        setActiveEpisodeId(updatedEp.id);
        setMediaCacheKey(String(Date.now()));
      }
    });
    return unsubscribe;
  }, [api, episodes, onEpisodesUpdated]);

  // 同步后台制片状态至全局顶栏，切换其他标签页时短剧继续渲染不中断
  useEffect(() => {
    if (!onRunningStateChange) return;
    if (!runningPipeline && !composingVideo && !renderingShotId) {
      onRunningStateChange(null);
      return;
    }
    const label = progress
      ? progress.shotNo
        ? `第${progress.shotNo}/${progress.totalShots}镜 (${progress.percent}%)`
        : `${progress.percent}%`
      : '渲染合成中…';
    onRunningStateChange({ active: true, label });
  }, [composingVideo, onRunningStateChange, progress, renderingShotId, runningPipeline]);

  return activeEpisode;
}
