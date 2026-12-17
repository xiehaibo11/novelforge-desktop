import type { ComfyPromptGraph, ComfyWorkflowInjectionParams } from './graphTypes';

export function buildWanT2vGraph(params: ComfyWorkflowInjectionParams): ComfyPromptGraph {
  return {
    '1': {
      class_type: 'UNETLoader',
      inputs: {
        unet_name: params.unetName || 'wan2.1_t2v_1.3B_fp16.safetensors',
        weight_dtype: 'fp8_e4m3fn',
      },
      _meta: { title: 'Load Wan Diffusion Model' },
    },
    '2': {
      class_type: 'CLIPLoader',
      inputs: {
        clip_name: 'umt5_xxl_fp8_e4m3fn_scaled.safetensors',
        type: 'wan',
      },
      _meta: { title: 'Load Wan Text Encoder' },
    },
    '3': {
      class_type: 'VAELoader',
      inputs: {
        vae_name: 'wan_2.1_vae.safetensors',
      },
      _meta: { title: 'Load Wan VAE' },
    },
    '4': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: params.prompt,
        clip: ['2', 0],
      },
      _meta: { title: 'Positive Prompt' },
    },
    '5': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: params.negativePrompt,
        clip: ['2', 0],
      },
      _meta: { title: 'Negative Prompt' },
    },
    '6': {
      class_type: 'EmptyHunyuanLatentVideo',
      inputs: {
        width: params.width,
        height: params.height,
        length: params.frames,
        batch_size: 1,
      },
      _meta: { title: 'Empty Wan Video Latent' },
    },
    '7': {
      class_type: 'KSampler',
      inputs: {
        seed: params.seed,
        steps: params.steps,
        cfg: params.cfg,
        sampler_name: 'uni_pc',
        scheduler: 'simple',
        denoise: 1,
        model: ['1', 0],
        positive: ['4', 0],
        negative: ['5', 0],
        latent_image: ['6', 0],
      },
      _meta: { title: 'KSampler' },
    },
    '8': {
      class_type: 'VAEDecode',
      inputs: {
        samples: ['7', 0],
        vae: ['3', 0],
      },
      _meta: { title: 'VAE Decode' },
    },
    '9': {
      class_type: 'VHS_VideoCombine',
      inputs: {
        images: ['8', 0],
        frame_rate: params.fps,
        loop_count: 0,
        filename_prefix: 'NovelForge_WanT2V',
        format: 'video/h264-mp4',
        pingpong: false,
        save_output: true,
      },
      _meta: { title: 'Video Combine (MP4)' },
    },
  };
}
