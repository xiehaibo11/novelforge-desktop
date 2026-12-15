import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PROJECT,
  DEFAULT_SETTINGS,
} from '@shared/constants';
import { extractJsonFromLlmResponse } from '../../src/main/services/llmClient';
import { StorageService } from '../../src/main/services/storageService';
import type { SecretCipher } from '../../src/main/services/storageService';

describe('FusionService', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('auto-seeds workspace defaults and 2 starter benchmark cards in StorageService with atomic schemaVersion writes', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-storage-'));
    tempDirs.push(tmpDir);

    const storage = new StorageService(tmpDir);
    const workspace = await storage.loadWorkspace();

    expect(workspace.dataDir).toBe(path.resolve(tmpDir));
    expect(workspace.project.title).toBe(DEFAULT_PROJECT.title);
    expect(workspace.deconstructedBooks).toHaveLength(2);
    expect(workspace.settings.fanqie.enableOfflineFallback).toBe(true);

    const rawProject = JSON.parse(await fs.readFile(path.join(tmpDir, 'project.json'), 'utf8')) as {
      schemaVersion: number;
    };
    expect(rawProject.schemaVersion).toBe(1);

    const updated = await storage.updateProject({ title: '《热更新修仙实录》' });
    expect(updated.title).toBe('《热更新修仙实录》');

    const afterRemove = await storage.removeDeconstructedBook(workspace.deconstructedBooks[0].id);
    expect(afterRemove).toHaveLength(1);
  });

  it('encrypts API keys via SecretCipher in StorageService, migrates legacy plaintext, and handles bracketed prefixes in extractJsonFromLlmResponse', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-cipher-'));
    tempDirs.push(tmpDir);

    const mockCipher: SecretCipher = {
      isAvailable: () => true,
      encrypt: (plain) => Buffer.from(`enc:${plain}`, 'utf8').toString('base64'),
      decrypt: (cipher) => Buffer.from(cipher, 'base64').toString('utf8').replace(/^enc:/, ''),
    };

    // 1. Encrypt on save and decrypt on read
    const storage = new StorageService(tmpDir, mockCipher);
    await storage.saveSettings({
      ...DEFAULT_SETTINGS,
      llm: { ...DEFAULT_SETTINGS.llm, apiKey: 'sk-top-secret-8888' },
    });

    const rawDiskText = await fs.readFile(path.join(tmpDir, 'settings.json'), 'utf8');
    expect(rawDiskText).not.toContain('sk-top-secret-8888');
    expect(rawDiskText).toContain('apiKeyEncrypted');

    const reloaded = await storage.getSettings();
    expect(reloaded.llm.apiKey).toBe('sk-top-secret-8888');

    // 2. Legacy plaintext migration on read
    const legacyDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-legacy-'));
    tempDirs.push(legacyDir);
    await fs.writeFile(
      path.join(legacyDir, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        data: {
          ...DEFAULT_SETTINGS,
          llm: { ...DEFAULT_SETTINGS.llm, apiKey: 'sk-legacy-plain-1234' },
        },
      }),
      'utf8',
    );
    const migratedStorage = new StorageService(legacyDir, mockCipher);
    const migratedSettings = await migratedStorage.getSettings();
    expect(migratedSettings.llm.apiKey).toBe('sk-legacy-plain-1234');
    const migratedDisk = await fs.readFile(path.join(legacyDir, 'settings.json'), 'utf8');
    expect(migratedDisk).not.toContain('sk-legacy-plain-1234');
    expect(migratedDisk).toContain('apiKeyEncrypted');

    // 3. LLM JSON extraction with leading [note] before JSON object
    const extracted = extractJsonFromLlmResponse('[提示] 以下是结果：{"ok": true, "title": "测试"}');
    expect(extracted).toEqual({ ok: true, title: '测试' });
  });
});
