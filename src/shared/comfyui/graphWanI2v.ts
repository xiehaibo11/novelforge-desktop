import type { ComfyPromptGraph, ComfyWorkflowInjectionParams } from './graphTypes';

export function buildWanI2vGraph(params: ComfyWorkflowInjectionParams): ComfyPromptGraph {
  return {
    '1': {
      class_type: 'UNETLoader',
      inputs: {
        unet_name: params.unetName || 'wan2.1_i2v_480p_14B_fp8_e4m3fn.safetensors',
        weight_dtype: 'fp8_e4m3fn',
      },
      _meta: { title: 'Load Wan I2V Model' },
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
      class_type: 'CLIPVisionLoader',
      inputs: {
        clip_name: 'clip_vision_h.safetensors',
      },
      _meta: { title: 'Load CLIP Vision' },
    },
    '5': {
      class_type: 'LoadImage',
      inputs: {
        image: params.uploadedImageName || 'novelforge_keyframe.png',
      },
      _meta: { title: 'Load Reference Keyframe' },
    },
    '6': {
      class_type: 'CLIPVisionEncode',
      inputs: {
        clip_vision: ['4', 0],
        image: ['5', 0],
      },
      _meta: { title: 'CLIP Vision Encode' },
    },
    '7': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: params.prompt,
        clip: ['2', 0],
      },
      _meta: { title: 'Positive Prompt' },
    },
    '8': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: params.negativePrompt,
        clip: ['2', 0],
      },
      _meta: { title: 'Negative Prompt' },
    },
    '9': {
      class_type: 'WanImageToVideo',
      inputs: {
        positive: ['7', 0],
        negative: ['8', 0],
        vae: ['3', 0],
        clip_vision_output: ['6', 0],
        start_image: ['5', 0],
        width: params.width,
        height: params.height,
        length: params.frames,
        batch_size: 1,
      },
      _meta: { title: 'Wan Image To Video' },
    },
    '10': {
      class_type: 'KSampler',
      inputs: {
        seed: params.seed,
        steps: params.steps,
        cfg: params.cfg,
        sampler_name: 'uni_pc',
        scheduler: 'simple',
        denoise: 1,
        model: ['1', 0],
        positive: ['9', 0],
        negative: ['9', 1],
        latent_image: ['9', 2],
      },
      _meta: { title: 'KSampler' },
    },
    '11': {
      class_type: 'VAEDecode',
      inputs: {
        samples: ['10', 0],
        vae: ['3', 0],
      },
      _meta: { title: 'VAE Decode' },
    },
    '12': {
      class_type: 'VHS_VideoCombine',
      inputs: {
        images: ['11', 0],
        frame_rate: params.fps,
        loop_count: 0,
        filename_prefix: 'NovelForge_WanI2V',
        format: 'video/h264-mp4',
        pingpong: false,
        save_output: true,
      },
      _meta: { title: 'Video Combine (MP4)' },
    },
  };
}
