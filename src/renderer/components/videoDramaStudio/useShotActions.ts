import { useCallback } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type {
  DramaEpisode,
  DramaRenderEngine,
  DramaShot,
} from '@shared/types';

export interface ShotActionsOptions {
  readonly api: DesktopApi;
  readonly activeEpisode: DramaEpisode | null;
  readonly episodes: DramaEpisode[];
  readonly editingShots: DramaShot[] | null;
  readonly shotsDirty: boolean;
  readonly renderEngine: DramaRenderEngine;
  readonly enableTts: boolean;
  readonly enableSubtitleBurn: boolean;
  readonly isMountedRef: MutableRefObject<boolean>;
  /** 当前书 id（ref），异步结果回来时用于判断是否仍属于当前书。 */
  readonly projectIdRef: MutableRefObject<string>;
  readonly busy: boolean;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
  readonly onEpisodesUpdated: (episodes: DramaEpisode[]) => void;
  readonly setActiveEpisodeId: Dispatch<SetStateAction<string | null>>;
  readonly setMediaCacheKey: Dispatch<SetStateAction<string>>;
  readonly setSavingShots: Dispatch<SetStateAction<boolean>>;
  readonly setShotsDirty: Dispatch<SetStateAction<boolean>>;
  readonly setRenderingShotId: Dispatch<SetStateAction<string | null>>;
  readonly setComposingVideo: Dispatch<SetStateAction<boolean>>;
}

export interface ShotActions {
  /** 仅接受当前书的分集；返回 false 表示分集属于其他书，未写入本地。 */
  readonly upsertEpisodeLocal: (ep: DramaEpisode) => boolean;
  readonly handleSaveShotEdits: () => Promise<boolean>;
  readonly handleRenderSingleShot: (shotId: string, newSeed: boolean) => Promise<void>;
  readonly handleComposeOnly: () => Promise<void>;
  readonly handleCancelJob: () => Promise<void>;
  readonly handleDeleteEpisode: (epId: string) => Promise<void>;
}

/** 分镜保存、单镜渲染、重新合成、中止与分集删除；上移到一键生产的依赖。 */
export function useShotActions(options: ShotActionsOptions): ShotActions {
  const {
    api,
    activeEpisode,
    episodes,
    editingShots,
    shotsDirty,
    renderEngine,
    enableTts,
    enableSubtitleBurn,
    isMountedRef,
    projectIdRef,
    busy,
    onNotify,
    onEpisodesUpdated,
    setActiveEpisodeId,
    setMediaCacheKey,
    setSavingShots,
    setShotsDirty,
    setRenderingShotId,
    setComposingVideo,
  } = options;

  const upsertEpisodeLocal = useCallback(
    (ep: DramaEpisode): boolean => {
      if (ep.projectId !== projectIdRef.current) return false;
      const next = [ep, ...episodes.filter((item) => item.id !== ep.id)];
      onEpisodesUpdated(next);
      setActiveEpisodeId(ep.id);
      setMediaCacheKey(String(Date.now()));
      return true;
    },
    [episodes, onEpisodesUpdated],
  );

  async function handleSaveShotEdits(): Promise<boolean> {
    if (!activeEpisode || !editingShots) return true;
    // 渲染/合成进行中主进程会写入新素材，此时用旧快照整表保存会丢失 mediaPath
    if (busy) {
      onNotify('渲染或合成进行中，暂不能保存分镜，请等待完成后再保存', 'info');
      return false;
    }
    const originProjectId = projectIdRef.current;
    setSavingShots(true);
    try {
      const totalDurationSec = Number(
        editingShots.reduce((sum, s) => sum + (s.durationSec || 4), 0).toFixed(1),
      );
      const updatedEp: DramaEpisode = {
        ...activeEpisode,
        shots: editingShots,
        totalDurationSec,
        updatedAt: new Date().toISOString(),
      };
      const nextList = episodes.map((ep) => (ep.id === updatedEp.id ? updatedEp : ep));
      const res = await api.saveDramaEpisodes(nextList, originProjectId);
      if (!isMountedRef.current) return false;
      if (projectIdRef.current !== originProjectId) {
        onNotify('已切换到其他作品，分镜已保存到原作品', 'info');
        return false;
      }
      if (res.ok) {
        onEpisodesUpdated(res.data);
        setShotsDirty(false);
        onNotify('分镜台词与 ComfyUI 提示词已保存', 'success');
        return true;
      }
      onNotify(`保存分镜失败：${res.error.message}`, 'error');
      return false;
    } finally {
      if (isMountedRef.current) {
        setSavingShots(false);
      }
    }
  }

  async function handleRenderSingleShot(shotId: string, newSeed: boolean): Promise<void> {
    if (!activeEpisode) return;
    if (shotsDirty) {
      const saved = await handleSaveShotEdits();
      if (!saved) return;
    }
    setRenderingShotId(shotId);
    try {
      const res = await api.renderDramaShot({
        episodeId: activeEpisode.id,
        shotId,
        engine: renderEngine,
        newSeed,
      });
      if (!isMountedRef.current) return;
      if (res.ok) {
        if (upsertEpisodeLocal(res.data)) {
          onNotify(newSeed ? '已换新随机种子重绘该镜头' : '单镜渲染完成', 'success');
        } else {
          onNotify('已切换到其他作品，镜头渲染结果已保存到原作品', 'info');
        }
      } else {
        onNotify(`单镜渲染失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setRenderingShotId(null);
      }
    }
  }

  async function handleComposeOnly(): Promise<void> {
    if (!activeEpisode) return;
    if (shotsDirty) {
      const saved = await handleSaveShotEdits();
      if (!saved) return;
    }
    setComposingVideo(true);
    try {
      const res = await api.composeDramaEpisode({
        episodeId: activeEpisode.id,
        enableTts,
        enableSubtitleBurn,
      });
      if (!isMountedRef.current) return;
      if (res.ok) {
        if (upsertEpisodeLocal(res.data)) {
          onNotify(`已重新合成短剧成片 MP4（${res.data.totalDurationSec} 秒）`, 'success');
        } else {
          onNotify('已切换到其他作品，成片已保存到原作品', 'info');
        }
      } else {
        onNotify(`合成成片失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setComposingVideo(false);
      }
    }
  }

  async function handleCancelJob(): Promise<void> {
    const res = await api.cancelVideoJob();
    if (res.ok && res.data.cancelled) {
      onNotify('已发送中止指令，正在停止渲染任务…', 'info');
    }
  }

  async function handleDeleteEpisode(epId: string): Promise<void> {
    const originProjectId = projectIdRef.current;
    const next = episodes.filter((ep) => ep.id !== epId);
    const res = await api.saveDramaEpisodes(next, originProjectId);
    if (!isMountedRef.current) return;
    if (projectIdRef.current !== originProjectId) {
      onNotify('已切换到其他作品，分集删除已写入原作品', 'info');
      return;
    }
    if (res.ok) {
      onEpisodesUpdated(res.data);
      onNotify('已删除该短剧分集记录', 'info');
    } else {
      onNotify(`删除分集失败：${res.error.message}`, 'error');
    }
  }

  return {
    upsertEpisodeLocal,
    handleSaveShotEdits,
    handleRenderSingleShot,
    handleComposeOnly,
    handleCancelJob,
    handleDeleteEpisode,
  };
}
