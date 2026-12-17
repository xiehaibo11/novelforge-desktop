import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_COMFYUI_CONFIG, DEFAULT_PROJECT, DEFAULT_SETTINGS } from '../../src/shared/constants';
import { generateDramaStoryboard } from '../../src/main/services/dramaStoryboardService';
import { synthesizeShotAudio } from '../../src/main/services/videoDrama/shotAudio';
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

describe('分镜配音降级提示（E7）', () => {
  it('say 失败时通过 onNotice 给出中文降级提示，并回退为无配音音轨', async () => {
    const originalPlatform = process.platform;
    Object.defineProperty(process, 'platform', { value: 'darwin' });
    try {
      const episode = await generateDramaStoryboard(
        {
          customTitle: '配音测试',
          customScript: '废丹房炉火滚烫，赵明轩一脚踢翻药瓶冷笑道：“陈渊，你也配？”陈渊抬眸，眸光微冷。',
          shotCount: 2,
          aspectRatio: '9:16',
          visualStyle: 'guofeng-anime',
          useLlm: false,
        },
        { project: DEFAULT_PROJECT, characters: [] },
        async () => ({ ...DEFAULT_SETTINGS.llm, apiKey: '' }),
      );
      const dir = await makeTempDir();
      ffmpeg.find.mockImplementation(async (name: string) => `/usr/bin/${name}`);
      ffmpeg.exec.mockImplementation(async (bin: string) => {
        if (bin.endsWith('/say')) {
          throw new Error('say: speech synthesizer unavailable');
        }
        return { stdout: '', stderr: '' };
      });
      const notices: string[] = [];

      const result = await synthesizeShotAudio(
        episode.shots[0],
        { ...DEFAULT_COMFYUI_CONFIG, ttsVoice: 'Tingting' },
        dir,
        '/usr/bin/ffmpeg',
        null,
        true,
        (message) => notices.push(message),
      );

      expect(result.audioPath.endsWith('.m4a')).toBe(true);
      expect(notices).toHaveLength(1);
      expect(notices[0]).toContain('降级为无配音片段');
    } finally {
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    }
  });
});
