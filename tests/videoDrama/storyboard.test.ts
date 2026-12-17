import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_COMFYUI_CONFIG, DEFAULT_PROJECT } from '../../src/shared/constants';
import {
  buildEpisodeSrt,
  generateDramaStoryboard,
} from '../../src/main/services/dramaStoryboardService';
import { StorageService } from '../../src/main/services/storageService';
import type { SecretCipher } from '../../src/main/services/storageService';
import { makeTempDir, removeTempDirs } from './fixtures';

afterEach(removeTempDirs);

describe('Short-Drama Storyboard, SRT & Storage Persistence', () => {
  it('generates consistent character bible, shots, SRT subtitles, and persists encrypted ComfyUI token', async () => {
    const episode = await generateDramaStoryboard(
      {
        customTitle: '废丹房逆袭第一集',
        customScript:
          '废丹房炉火滚烫，赵明轩一脚踢翻药瓶冷笑道：“陈渊，下品杂灵根也配用聚气丹？”陈渊慢条斯理捡起药瓶，眸光微冷，识海中逆天悟性面板瞬间亮起。三息之后，废丹化作极品灵液，全场长老倒吸凉气！',
        shotCount: 6,
        aspectRatio: '9:16',
        visualStyle: 'guofeng-anime',
        useLlm: false,
      },
      {
        project: DEFAULT_PROJECT,
        characters: [
          {
            id: 'c1',
            name: '陈渊',
            role: 'protagonist',
            archetype: '表面稳健藏锋的逆袭剑修',
            traits: ['冷静', '悟性逆天'],
            catchphrase: '“就这？”',
            currentState: '废丹房杂役',
            notes: '',
          },
          {
            id: 'c2',
            name: '赵明轩',
            role: 'antagonist',
            archetype: '嚣张跋扈的内门恶霸',
            traits: ['傲慢'],
            catchphrase: '“滚出去！”',
            currentState: '内门弟子',
            notes: '',
          },
        ],
      },
      async () => ({
        providerPreset: 'deepseek',
        baseUrl: '',
        apiKey: '',
        model: '',
        temperature: 0.7,
        timeoutMs: 30000,
      }),
    );

    expect(episode.shots).toHaveLength(6);
    expect(episode.characterBible.map((c) => c.name)).toContain('陈渊');
    expect(episode.shots[0].visualPromptEn).toContain('guofeng xianxia anime');

    const srt = buildEpisodeSrt(episode.shots);
    expect(srt).toContain('1\n00:00:00,000 --> ');
    expect(srt).toContain('6\n');

    // Verify StorageService encrypts comfyui.authToken and persists dramaEpisodes
    const dataDir = await makeTempDir();
    const mockCipher: SecretCipher = {
      isAvailable: () => true,
      encrypt: (p) => `ENC:${Buffer.from(p, 'utf8').toString('base64')}`,
      decrypt: (c) => Buffer.from(c.replace(/^ENC:/, ''), 'base64').toString('utf8'),
    };
    const storage = new StorageService(dataDir, mockCipher);
    const loaded = await storage.loadWorkspace();
    await storage.saveSettings({
      ...loaded.settings,
      comfyui: {
        ...DEFAULT_COMFYUI_CONFIG,
        serverUrl: 'http://192.168.1.99:8188',
        authToken: 'secret-comfy-token-999',
      },
    });

    const rawSettings = await fs.readFile(path.join(dataDir, 'settings.json'), 'utf8');
    expect(rawSettings).not.toContain('secret-comfy-token-999');
    expect(rawSettings).toContain('authTokenEncrypted');

    const restoredSettings = await storage.getSettings();
    expect(restoredSettings.comfyui?.authToken).toBe('secret-comfy-token-999');
    expect(restoredSettings.comfyui?.serverUrl).toBe('http://192.168.1.99:8188');

    await storage.upsertDramaEpisode(episode);
    const reloaded = await storage.loadWorkspace();
    expect(reloaded.dramaEpisodes).toHaveLength(1);
    expect(reloaded.dramaEpisodes[0].title).toBe('废丹房逆袭第一集');
  });
});
