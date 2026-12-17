import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_COMFYUI_CONFIG } from '../../src/shared/constants';
import { ComfyUiClient } from '../../src/main/services/comfyUiClient';
import { runWithTimeout } from '../../src/main/services/videoDrama/comfyHttp';
import { makeTempDir, removeTempDirs } from './fixtures';

afterEach(removeTempDirs);

/** 永不返回、只在收到 abort 时拒绝的 fetch，模拟卡死的 ComfyUI 端点。 */
function hangingFetch(_url: string, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    const signal = init?.signal;
    if (signal?.aborted) {
      reject(new Error('aborted'));
      return;
    }
    signal?.addEventListener('abort', () => reject(new Error('aborted')));
  });
}

describe('ComfyUI 上传与下载的超时/取消（E6）', () => {
  it('runWithTimeout 在超时后中止请求并报中文错误', async () => {
    await expect(
      runWithTimeout(30, undefined, (signal) => hangingFetch('x', { signal })),
    ).rejects.toThrow('ComfyUI 请求超时');
  });

  it('uploadImage 响应外部取消信号，报任务已取消', async () => {
    const dir = await makeTempDir();
    const imgPath = path.join(dir, 'ref.png');
    await fs.writeFile(imgPath, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const client = new ComfyUiClient({ fetchImpl: hangingFetch });
    const controller = new AbortController();
    controller.abort();

    await expect(
      client.uploadImage(DEFAULT_COMFYUI_CONFIG, imgPath, 'ref.png', controller.signal),
    ).rejects.toThrow('任务已取消');
  });

  it('executeWorkflow 下载 /view 素材时响应取消', async () => {
    const outDir = await makeTempDir();
    const fetchImpl = async (url: string, init?: RequestInit): Promise<Response> => {
      if (url.endsWith('/prompt')) {
        return new Response(JSON.stringify({ prompt_id: 'p1' }), { status: 200 });
      }
      if (url.includes('/history/')) {
        return new Response(
          JSON.stringify({
            p1: {
              outputs: { '9': { images: [{ filename: 'a.png', subfolder: '', type: 'output' }] } },
              status: {},
            },
          }),
          { status: 200 },
        );
      }
      return hangingFetch(url, init);
    };
    const client = new ComfyUiClient({ fetchImpl, pollIntervalMs: 5 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 30);

    await expect(
      client.executeWorkflow({
        config: DEFAULT_COMFYUI_CONFIG,
        graph: {},
        outputDir: outDir,
        filePrefix: 'shot_test',
        signal: controller.signal,
      }),
    ).rejects.toThrow('任务已取消');
  });
});
