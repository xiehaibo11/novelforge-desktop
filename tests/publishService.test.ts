import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PUBLISH_CONFIG } from '@shared/constants';
import type { ChapterItem } from '@shared/types';
import {
  PublishService,
  chapterTextToHtml,
  cleanChapterForPublish,
} from '../src/main/services/publishService';
import { StorageService } from '../src/main/services/storageService';
import type { SecretCipher } from '../src/main/services/storageService';

import { isAllowedCreatorPortalUrl } from '../src/main/services/publish/creatorPortalAllowlist';

function createFakeCipher(): SecretCipher {
  return {
    isAvailable: () => true,
    encrypt: (plain: string) => Buffer.from(`enc:${plain}`, 'utf8').toString('base64'),
    decrypt: (cipher: string) => {
      const decoded = Buffer.from(cipher, 'base64').toString('utf8');
      return decoded.startsWith('enc:') ? decoded.slice(4) : decoded;
    },
  };
}

function buildLongChapter(id: string, no: number, title: string): ChapterItem {
  const body =
    '大殿静得连根针掉地上都听得见。林默拍掉袖口灰尘，抬头盯着掌门手里的阵盘笑了一声：“你这阵法写得太草率了，再转半息就得炸炉。”玄霄子刚想发作，阵盘啪地闪过一道蓝光，满殿弟子瞬间哗然。'.repeat(
      30,
    );
  return {
    id,
    chapterNo: no,
    title,
    volumeName: '第一卷：源码破局',
    outlineHook: '开篇冲突',
    outlineConflict: '大阵施压',
    outlinePayoff: '当场反杀',
    memeLine: '“上线前谁批的？”',
    content: body,
    authorNote: '感谢追读！',
    status: 'polished',
    scheduledAt: '2026-12-20 08:00',
    updatedAt: '2026-12-15T00:00:00.000Z',
  };
}

