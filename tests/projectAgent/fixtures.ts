// AI 立项对话与流式引擎测试夹具：默认挂载断网哨兵，严格隔离外网与真实大模型。
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { vi } from 'vitest';
import { FanqieService } from '../../src/main/services/fanqieService';
import { FusionService } from '../../src/main/services/fusionService';
import { ProjectAgentService } from '../../src/main/services/projectAgentService';
import { StorageService, type SecretCipher } from '../../src/main/services/storageService';
import { TitleCheckService } from '../../src/main/services/titleCheckService';
import { syncMainSkillSettings } from '../../src/main/services/writer/skillBlock';

const tempDirs: string[] = [];

export const MOCK_SECRET_CIPHER: SecretCipher = {
  isAvailable: () => true,
  encrypt: (plain) => `enc:${plain}`,
  decrypt: (cipher) => cipher.replace(/^enc:/, ''),
};

export function installUnmockedFetchSentinel(): void {
  vi.stubGlobal('fetch', async (url: unknown) => {
    throw new Error(`禁止单测访问未 Mock 的外部网络: ${String(url)}`);
  });
}

export async function cleanupProjectAgentTestEnv(): Promise<void> {
  vi.unstubAllGlobals();
  syncMainSkillSettings(undefined);
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

export async function makeTempStorageDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-agent-test-'));
  tempDirs.push(dir);
  return dir;
}

export function makeSseResponse(
  chunks: readonly string[],
  contentType = 'text/event-stream; charset=utf-8',
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const ch of chunks) {
        controller.enqueue(encoder.encode(ch));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'content-type': contentType },
  });
}

export async function createAgentHarness(withCipher = true): Promise<{
  readonly dir: string;
  readonly storage: StorageService;
  readonly fanqie: FanqieService;
  readonly fusion: FusionService;
  readonly titleCheck: TitleCheckService;
  readonly agent: ProjectAgentService;
}> {
  const dir = await makeTempStorageDir();
  const storage = new StorageService(dir, withCipher ? MOCK_SECRET_CIPHER : undefined);
  const fanqie = new FanqieService(async () => (await storage.getSettings()).fanqie, {
    maxRetries: 0,
  });
  const fusion = new FusionService(async () => (await storage.getSettings()).llm);
  const titleCheck = new TitleCheckService({
    timeoutMs: 250,
    getLocalTitles: () => storage.getKnownLocalTitles(),
  });
  const agent = new ProjectAgentService({ storage, fanqie, fusion, titleCheck });
  return { dir, storage, fanqie, fusion, titleCheck, agent };
}
