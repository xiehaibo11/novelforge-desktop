import type { DramaAspectRatio, DramaCameraMotion, DramaVisualStyle, ComfyUiWorkflowPresetId } from '@shared/types';

export type StudioSubTab = 'workbench' | 'comfyui';
export type SourceMode = 'chapter' | 'custom';

export const PRESET_ORDER: readonly ComfyUiWorkflowPresetId[] = [
  'flux-storyboard-i2v',
  'sdxl-anime-drama',
  'wan22-t2v',
  'wan21-i2v',
  'custom-json',
];

export const ASPECT_ORDER: readonly DramaAspectRatio[] = ['9:16', '16:9', '3:4'];
export const STYLE_ORDER: readonly DramaVisualStyle[] = [
  'cinematic-live',
  'guofeng-anime',
  'cyberpunk-3d',
  'dark-suspense',
  'urban-romance',
];
export const CAMERA_ORDER: readonly DramaCameraMotion[] = [
  'zoom-in',
  'zoom-out',
  'pan-left',
  'pan-right',
  'static',
];
