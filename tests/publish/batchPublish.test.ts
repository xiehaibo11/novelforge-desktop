import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PUBLISH_CONFIG, DEFAULT_SETTINGS } from '@shared/constants';
import type { ChapterItem, LlmConfig } from '@shared/types';
import { DeAiService } from '../../src/main/services/deAiService';
import { PublishService } from '../../src/main/services/publishService';
import { StorageService } from '../../src/main/services/storageService';
import type { SecretCipher } from '../../src/main/services/storageService';

const webhookMock = vi.hoisted(() => ({ publish: vi.fn() }));

vi.mock('../../src/main/services/publish/webhookConnector', () => ({
  publishSingleChapterViaWebhook: webhookMock.publish,
}));

vi.mock('electron', () => ({
  WebContentsView: class {},
  session: { fromPartition: () => ({}) },
}));

const tempDirs: string[] = [];
afterEach(async () => {
  webhookMock.publish.mockReset();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
});

function unconfiguredLlm(): LlmConfig {
  return { ...DEFAULT_SETTINGS.llm, apiKey: '' };
}

function chapter(id: string, no: number, title: string, body = '正文内容'.repeat(20)): ChapterItem {
  return {
    id,
    chapterNo: no,
    title,
    volumeName: '第一卷',
    outlineHook: '',
    outlineConflict: '',
    outlinePayoff: '',
    memeLine: '',
    content: body,
    authorNote: '',
    status: 'polished',
    updatedAt: '2026-12-15T00:00:00.000Z',
  };
}

async function setup(): Promise<{ storage: StorageService; service: PublishService }> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-batch-pub-'));
  tempDirs.push(dir);
  // 存储层拒绝明文落盘密钥（D6），测试注入可用的假加密器
  const cipher: SecretCipher = {
    isAvailable: () => true,
    encrypt: (plain: string) => Buffer.from(`enc:${plain}`, 'utf8').toString('base64'),
    decrypt: (sealed: string) => Buffer.from(sealed, 'base64').toString('utf8').replace(/^enc:/, ''),
  };
  const storage = new StorageService(dir, cipher);
  const settings = await storage.getSettings();
  await storage.saveSettings({
    ...settings,
    publishing: {
      ...DEFAULT_PUBLISH_CONFIG,
      activeConnector: 'webhook',
      webhookUrl: 'https://novel.example.com/api/publish',
      webhookToken: 'tok-secret-987',
    },
  });
  const deAi = new DeAiService(async () => unconfiguredLlm());
  return { storage, service: new PublishService(storage, deAi) };
}

describe('publishChapters 发布结果合并与质检', () => {
  it('E1: 发布期间的编辑不被整书快照覆盖，只合并发布字段', async () => {
    const { storage, service } = await setup();
    await storage.saveChapters([chapter('c1', 1, '第1章：开局'), chapter('c2', 2, '第2章：原标题')]);

    webhookMock.publish.mockImplementation(async () => {
      // 模拟发布途中用户改了第 2 章标题
      const latest = await storage.getActiveChapters();
      await storage.saveChapters(
        latest.map((ch) => (ch.id === 'c2' ? { ...ch, title: '第2章：发布中改名' } : ch)),
      );
      return { message: 'ok' };
    });

    const res = await service.publishChapters({
      chapterIds: ['c1'],
      connector: 'webhook',
      mode: 'publish',
      bypassQualityGate: true,
    });

    expect(res.succeeded).toBe(1);
    const stored = await storage.getActiveChapters();
    const c1 = stored.find((c) => c.id === 'c1');
    const c2 = stored.find((c) => c.id === 'c2');
    expect(c1?.publishStatus).toBe('published');
    expect(c1?.publishedPlatforms).toContain('开放 Webhook / REST API');
    expect(c2?.title).toBe('第2章：发布中改名');
    expect(c2?.publishStatus).not.toBe('published');
  });

  it('E9: 非 bypass 时复用质检规则拦截标题未定的章节，并写明原因', async () => {
    const { storage, service } = await setup();
    await storage.saveChapters([chapter('c1', 1, '待拟标题')]);

    const res = await service.publishChapters({
      chapterIds: ['c1'],
      connector: 'webhook',
      mode: 'publish',
      bypassQualityGate: false,
    });

    expect(webhookMock.publish).not.toHaveBeenCalled();
    expect(res.results[0].ok).toBe(false);
    expect(res.results[0].message).toContain('质检未通过');
    expect(res.results[0].message).toContain('章节标题尚未正式拟定');
  });

  it('E9: 跳过质检（bypass）时仍可发布未通过质检的章节', async () => {
    const { storage, service } = await setup();
    await storage.saveChapters([chapter('c1', 1, '待拟标题')]);
    webhookMock.publish.mockResolvedValue({ message: 'ok' });

    const res = await service.publishChapters({
      chapterIds: ['c1'],
      connector: 'webhook',
      mode: 'publish',
      bypassQualityGate: true,
    });

    expect(webhookMock.publish).toHaveBeenCalledTimes(1);
    expect(res.succeeded).toBe(1);
  });

  it('E12: 逐章发布的错误信息经过脱敏，不回传令牌', async () => {
    const { storage, service } = await setup();
    await storage.saveChapters([chapter('c1', 1, '第1章：开局')]);
    webhookMock.publish.mockRejectedValue(new Error('上游拒绝，令牌 tok-secret-987 无效'));

    const res = await service.publishChapters({
      chapterIds: ['c1'],
      connector: 'webhook',
      mode: 'publish',
      bypassQualityGate: true,
    });

    expect(res.results[0].ok).toBe(false);
    expect(res.results[0].message).not.toContain('tok-secret-987');
    expect(res.results[0].message).toContain('[REDACTED]');
  });
});
