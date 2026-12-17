// 短剧契约：分镜、角色视觉、剧集与渲染流水线请求。
export type DramaAspectRatio = '9:16' | '16:9' | '3:4';

export type DramaVisualStyle =
  | 'cinematic-live'
  | 'guofeng-anime'
  | 'cyberpunk-3d'
  | 'dark-suspense'
  | 'urban-romance';

export type DramaCameraMotion =
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'static';

export type DramaRenderEngine = 'comfyui' | 'local-storyboard';
export type DramaShotStatus = 'pending' | 'queued' | 'rendering' | 'done' | 'error';

export interface DramaCharacterVisual {
  name: string;
  role: string;
  appearanceZh: string;
  appearanceEn: string;
}

export interface DramaShot {
  id: string;
  shotNo: number;
  title: string;
  sceneLocation: string;
  characters: string[];
  cameraMotion: DramaCameraMotion;
  durationSec: number;
  speaker: string;
  narration: string;
  visualPromptZh: string;
  visualPromptEn: string;
  negativePrompt: string;
  seed: number;
  status: DramaShotStatus;
  mediaKind?: 'image' | 'video';
  mediaPath?: string;
  audioPath?: string;
  comfyPromptId?: string;
  errorMessage?: string;
}

export interface DramaEpisode {
  id: string;
  projectId: string;
  sourceChapterId?: string;
  title: string;
  hookLine: string;
  aspectRatio: DramaAspectRatio;
  visualStyle: DramaVisualStyle;
  renderEngine: DramaRenderEngine;
  characterBible: DramaCharacterVisual[];
  shots: DramaShot[];
  finalVideoPath?: string;
  srtPath?: string;
  bundleDir?: string;
  totalDurationSec: number;
  createdAt: string;
  updatedAt: string;
}

export interface DramaStoryboardRequest {
  readonly chapterId?: string;
  readonly customTitle?: string;
  readonly customScript?: string;
  readonly shotCount?: number;
  readonly aspectRatio: DramaAspectRatio;
  readonly visualStyle: DramaVisualStyle;
  readonly useLlm: boolean;
}

export interface DramaRenderShotRequest {
  readonly episodeId: string;
  readonly shotId: string;
  readonly engine: DramaRenderEngine;
  readonly newSeed?: boolean;
}

export interface DramaComposeRequest {
  readonly episodeId: string;
  readonly enableTts: boolean;
  readonly enableSubtitleBurn: boolean;
}

export interface DramaOneClickRequest {
  readonly episodeId?: string;
  readonly chapterId?: string;
  readonly customTitle?: string;
  readonly customScript?: string;
  readonly shotCount?: number;
  readonly aspectRatio: DramaAspectRatio;
  readonly visualStyle: DramaVisualStyle;
  readonly engine: DramaRenderEngine;
  readonly useLlm: boolean;
  readonly enableTts: boolean;
  readonly enableSubtitleBurn: boolean;
}

export interface VideoPipelineProgressEvent {
  readonly episodeId: string;
  readonly stage: 'storyboard' | 'tts' | 'render' | 'compose' | 'done' | 'cancelled' | 'error';
  readonly shotNo?: number;
  readonly totalShots: number;
  readonly percent: number;
  readonly message: string;
  readonly episode?: DramaEpisode;
}
