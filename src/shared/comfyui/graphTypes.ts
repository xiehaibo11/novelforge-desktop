export interface ComfyWorkflowInjectionParams {
  readonly prompt: string;
  readonly negativePrompt: string;
  readonly seed: number;
  readonly width: number;
  readonly height: number;
  readonly steps: number;
  readonly cfg: number;
  readonly fps: number;
  readonly frames: number;
  readonly checkpointName: string;
  readonly unetName: string;
  readonly uploadedImageName?: string;
}

export type ComfyPromptGraph = Record<
  string,
  {
    class_type: string;
    inputs: Record<string, unknown>;
    _meta?: Record<string, unknown>;
  }
>;

