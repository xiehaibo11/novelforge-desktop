import fs from 'node:fs/promises';
import { afterEach, describe, expect, it } from 'vitest';
import { buildComfyWorkflowPrompt } from '../../src/shared/comfyuiPresets';
import { DEFAULT_COMFYUI_CONFIG } from '../../src/shared/constants';
import { ComfyUiClient } from '../../src/main/services/comfyUiClient';
import { makeTempDir, removeTempDirs } from './fixtures';

afterEach(removeTempDirs);

describe('ComfyUiClient mocked REST lifecycle', () => {
  it('probes GPU/models and executes prompt -> history -> view download cleanly', async () => {
    const outDir = await makeTempDir();
    let historyPolls = 0;

    const mockFetch = async (url: string): Promise<Response> => {
      if (url.endsWith('/system_stats')) {
        return new Response(
          JSON.stringify({
            system: { comfyui_version: '0.3.26' },
            devices: [
              {
                name: 'NVIDIA RTX 4090',
                vram_total: 24 * 1024 ** 3,
                vram_free: 21.5 * 1024 ** 3,
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/queue')) {
        return new Response(JSON.stringify({ queue_running: [], queue_pending: [] }), {
          status: 200,
        });
      }
      if (url.endsWith('/object_info/CheckpointLoaderSimple')) {
        return new Response(
          JSON.stringify({
            CheckpointLoaderSimple: {
              input: { required: { ckpt_name: [['juggernautXL.safetensors']] } },
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/object_info/UNETLoader')) {
        return new Response(
          JSON.stringify({
            UNETLoader: {
              input: { required: { unet_name: [['wan2.1_t2v_1.3B_fp16.safetensors']] } },
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/object_info/VHS_VideoCombine')) {
        return new Response(JSON.stringify({ VHS_VideoCombine: { input: {} } }), { status: 200 });
      }
      if (url.endsWith('/prompt')) {
        return new Response(JSON.stringify({ prompt_id: 'prompt-abc-123' }), { status: 200 });
      }
      if (url.includes('/history/prompt-abc-123')) {
        historyPolls += 1;
        if (historyPolls === 1) {
          return new Response(JSON.stringify({}), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            'prompt-abc-123': {
              status: { status_str: 'success' },
              outputs: {
                '9': {
                  gifs: [{ filename: 'shot01.mp4', subfolder: '', type: 'output' }],
                },
              },
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/view?')) {
        return new Response(Buffer.from('FAKE_MP4_BYTES'), { status: 200 });
      }
      return new Response('Not Found', { status: 404 });
    };

    const client = new ComfyUiClient({ fetchImpl: mockFetch, pollIntervalMs: 10 });
    const health = await client.probeHealth(DEFAULT_COMFYUI_CONFIG, {
      ffmpegAvailable: true,
      ttsAvailable: true,
    });

    expect(health.connected).toBe(true);
    expect(health.gpuName).toBe('NVIDIA RTX 4090');
    expect(health.vramTotalGb).toBe(24);
    expect(health.availableCheckpoints).toContain('juggernautXL.safetensors');
    expect(health.availableUnets).toContain('wan2.1_t2v_1.3B_fp16.safetensors');
    expect(health.hasVideoHelperSuite).toBe(true);

    const graph = buildComfyWorkflowPrompt(
      'wan22-t2v',
      { customWorkflowJson: '', aspectRatio: '9:16' },
      {
        prompt: 'hero',
        negativePrompt: 'lowres',
        seed: 12345,
        width: 480,
        height: 832,
        steps: 10,
        cfg: 7,
        fps: 24,
        frames: 25,
        checkpointName: 'a',
        unetName: 'wan2.1_t2v_1.3B_fp16.safetensors',
      },
    );

    const res = await client.executeWorkflow({
      config: DEFAULT_COMFYUI_CONFIG,
      graph,
      outputDir: outDir,
      filePrefix: 'shot_01',
    });

    expect(res.promptId).toBe('prompt-abc-123');
    expect(res.output.kind).toBe('video');
    const saved = await fs.readFile(res.output.localPath, 'utf8');
    expect(saved).toBe('FAKE_MP4_BYTES');
  });

  it('auto-discovers Mac ComfyUI Desktop on port 8000 when 8188 is closed and formats friendly Chinese offline guidance', async () => {
    const port8000Mock = async (url: string): Promise<Response> => {
      if (url.startsWith('http://127.0.0.1:8000/system_stats')) {
        return new Response(
          JSON.stringify({ system: { comfyui_version: '0.3.30' }, devices: [{ name: 'Apple M3 Max' }] }),
          { status: 200 },
        );
      }
      if (url.startsWith('http://127.0.0.1:8000/')) {
        return new Response(JSON.stringify({}), { status: 200 });
      }
      throw new Error('fetch failed');
    };
    const client = new ComfyUiClient({ fetchImpl: port8000Mock, pollIntervalMs: 10 });
    const discovered = await client.probeHealth(DEFAULT_COMFYUI_CONFIG, {
      ffmpegAvailable: true,
      ttsAvailable: true,
    });
    expect(discovered.connected).toBe(true);
    expect(discovered.discoveredServerUrl).toBe('http://127.0.0.1:8000');
    expect(discovered.gpuName).toBe('Apple M3 Max');

    const offlineClient = new ComfyUiClient({
      fetchImpl: async () => {
        throw new Error('fetch failed');
      },
      pollIntervalMs: 10,
    });
    const offline = await offlineClient.probeHealth(DEFAULT_COMFYUI_CONFIG, {
      ffmpegAvailable: true,
      ttsAvailable: true,
    });
    expect(offline.connected).toBe(false);
    expect(offline.error).not.toContain('fetch failed');
    expect(offline.error).toContain('8188 / 8000');
  });
});
