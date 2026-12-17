import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT, DEFAULT_SETTINGS } from '../../src/shared/constants';
import type { DramaEpisode } from '../../src/shared/types';
import { generateDramaStoryboard } from '../../src/main/services/dramaStoryboardService';
import type { VideoDramaContext } from '../../src/main/services/videoDrama/context';
import { runOneClickWorkflow } from '../../src/main/services/videoDrama/oneClick';
import { StorageService } from '../../src/main/services/storageService';
import type { ComfyUiClient } from '../../src/main/services/comfyUiClient';
import { makeTempDir, removeTempDirs } from './fixtures';

const ffmpeg = vi.hoisted(() => ({ find: vi.fn(), exec: vi.fn() }));

vi.mock('../../src/main/services/videoDrama/ffmpegTools', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/main/services/videoDrama/ffmpegTools')>();
  return { ...actual, findExecutable: ffmpeg.find, execFileAsync: ffmpeg.exec };
});

afterEach(async () => {
  ffmpeg.find.mockReset();
  ffmpeg.exec.mockReset();
  await removeTempDirs();
});

const SCRIPT =
  '废丹房炉火滚烫，赵明轩一脚踢翻药瓶冷笑道：“陈渊，下品杂灵根也配用聚气丹？”陈渊慢条斯理捡起药瓶，眸光微冷，识海中逆天悟性面板瞬间亮起。三息之后，废丹化作极品灵液，全场长老倒吸凉气！';

async function buildEpisode(): Promise<DramaEpisode> {
  return generateDramaStoryboard(
    {
      customTitle: '一键测试集',
      customScript: SCRIPT,
      shotCount: 2,
      aspectRatio: '9:16',
      visualStyle: 'guofeng-anime',
      useLlm: false,
    },
    { project: DEFAULT_PROJECT, characters: [] },
    async () => ({ ...DEFAULT_SETTINGS.llm, apiKey: '' }),
  );
}

async function buildContext(episode: DramaEpisode | null): Promise<{
  ctx: VideoDramaContext;
  executeWorkflow: ReturnType<typeof vi.fn>;
}> {
  const dir = await makeTempDir();
  const storage = new StorageService(dir);
  if (episode) {
    await storage.upsertDramaEpisode(episode);
  }
  const executeWorkflow = vi.fn(async () => ({
    promptId: 'p-test',
    output: {
      kind: 'image' as const,
      filename: 'out.png',
      subfolder: '',
      type: 'output',
      localPath: `${dir}/out.png`,
    },
  }));
  const comfyClient = { executeWorkflow, interrupt: vi.fn(), uploadImage: vi.fn() } as unknown as ComfyUiClient;
  const ctx: VideoDramaContext = {
    storage,
    getLlmConfig: async () => ({ ...DEFAULT_SETTINGS.llm, apiKey: '' }),
    comfyClient,
    activeJob: { controller: null },
  };
  return { ctx, executeWorkflow };
}

describe('一键出片流水线（E7 / E11）', () => {
  it('E7: 缺少 ffmpeg 时在渲染任何镜头之前立即报错', async () => {
    ffmpeg.find.mockResolvedValue(null);
    const episode = await buildEpisode();
    const { ctx, executeWorkflow } = await buildContext(episode);

    await expect(
      runOneClickWorkflow(ctx, {
        episodeId: episode.id,
        aspectRatio: '9:16',
        visualStyle: 'guofeng-anime',
        engine: 'comfyui',
        useLlm: false,
        enableTts: false,
        enableSubtitleBurn: false,
      }),
    ).rejects.toThrow('未检测到本地 FFmpeg');
    expect(executeWorkflow).not.toHaveBeenCalled();
  });

  it('E11: 失败后重跑跳过已完成且有素材的镜头，只渲染剩余镜头', async () => {
    ffmpeg.find.mockResolvedValue('/usr/bin/ffmpeg');
    ffmpeg.exec.mockResolvedValue({ stdout: '', stderr: '' });
    const base = await buildEpisode();
    const episode: DramaEpisode = {
      ...base,
      shots: base.shots.map((shot, idx) =>
        idx === 0
          ? { ...shot, status: 'done', mediaKind: 'image', mediaPath: '/tmp/done-shot.png' }
          : shot,
      ),
    };
    const { ctx, executeWorkflow } = await buildContext(episode);

    await runOneClickWorkflow(ctx, {
      episodeId: episode.id,
      aspectRatio: '9:16',
      visualStyle: 'guofeng-anime',
      engine: 'comfyui',
      useLlm: false,
      enableTts: false,
      enableSubtitleBurn: false,
    });

    expect(base.shots.length).toBeGreaterThan(1);
    expect(executeWorkflow).toHaveBeenCalledTimes(base.shots.length - 1);
  });

  it('E11: 独立合成的 ffmpeg 拼接调用接入取消信号', async () => {
    ffmpeg.find.mockResolvedValue('/usr/bin/ffmpeg');
    ffmpeg.exec.mockResolvedValue({ stdout: '', stderr: '' });
    const base = await buildEpisode();
    const episode: DramaEpisode = {
      ...base,
      shots: base.shots.map((shot) => ({ ...shot, status: 'done', mediaKind: 'image', mediaPath: '/tmp/s.png' })),
    };
    const { ctx } = await buildContext(episode);

    await runOneClickWorkflow(ctx, {
      episodeId: episode.id,
      aspectRatio: '9:16',
      visualStyle: 'guofeng-anime',
      engine: 'comfyui',
      useLlm: false,
      enableTts: false,
      enableSubtitleBurn: false,
    });

    const concatCall = ffmpeg.exec.mock.calls.find(
      ([, args]) => Array.isArray(args) && args.includes('concat'),
    );
    expect(concatCall).toBeDefined();
    expect(concatCall?.[2]?.signal).toBeInstanceOf(AbortSignal);
  });
});