describe('PublishService, Serialization Storage & CreatorPortal Allowlist', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('cleans markdown noise, indents paragraphs when requested, and converts cleanly to HTML', () => {
    const raw = '### 标题\n\n**加粗**第一段。\n\n（未核对：字数为手工估算，已按红线留给第4幕。）\n   第二段正文。\n```';
    const cleaned = cleanChapterForPublish(raw, {
      autoCleanFormat: true,
      indentParagraphs: true,
    });
    expect(cleaned).not.toContain('###');
    expect(cleaned).not.toContain('**');
    expect(cleaned).not.toContain('未核对');
    expect(cleaned).toContain('　　加粗第一段。');
    expect(cleaned).toContain('　　第二段正文。');

    const html = chapterTextToHtml(cleaned);
    expect(html).toContain('<p>加粗第一段。</p>');
    expect(html).toContain('<p>第二段正文。</p>');
  });

  it('enforces strict HTTPS official-domain & QR OAuth allowlist across all 8 creator platforms', () => {
    expect(isAllowedCreatorPortalUrl('fanqie', 'https://fanqienovel.com/main/writer/home')).toBe(
      'https://fanqienovel.com/main/writer/home',
    );
    expect(isAllowedCreatorPortalUrl('qidian', 'https://write.qq.com/portal/dashboard')).toBe(
      'https://write.qq.com/portal/dashboard',
    );
    expect(isAllowedCreatorPortalUrl('qimao', 'https://open.weixin.qq.com/connect/qrconnect?appid=1')).toBe(
      'https://open.weixin.qq.com/connect/qrconnect?appid=1',
    );
    expect(isAllowedCreatorPortalUrl('zongheng', 'https://zuozhe.zongheng.com/')).toBe(
      'https://zuozhe.zongheng.com/',
    );
    expect(isAllowedCreatorPortalUrl('faloo', 'https://u.faloo.com/')).toBe('https://u.faloo.com/');
    expect(isAllowedCreatorPortalUrl('jjwxc', 'https://my.jjwxc.net')).toBe('https://my.jjwxc.net/');
    expect(isAllowedCreatorPortalUrl('shuqi', 'https://auth.alipay.com/login/index.htm')).toBe(
      'https://auth.alipay.com/login/index.htm',
    );
    expect(isAllowedCreatorPortalUrl('17k', 'https://author.17k.com/')).toBe('https://author.17k.com/');

    // Still strictly rejects HTTP and arbitrary external phishing domains
    expect(isAllowedCreatorPortalUrl('fanqie', 'http://fanqienovel.com/main/writer/home')).toBeNull();
    expect(isAllowedCreatorPortalUrl('fanqie', 'https://evil-phishing.example.com')).toBeNull();
    expect(isAllowedCreatorPortalUrl('jjwxc', 'https://evil-jjwxc.example.com')).toBeNull();
  });

  it('encrypts webhook, WordPress, and GitHub publish secrets at rest in StorageService', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-pub-cipher-'));
    tempDirs.push(tmpDir);
    const cipher = createFakeCipher();
    const storage = new StorageService(tmpDir, cipher);
    const defaults = await storage.getSettings();

    await storage.saveSettings({
      ...defaults,
      publishing: {
        ...DEFAULT_PUBLISH_CONFIG,
        activeConnector: 'github',
        webhookUrl: 'https://publish.example.com/hook',
        webhookToken: 'wh-secret-token-999',
        wpSiteUrl: 'https://blog.example.com',
        wpUsername: 'author1',
        wpAppPassword: 'wp-app-pass-888',
        githubOwner: 'demo-user',
        githubRepo: 'demo-novel',
        githubToken: 'ghp_secret_777',
      },
    });

    const rawDisk = await fs.readFile(path.join(tmpDir, 'settings.json'), 'utf8');
    expect(rawDisk).not.toContain('wh-secret-token-999');
    expect(rawDisk).not.toContain('wp-app-pass-888');
    expect(rawDisk).not.toContain('ghp_secret_777');

    const reloaded = await new StorageService(tmpDir, cipher).getSettings();
    expect(reloaded.publishing?.webhookToken).toBe('wh-secret-token-999');
    expect(reloaded.publishing?.wpAppPassword).toBe('wp-app-pass-888');
    expect(reloaded.publishing?.githubToken).toBe('ghp_secret_777');

    // Legacy plaintext publishing secrets on disk auto-migrate to encrypted storage on load
    const legacyDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-pub-legacy-'));
    tempDirs.push(legacyDir);
    await fs.writeFile(
      path.join(legacyDir, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        data: {
          ...defaults,
          publishing: {
            ...DEFAULT_PUBLISH_CONFIG,
            githubToken: 'ghp_legacy_plain_12345',
          },
        },
      }),
      'utf8',
    );
    const migrated = await new StorageService(legacyDir, cipher).getSettings();
    expect(migrated.publishing?.githubToken).toBe('ghp_legacy_plain_12345');
    const migratedDisk = await fs.readFile(path.join(legacyDir, 'settings.json'), 'utf8');
    expect(migratedDisk).not.toContain('ghp_legacy_plain_12345');
  });

  it('publishes chapters via Webhook, WordPress REST API, and GitHub Contents API and persists chapter publish state', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-pub-flow-'));
    tempDirs.push(tmpDir);
    const storage = new StorageService(tmpDir, createFakeCipher());
    const publishService = new PublishService(storage);

    const ch1 = buildLongChapter('ch-pub-1', 1, '第1章：开局连载测试');
    await storage.saveChapters([ch1]);

    // 1. Quality gate check
    const quality = await publishService.checkChaptersQuality([ch1.id]);
    expect(quality).toHaveLength(1);
    expect(quality[0].passed).toBe(true);
    expect(quality[0].wordCount).toBeGreaterThan(2000);
    // 没用 AI 检测过：不拦发布，也不编一个分数；检测过且超标才拦
    expect(quality[0].aiScore).toBeUndefined();
    await storage.saveChapters([{ ...ch1, aiScore: 80 }]);
    expect((await publishService.checkChaptersQuality([ch1.id]))[0]).toMatchObject({ passed: false, aiScore: 80 });
    // 不合规章节标题（含问号/口水反问或超长逗号对仗）发布前质检直接拦截
    const badQuestionCh = buildLongChapter('ch-bad-q', 2, '第2章：半夜凿船带钱了吗？');
    const badLongCh = buildLongChapter('ch-bad-l', 3, '第3章：考核场暗设门槛，我偏在众目睽睽下刷新上限');
    await storage.saveChapters([ch1, badQuestionCh, badLongCh]);
    const badChecks = await publishService.checkChaptersQuality([badQuestionCh.id, badLongCh.id]);
    expect(badChecks[0].passed).toBe(false);
    expect(badChecks[0].issues.some((i) => i.includes('违规标点'))).toBe(true);
    expect(badChecks[1].passed).toBe(false);
    expect(badChecks[1].issues.some((i) => i.includes('字数不合规'))).toBe(true);
    await storage.saveChapters([ch1]);

    // 2. Webhook publish
    const defaults = await storage.getSettings();
    await storage.saveSettings({
      ...defaults,
      publishing: {
        ...DEFAULT_PUBLISH_CONFIG,
        activeConnector: 'webhook',
        webhookUrl: 'https://my-novel.example.com/api/publish',
        webhookToken: 'tok-abc-123',
        wpSiteUrl: 'https://wp.example.com',
        wpUsername: 'writer',
        wpAppPassword: 'app-password',
        githubOwner: 'novelforge',
        githubRepo: 'my-book',
        githubBranch: 'main',
        githubDir: 'chapters',
        githubToken: 'ghp_demo',
      },
    });

    const calls: Array<{ url: string; method: string; headers: Record<string, string>; body?: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        calls.push({
          url,
          method,
          headers: (init?.headers ?? {}) as Record<string, string>,
          body: typeof init?.body === 'string' ? init.body : undefined,
        });
        if (url.includes('my-novel.example.com')) {
          return new Response(
            JSON.stringify({ id: 'wh-101', url: 'https://my-novel.example.com/ch/1', message: '发布成功' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.includes('wp.example.com')) {
          return new Response(
            JSON.stringify({ id: 55, link: 'https://wp.example.com/p/55' }),
            { status: 201, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.includes('api.github.com') && method === 'GET') {
          return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
        }
        return new Response(
          JSON.stringify({
            content: {
              sha: 'abcdef1234567890',
              html_url: 'https://github.com/novelforge/my-book/blob/main/chapters/001.md',
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const whRes = await publishService.publishChapters({
      chapterIds: [ch1.id],
      connector: 'webhook',
      mode: 'publish',
    });
    expect(whRes.succeeded).toBe(1);
    expect(whRes.results[0].remoteUrl).toBe('https://my-novel.example.com/ch/1');
    expect(calls[0].headers.Authorization).toBe('Bearer tok-abc-123');

    const wpRes = await publishService.publishChapters({
      chapterIds: [ch1.id],
      connector: 'wordpress',
      mode: 'schedule',
      scheduledAt: '2026-12-20 08:00',
    });
    expect(wpRes.succeeded).toBe(1);
    expect(wpRes.results[0].remoteId).toBe('55');

    const ghRes = await publishService.publishChapters({
      chapterIds: [ch1.id],
      connector: 'github',
      mode: 'publish',
    });
    expect(ghRes.succeeded).toBe(1);
    expect(ghRes.results[0].remoteUrl).toContain('github.com/novelforge/my-book');

    // Verify persisted platforms & publishStatus across all 3 channels
    const persisted = await storage.getActiveChapters();
    expect(persisted[0].publishStatus).toBe('published');
    expect(persisted[0].publishedPlatforms).toHaveLength(3);
  });
});
