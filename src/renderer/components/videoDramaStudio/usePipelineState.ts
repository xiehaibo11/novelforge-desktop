import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { VideoPipelineProgressEvent } from '@shared/types';

export interface PipelineState {
  readonly runningPipeline: boolean;
  readonly setRunningPipeline: Dispatch<SetStateAction<boolean>>;
  readonly generatingStoryboard: boolean;
  readonly setGeneratingStoryboard: Dispatch<SetStateAction<boolean>>;
  readonly composingVideo: boolean;
  readonly setComposingVideo: Dispatch<SetStateAction<boolean>>;
  readonly renderingShotId: string | null;
  readonly setRenderingShotId: Dispatch<SetStateAction<string | null>>;
  readonly progress: VideoPipelineProgressEvent | null;
  readonly setProgress: Dispatch<SetStateAction<VideoPipelineProgressEvent | null>>;
  readonly mediaCacheKey: string;
  readonly setMediaCacheKey: Dispatch<SetStateAction<string>>;
}

export function usePipelineState(): PipelineState {
  // Running job & progress
  const [runningPipeline, setRunningPipeline] = useState<boolean>(false);
  const [generatingStoryboard, setGeneratingStoryboard] = useState<boolean>(false);
  const [composingVideo, setComposingVideo] = useState<boolean>(false);
  const [renderingShotId, setRenderingShotId] = useState<string | null>(null);
  const [progress, setProgress] = useState<VideoPipelineProgressEvent | null>(null);
  const [mediaCacheKey, setMediaCacheKey] = useState<string>(() => String(Date.now()));
  return {
    runningPipeline,
    setRunningPipeline,
    generatingStoryboard,
    setGeneratingStoryboard,
    composingVideo,
    setComposingVideo,
    renderingShotId,
    setRenderingShotId,
    progress,
    setProgress,
    mediaCacheKey,
    setMediaCacheKey,
  };
}
