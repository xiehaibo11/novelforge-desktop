import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type {
  AppSettings,
  ChapterItem,
  DramaAspectRatio,
  DramaRenderEngine,
  DramaVisualStyle,
} from '@shared/types';
import type { SourceMode } from './constants';

export interface StoryboardFormOptions {
  readonly chapters: ChapterItem[];
  readonly initialChapterId?: string | null;
  readonly hasLlmConfigured: boolean;
  readonly settings: AppSettings;
}

export interface StoryboardFormState {
  readonly sourceMode: SourceMode;
  readonly setSourceMode: Dispatch<SetStateAction<SourceMode>>;
  readonly selectedChapterId: string;
  readonly setSelectedChapterId: Dispatch<SetStateAction<string>>;
  readonly customTitle: string;
  readonly setCustomTitle: Dispatch<SetStateAction<string>>;
  readonly customScript: string;
  readonly setCustomScript: Dispatch<SetStateAction<string>>;
  readonly shotCount: number;
  readonly setShotCount: Dispatch<SetStateAction<number>>;
  readonly aspectRatio: DramaAspectRatio;
  readonly setAspectRatio: Dispatch<SetStateAction<DramaAspectRatio>>;
  readonly visualStyle: DramaVisualStyle;
  readonly setVisualStyle: Dispatch<SetStateAction<DramaVisualStyle>>;
  readonly renderEngine: DramaRenderEngine;
  readonly setRenderEngine: Dispatch<SetStateAction<DramaRenderEngine>>;
  readonly useLlmStoryboard: boolean;
  readonly setUseLlmStoryboard: Dispatch<SetStateAction<boolean>>;
  readonly enableTts: boolean;
  readonly setEnableTts: Dispatch<SetStateAction<boolean>>;
  readonly enableSubtitleBurn: boolean;
  readonly setEnableSubtitleBurn: Dispatch<SetStateAction<boolean>>;
}

export function useStoryboardForm({
  chapters,
  initialChapterId,
  hasLlmConfigured,
  settings,
}: StoryboardFormOptions): StoryboardFormState {
  // One-click generation controls
  const [sourceMode, setSourceMode] = useState<'chapter' | 'custom'>('chapter');
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    () => initialChapterId || chapters[0]?.id || '',
  );
  const [customTitle, setCustomTitle] = useState<string>('');
  const [customScript, setCustomScript] = useState<string>('');
  const [shotCount, setShotCount] = useState<number>(6);
  const [aspectRatio, setAspectRatio] = useState<DramaAspectRatio>(
    () => settings.comfyui?.aspectRatio ?? '9:16',
  );
  const [visualStyle, setVisualStyle] = useState<DramaVisualStyle>(
    () => settings.comfyui?.visualStyle ?? 'cinematic-live',
  );
  const [renderEngine, setRenderEngine] = useState<DramaRenderEngine>('local-storyboard');
  const [useLlmStoryboard, setUseLlmStoryboard] = useState<boolean>(hasLlmConfigured);
  const [enableTts, setEnableTts] = useState<boolean>(true);
  const [enableSubtitleBurn, setEnableSubtitleBurn] = useState<boolean>(
    () => settings.comfyui?.enableSubtitleBurn ?? true,
  );
  return {
    sourceMode,
    setSourceMode,
    selectedChapterId,
    setSelectedChapterId,
    customTitle,
    setCustomTitle,
    customScript,
    setCustomScript,
    shotCount,
    setShotCount,
    aspectRatio,
    setAspectRatio,
    visualStyle,
    setVisualStyle,
    renderEngine,
    setRenderEngine,
    useLlmStoryboard,
    setUseLlmStoryboard,
    enableTts,
    setEnableTts,
    enableSubtitleBurn,
    setEnableSubtitleBurn,
  };
}
