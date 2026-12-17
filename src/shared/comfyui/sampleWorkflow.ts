import type { ComfyUiWorkflowPresetId } from '../types';
import { buildComfyWorkflowPrompt } from './buildPrompt';


export function getSampleCustomWorkflowJson(
  presetId: Exclude<ComfyUiWorkflowPresetId, 'custom-json'> = 'flux-storyboard-i2v',
): string {
  const sample = buildComfyWorkflowPrompt(
    presetId,
    { customWorkflowJson: '', aspectRatio: '9:16' },
    {
      prompt: '{{PROMPT}}',
      negativePrompt: '{{NEGATIVE_PROMPT}}',
      seed: 12345678,
      width: 768,
      height: 1344,
      steps: 20,
      cfg: 7,
      fps: 24,
      frames: 49,
      checkpointName: '{{CHECKPOINT}}',
      unetName: '{{UNET}}',
      uploadedImageName: '{{IMAGE}}',
    },
  );
  return JSON.stringify(sample, null, 2);
}
