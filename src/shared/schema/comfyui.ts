// ComfyUI 契约：工作流预设、配置与健康状态。
import type { DramaAspectRatio, DramaVisualStyle } from './drama';

export type ComfyUiWorkflowPresetId =
  | 'flux-storyboard-i2v'
  | 'sdxl-anime-drama'
  | 'wan22-t2v'
  | 'wan21-i2v'
  | 'custom-json';

export interface ComfyUiConfig {
  serverUrl: string;
  authHeader: string;
  authToken: string;
  activePresetId: ComfyUiWorkflowPresetId;
  customWorkflowJson: string;
  checkpointName: string;
  unetName: string;
  aspectRatio: DramaAspectRatio;
  visualStyle: DramaVisualStyle;
  steps: number;
  cfg: number;
  fps: number;
  videoFrames: number;
  ttsVoice: string;
  ttsRate: number;
  enableSubtitleBurn: boolean;
  pollTimeoutSec: number;
}

export interface ComfyUiHealthStatus {
  readonly connected: boolean;
  readonly serverUrl: string;
  readonly discoveredServerUrl?: string;
  readonly localInstallPath?: string;
  readonly comfyVersion?: string;
  readonly gpuName?: string;
  readonly vramTotalGb?: number;
  readonly vramFreeGb?: number;
  readonly queueRunning: number;
  readonly queuePending: number;
  readonly availableCheckpoints: readonly string[];
  readonly availableUnets: readonly string[];
  readonly hasVideoHelperSuite: boolean;
  readonly ffmpegAvailable: boolean;
  readonly ttsAvailable: boolean;
  readonly error?: string;
  readonly checkedAt: string;
}
