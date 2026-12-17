// ComfyUI 默认值：默认配置。
import type { ComfyUiConfig } from '../types';

export const DEFAULT_COMFYUI_CONFIG: ComfyUiConfig = {
  serverUrl: 'http://127.0.0.1:8188',
  authHeader: 'Authorization',
  authToken: '',
  activePresetId: 'flux-storyboard-i2v',
  customWorkflowJson: '',
  checkpointName: 'sd_xl_base_1.0.safetensors',
  unetName: 'wan2.1_t2v_1.3B_fp16.safetensors',
  aspectRatio: '9:16',
  visualStyle: 'cinematic-live',
  steps: 20,
  cfg: 7,
  fps: 24,
  videoFrames: 49,
  ttsVoice: 'Tingting',
  ttsRate: 195,
  enableSubtitleBurn: true,
  pollTimeoutSec: 600,
};
