import { describe, expect, it } from 'vitest';
import {
  buildComfyWorkflowPrompt,
  getSampleCustomWorkflowJson,
} from '../../src/shared/comfyuiPresets';

describe('ComfyUI Workflow Builder & Injector', () => {
  it('builds valid Wan 2.2 T2V and Flux storyboard API graphs', () => {
    const t2v = buildComfyWorkflowPrompt(
      'wan22-t2v',
      { customWorkflowJson: '', aspectRatio: '9:16' },
      {
        prompt: 'cinematic xianxia hero drawing glowing sword',
        negativePrompt: 'blurry, lowres',
        seed: 777777,
        width: 480,
        height: 832,
        steps: 24,
        cfg: 6.5,
        fps: 24,
        frames: 49,
        checkpointName: 'sd_xl_base_1.0.safetensors',
        unetName: 'wan2.1_t2v_1.3B_fp16.safetensors',
      },
    );

    expect(t2v['1'].class_type).toBe('UNETLoader');
    expect(t2v['6'].inputs.width).toBe(480);
    expect(t2v['6'].inputs.height).toBe(832);
    expect(t2v['6'].inputs.length).toBe(49);
    expect(t2v['4'].inputs.text).toContain('cinematic xianxia hero');
    expect(t2v['7'].inputs.seed).toBe(777777);
    expect(t2v['9'].class_type).toBe('VHS_VideoCombine');
  });

  it('replaces explicit {{PROMPT}} placeholders and auto-detects raw ComfyUI API JSON without placeholders', () => {
    const templateWithPlaceholders = getSampleCustomWorkflowJson('flux-storyboard-i2v');
    const injected = buildComfyWorkflowPrompt(
      'custom-json',
      { customWorkflowJson: templateWithPlaceholders, aspectRatio: '9:16' },
      {
        prompt: 'neon cyberpunk detective in rain',
        negativePrompt: 'bad hands',
        seed: 424242,
        width: 768,
        height: 1344,
        steps: 20,
        cfg: 7,
        fps: 24,
        frames: 49,
        checkpointName: 'my_model.safetensors',
        unetName: 'wan.safetensors',
      },
    );
    expect(injected['6'].inputs.text).toBe('neon cyberpunk detective in rain');
    expect(injected['7'].inputs.text).toBe('bad hands');
    expect(injected['4'].inputs.ckpt_name).toBe('my_model.safetensors');

    // Raw ComfyUI API Format JSON with zero placeholders
    const rawApiJson = JSON.stringify({
      '10': {
        class_type: 'KSampler',
        inputs: {
          seed: 1,
          positive: ['11', 0],
          negative: ['12', 0],
          latent_image: ['13', 0],
        },
      },
      '11': { class_type: 'CLIPTextEncode', inputs: { text: 'old positive' } },
      '12': { class_type: 'CLIPTextEncode', inputs: { text: 'old negative' } },
      '13': { class_type: 'EmptyLatentImage', inputs: { width: 512, height: 512, batch_size: 1 } },
    });

    const autoInjected = buildComfyWorkflowPrompt(
      'custom-json',
      { customWorkflowJson: rawApiJson, aspectRatio: '16:9' },
      {
        prompt: 'ancient sword duel on snowy cliff',
        negativePrompt: 'watermark',
        seed: 987654,
        width: 1344,
        height: 768,
        steps: 20,
        cfg: 7,
        fps: 24,
        frames: 49,
        checkpointName: 'x.safetensors',
        unetName: 'u.safetensors',
      },
    );

    expect(autoInjected['11'].inputs.text).toBe('ancient sword duel on snowy cliff');
    expect(autoInjected['12'].inputs.text).toBe('watermark');
    expect(autoInjected['10'].inputs.seed).toBe(987654);
    expect(autoInjected['13'].inputs.width).toBe(1344);
    expect(autoInjected['13'].inputs.height).toBe(768);
  });

  it('rejects non-API ComfyUI canvas JSON with a clear Chinese guide', () => {
    expect(() =>
      buildComfyWorkflowPrompt(
        'custom-json',
        {
          customWorkflowJson: JSON.stringify({ nodes: [{ id: 1 }], links: [] }),
          aspectRatio: '9:16',
        },
        {
          prompt: 'test',
          negativePrompt: '',
          seed: 1,
          width: 768,
          height: 1344,
          steps: 20,
          cfg: 7,
          fps: 24,
          frames: 49,
          checkpointName: 'a',
          unetName: 'b',
        },
      ),
    ).toThrow(/Save \(API Format\)/);
  });
});
