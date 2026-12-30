import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_COMFYUI_CONFIG, DEFAULT_SETTINGS } from '@shared/constants';
import { normalizeDraftAppSettings } from '@shared/settingsNormalizer';
import type { AppSettings } from '@shared/types';
import { parseAppSettings } from '../../src/main/ipc/validators/settings';
import { StorageService } from '../../src/main/services/storageService';
import type { SecretCipher } from '../../src/main/services/storageService';

const tempDirs: string[] = [];

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

async function newDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-settings-'));
  tempDirs.push(dir);
  return dir;
}

const passCipher: SecretCipher = {
  isAvailable: () => true,
  encrypt: (plain) => `enc:${plain}`,
  decrypt: (cipher) => cipher.replace(/^enc:/, ''),
};

const brokenCipher: SecretCipher = {
  isAvailable: () => true,
  encrypt: (plain) => `enc:${plain}`,
  decrypt: () => {
    throw new Error('keychain locked');
  },
};

const unavailableCipher: SecretCipher = {
  isAvailable: () => false,
  encrypt: () => {
    throw new Error('unavailable');
  },
  decrypt: () => {
    throw new Error('unavailable');
  },
};

async function readDiskSettings(dir: string): Promise<{ data: Record<string, unknown> }> {
  return JSON.parse(await fs.readFile(path.join(dir, 'settings.json'), 'utf8')) as { data: Record<string, unknown> };
}

describe('settings 保存与密钥', () => {
  it('D1：渲染端未携带 comfyui/publishing 时沿用磁盘原值，不被默认值覆盖', async () => {
    const dir = await newDir();
    const storage = new StorageService(dir, passCipher);
    const base = await storage.getSettings();
    await storage.saveSettings({
      ...base,
      comfyui: { ...DEFAULT_COMFYUI_CONFIG, authToken: 'tok-comfy-keep' },
    });

    const partial: AppSettings = { ...base, comfyui: undefined, publishing: undefined };
    await storage.saveSettings(partial);

    const reloaded = await new StorageService(dir, passCipher).getSettings();
    expect(reloaded.comfyui?.authToken).toBe('tok-comfy-keep');
  });

  it('D2：解密失败时保存不会抹掉磁盘上的密文，恢复密钥后仍可读出', async () => {
    const dir = await newDir();
    const good = new StorageService(dir, passCipher);
    const base = await good.getSettings();
    await good.saveSettings({ ...base, llm: { ...base.llm, apiKey: 'sk-keep-1234567' } });
    const ciphertextBefore = (await readDiskSettings(dir)).data.llm as Record<string, unknown>;

    // 模拟钥匙串锁定：UI 拿到的是空密钥，用户直接保存
    const broken = new StorageService(dir, brokenCipher);
    const loaded = await broken.getSettings();
    expect(loaded.llm.apiKey).toBe('');
    await broken.saveSettings(loaded);

    const after = (await readDiskSettings(dir)).data.llm as Record<string, unknown>;
    expect(after.apiKeyEncrypted).toBe(ciphertextBefore.apiKeyEncrypted);

    const restored = await new StorageService(dir, passCipher).getSettings();
    expect(restored.llm.apiKey).toBe('sk-keep-1234567');
  });

  it('D2：密钥可正常解密时，用户清空密钥仍会生效（不被误保留）', async () => {
    const dir = await newDir();
    const storage = new StorageService(dir, passCipher);
    const base = await storage.getSettings();
    await storage.saveSettings({ ...base, llm: { ...base.llm, apiKey: 'sk-clear-me-1234' } });
    await storage.saveSettings({ ...base, llm: { ...base.llm, apiKey: '' } });

    const reloaded = await new StorageService(dir, passCipher).getSettings();
    expect(reloaded.llm.apiKey).toBe('');
  });

  it.each([
    ['无 cipher', undefined],
    ['cipher 不可用', unavailableCipher],
  ])('D6：%s时新密钥不落盘并提示中文错误，其他设置照常保存', async (_label, cipher) => {
    const dir = await newDir();
    const storage = new StorageService(dir, cipher);
    const base = await storage.getSettings();

    await expect(
      storage.saveSettings({
        ...base,
        llm: { ...base.llm, apiKey: 'sk-plain-should-not-hit-disk', model: 'model-x' },
        fanqie: { ...base.fanqie, minIntervalMs: 1500 },
      }),
    ).rejects.toThrow('系统钥匙串不可用，密钥未保存');

    const rawText = await fs.readFile(path.join(dir, 'settings.json'), 'utf8');
    expect(rawText).not.toContain('sk-plain-should-not-hit-disk');

    const reloaded = await new StorageService(dir).getSettings();
    expect(reloaded.llm.model).toBe('model-x');
    expect(reloaded.fanqie.minIntervalMs).toBe(1500);
    expect(reloaded.llm.apiKey).toBe(DEFAULT_SETTINGS.llm.apiKey);
  });

  it('D6：没有新密钥时即使无法加密也正常保存', async () => {
    const dir = await newDir();
    const storage = new StorageService(dir, unavailableCipher);
    const base = await storage.getSettings();
    await expect(
      storage.saveSettings({ ...base, fanqie: { ...base.fanqie, minIntervalMs: 2000 } }),
    ).resolves.toBeDefined();
    const reloaded = await new StorageService(dir).getSettings();
    expect(reloaded.fanqie.minIntervalMs).toBe(2000);
  });

  it('检测/一键精修专用模型（deAiModel）能通过校验、落盘回读并在留空时清除', async () => {
    const dir = await newDir();
    const storage = new StorageService(dir, passCipher);
    const base = await storage.getSettings();
    const parsed = parseAppSettings({
      ...base,
      llm: { ...base.llm, model: 'primary-model', deAiModel: '  polish-model  ' },
    });
    expect(parsed?.llm.deAiModel).toBe('polish-model');
    expect(parseAppSettings({ ...base, llm: { ...base.llm, deAiModel: 123 } })).toBeNull();
    if (!parsed) throw new Error('expected valid parsed settings');

    await storage.saveSettings(normalizeDraftAppSettings(parsed));
    const reloaded = await new StorageService(dir, passCipher).getSettings();
    expect(reloaded.llm.deAiModel).toBe('polish-model');

    await storage.saveSettings(normalizeDraftAppSettings({ ...reloaded, llm: { ...reloaded.llm, deAiModel: '   ' } }));
    const cleared = await new StorageService(dir, passCipher).getSettings();
    expect(cleared.llm.deAiModel).toBeUndefined();
  });
});
