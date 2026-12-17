import type { ComfyPromptGraph, ComfyWorkflowInjectionParams } from './graphTypes';

export function buildCheckpointImageGraph(params: ComfyWorkflowInjectionParams): ComfyPromptGraph {
  return {
    '3': {
      class_type: 'KSampler',
      inputs: {
        seed: params.seed,
        steps: params.steps,
        cfg: params.cfg,
        sampler_name: 'euler',
        scheduler: 'normal',
        denoise: 1,
        model: ['4', 0],
        positive: ['6', 0],
        negative: ['7', 0],
        latent_image: ['5', 0],
      },
      _meta: { title: 'KSampler' },
    },
    '4': {
      class_type: 'CheckpointLoaderSimple',
      inputs: {
        ckpt_name: params.checkpointName || 'sd_xl_base_1.0.safetensors',
      },
      _meta: { title: 'Load Checkpoint' },
    },
    '5': {
      class_type: 'EmptyLatentImage',
      inputs: {
        width: params.width,
        height: params.height,
        batch_size: 1,
      },
      _meta: { title: 'Empty Latent Image' },
    },
    '6': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: params.prompt,
        clip: ['4', 1],
      },
      _meta: { title: 'CLIP Text Encode (Positive)' },
    },
    '7': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: params.negativePrompt,
        clip: ['4', 1],
      },
      _meta: { title: 'CLIP Text Encode (Negative)' },
    },
    '8': {
      class_type: 'VAEDecode',
      inputs: {
        samples: ['3', 0],
        vae: ['4', 2],
      },
      _meta: { title: 'VAE Decode' },
    },
    '9': {
      class_type: 'SaveImage',
      inputs: {
        filename_prefix: 'NovelForge_Shot',
        images: ['8', 0],
      },
      _meta: { title: 'Save Image' },
    },
  };
}
