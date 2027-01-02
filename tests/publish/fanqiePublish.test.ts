import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_PUBLISH_CONFIG } from '@shared/constants';
import type { ChapterItem, PublishBatchResponse, PublishChapterRequest } from '@shared/types';
import { fillChapterScript, submitChapterScript } from '../../src/main/services/publish/fanqieScripts';
import { testConnector } from '../../src/main/services/publish/connectorTest';
import type { FanqiePage } from '../../src/main/services/publish/fanqieSession';
import { openFanqieSession } from '../../src/main/services/publish/fanqieSession';
import { PublishService } from '../../src/main/services/publishService';
import { StorageService } from '../../src/main/services/storageService';
import { withChapterLock } from '../../src/main/services/writer/chapterLock';

const tempDirs: string[] = [];
afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

interface FakeSite {
  readonly page: FanqiePage;
  /** 真正点过「确认提交」的章号和 AI 申报 */
  readonly submitted: string[];
  readonly filled: number[];
  readonly closed: () => boolean;
  /** 停下时写在窗口标题上的原因 */
  readonly stoppedFor: () => string;
}

/** 假的番茄后台：按脚本内容认出是哪一步，不碰真网站 */
function fakeSite(options: { books?: unknown; latest?: number; failSubmitAt?: number; onSubmit?: (no: number) => Promise<void> } = {}): FakeSite {
  const submitted: string[] = [];
  const filled: number[] = [];
  let isClosed = false;
  let reason = '';
  const run = async (script: string): Promise<unknown> => {
    if (script.includes('/book_list/')) return options.books ?? [{ id: '9', name: '别的书' }, { id: '7', name: '武堂' }];
    if (script.includes('/chapter_list/')) return options.latest ?? 5;
    const no = Number(/"chapterNo":(\d+)/.exec(script)?.[1]);
    if (script.includes("button(settings, '确认提交')")) {
      await options.onSubmit?.(no);
      if (no === options.failSubmitAt) return { ok: false, message: '番茄弹出提示：今日字数已达上限' };
      submitted.push(`${no}${script.includes('"usedAi":true') ? '用了AI' : '没用AI'}`);
      return { ok: true, message: '已提交番茄审核' };
    }
    filled.push(no);
    return { ok: true, message: '' };
  };
  return { page: { load: async () => undefined, run, stopped: (why) => { reason = why; }, close: () => { isClosed = true; } }, submitted, filled, closed: () => isClosed, stoppedFor: () => reason };
}

function chapter(no: number, body = '正文内容'.repeat(20)): ChapterItem {
  return {
    id: `c${no}`, chapterNo: no, title: `第${no}章：标题${no}`, volumeName: '第一卷', outlineHook: '', outlineConflict: '',
    outlinePayoff: '', memeLine: '', content: body, authorNote: '', status: 'polished', updatedAt: '2026-12-29T00:00:00.000Z',
  };
}

/** 存一本 8 章的书，选其中几章来发（软件保存时会按顺序重编章号，所以要存整本） */
async function publishTo(
  site: FakeSite,
  picked: ChapterItem[],
  req: Partial<PublishChapterRequest> = {},
  onReady?: (storage: StorageService) => void,
): Promise<PublishBatchResponse> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-fanqie-pub-'));
  tempDirs.push(dir);
  const storage = new StorageService(dir);
  const settings = await storage.getSettings();
  await storage.saveSettings({ ...settings, publishing: { ...DEFAULT_PUBLISH_CONFIG, minWordCountGate: 10, maxAiScoreGate: 100 } });
  await storage.updateProject({ title: '《武堂》' });
  await storage.saveChapters([1, 2, 3, 4, 5, 6, 7, 8].map((no) => picked.find((c) => c.chapterNo === no) ?? chapter(no)));
  onReady?.(storage);
  const service = new PublishService(storage, () => site.page);
  return service.publishChapters({ chapterIds: picked.map((c) => c.id), connector: 'fanqie', mode: 'publish', ...req });
}

const statusOf = (res: PublishBatchResponse): (string | undefined)[] => res.updatedChapters.map((c) => c.publishStatus);

describe('一键发布到番茄', () => {
  it('按章号顺序发，默认申报用了 AI，番茄上已有的章跳过，发完关窗口', async () => {
    const site = fakeSite({ latest: 5 });
    const res = await publishTo(site, [chapter(7), chapter(5), chapter(6)]);
    expect(site.submitted).toEqual(['6用了AI', '7用了AI']);
    expect(res.succeeded).toBe(2);
    expect(res.results.find((r) => r.chapterNo === 5)?.message).toContain('没有重复发');
    expect(res.updatedChapters.find((c) => c.chapterNo === 6)?.publishedPlatforms).toEqual(['番茄小说作家专区']);
    // 番茄上已有的章补记成已发布，免得精修再去改它
    expect(res.updatedChapters.find((c) => c.chapterNo === 5)?.publishStatus).toBe('published');
    expect(site.closed()).toBe(true);
  });

  it('有一章没发成功就停，后面的不发，窗口留给作者看', async () => {
    const site = fakeSite({ latest: 5, failSubmitAt: 7 });
    const res = await publishTo(site, [chapter(6), chapter(7), chapter(8)], { usedAi: false });
    expect(site.submitted).toEqual(['6没用AI']);
    expect(site.filled).toEqual([6, 7]);
    expect(res.results.map((r) => r.message)).toEqual([
      '已提交番茄审核', '番茄弹出提示：今日字数已达上限', '前面有章节没发成功，这章先没发',
    ]);
    expect(statusOf(res).slice(5)).toEqual(['published', 'failed', undefined]);
    // 原因跟着章节存下来，回执关掉后还看得到
    expect(res.updatedChapters.map((c) => c.publishError).slice(5)).toEqual([undefined, '番茄弹出提示：今日字数已达上限', undefined]);
    expect(site.closed()).toBe(false);
    expect(site.stoppedFor()).toContain('今日字数已达上限');
  });

  it('发完一章马上记；轮到哪章才读哪章的正文；正在发的章不能精修', async () => {
    let storage: StorageService | undefined;
    const seen: unknown[] = [];
    const site = fakeSite({ latest: 5, onSubmit: async (no) => {
      if (!storage || no !== 7) return;
      const projectId = await storage.getActiveProjectId();
      const saved = await storage.getActiveChapters(projectId);
      seen.push(saved[5]?.publishStatus, await withChapterLock('c7', '精修', async () => '进来了').catch((e: Error) => e.message));
      await storage.updateChapter(projectId, 'c8', () => ({ content: '刚改好的新正文'.repeat(20) }));
      await storage.updateChapter(projectId, 'c7', () => ({ content: '作者正好在这时存了新稿'.repeat(20) }));
    } });
    const fills: string[] = [];
    const run = site.page.run;
    const page: FanqiePage = { ...site.page, run: async (script) => { fills.push(script); return run(script); } };
    const res = await publishTo({ ...site, page }, [chapter(6), chapter(7), chapter(8)], {}, (s) => { storage = s; });
    expect(seen).toEqual(['published', '这一章正在发布，等它做完再来']);
    expect(fills.some((s) => s.includes('"chapterNo":8') && s.includes('刚改好的新正文'))).toBe(true);
    expect(res.succeeded).toBe(3);
    expect(res.results[1]?.message).toContain('平台上是改之前的版本');
  });

  it('提交后番茄换页把结果冲掉了：番茄上有这一章就算发成功，没有才算失败', async () => {
    for (const arrivedAt of [6, 5]) {
      const site = fakeSite({ latest: 5, onSubmit: async () => { throw new Error('番茄页面太久没有反应，已停下'); } });
      const run = site.page.run;
      let reads = 0;
      const page: FanqiePage = { ...site.page, run: async (script) => (script.includes('/chapter_list/') && (reads += 1) > 1 ? arrivedAt : run(script)) };
      const res = await publishTo({ ...site, page }, [chapter(6)]);
      expect(statusOf(res)[5]).toBe(arrivedAt === 6 ? 'published' : 'failed');
      expect(site.stoppedFor()).toBe(arrivedAt === 6 ? '' : '番茄页面太久没有反应，已停下');
    }
  });

  it('正在精修的章不发，后面的也先不发', async () => {
    const site = fakeSite({ latest: 5 });
    const res = await withChapterLock('c6', '精修', () => publishTo(site, [chapter(6), chapter(7)]));
    expect(site.submitted).toEqual([]);
    expect(res.results.map((r) => r.message)).toEqual(['这一章正在精修，等它做完再发', '前面有章节没发成功，这章先没发']);
    expect(statusOf(res)).not.toContain('failed');
  });

  it('质检没过的章会挡住后面的章，免得跳章', async () => {
    const site = fakeSite({ latest: 5 });
    const res = await publishTo(site, [chapter(6, '太短'), chapter(7)]);
    expect(site.submitted).toEqual([]);
    expect(res.failed).toBe(2);
  });

  it('不能跳章；存草稿不提交、也不标成已发布', async () => {
    const skipped = await publishTo(fakeSite({ latest: 5 }), [chapter(8)]);
    expect(skipped.results[0]?.message).toContain('请先发第6章');

    const site = fakeSite({ latest: 5 });
    const draft = await publishTo(site, [chapter(6)], { mode: 'draft' });
    expect(draft.succeeded).toBe(1);
    expect(site.submitted).toEqual([]);
    expect(statusOf(draft)).not.toContain('published');
  });

  it('没有同名的书、同名有两本、没登录或定时发时整批报错，一章都不填', async () => {
    const other = fakeSite({ books: [{ id: '9', name: '别的书' }] });
    await expect(publishTo(other, [chapter(6)])).rejects.toThrow('《别的书》');
    expect(other.filled).toEqual([]);
    const twins = fakeSite({ books: [{ id: '1', name: '武堂' }, { id: '2', name: '武堂' }] });
    await expect(publishTo(twins, [chapter(6)])).rejects.toThrow('没有和');
    await expect(publishTo(fakeSite(), [chapter(6)], { mode: 'schedule' })).rejects.toThrow('定时');
    await expect(openFanqieSession(fakeSite({ books: 'login' }).page, '武堂', 0)).rejects.toThrow('登录');
  });

  it('提交后番茄换页把结果冲掉了：先遇瞬时抛错与列表延迟(chapterNo-1)，轮询恢复后仍算成功', async () => {
    const site = fakeSite({ latest: 5, onSubmit: async () => { throw new Error('页面中途跳转，脚本被冲掉了'); } });
    const run = site.page.run;
    let listCalls = 0;
    const page: FanqiePage = {
      ...site.page,
      run: async (script) => {
        if (!script.includes('/chapter_list/')) return run(script);
        listCalls += 1;
        if (listCalls === 1) return 5; // 会话初始化读取最新章号
        if (listCalls === 2) throw new Error('页面中途跳转，脚本被冲掉了'); // 换页瞬间失败
        if (listCalls === 3) return 5; // 接口缓存尚未刷新，仍返回上一章号
        return 6; // 重试后刷出已提交的新章号
      },
    };
    const session = await openFanqieSession(page, '武堂', 1);
    const result = await session.publish({ chapterNo: 6, title: '第6章：破局', text: '正文内容'.repeat(20), mode: 'publish', usedAi: true });
    expect(result.message).toContain('已提交番茄审核');
    expect(session.latestNo()).toBe(6);
  });

  it('仅有序号无正文的章节名（如 第6章）会被质检拦截，测试连接器失败时也会关闭页面', async () => {
    const site = fakeSite({ latest: 5 });
    const blankTitle = { ...chapter(6), title: '第6章' };
    const res = await publishTo(site, [blankTitle]);
    expect(site.submitted).toEqual([]);
    expect(res.results[0]?.ok).toBe(false);
    expect(res.results[0]?.message).toContain('章节标题尚未正式拟定');

    let closed = false;
    await expect(
      testConnector(
        { ...DEFAULT_PUBLISH_CONFIG, activeConnector: 'fanqie' },
        () => ({
          load: async () => { throw new Error('网络断开'); },
          run: async () => null,
          stopped: () => undefined,
          close: () => { closed = true; },
        }),
      ),
    ).rejects.toThrow('网络断开');
    expect(closed).toBe(true);
  });

  it('正文里有特殊字符时，页面脚本仍是合法的 JS', () => {
    const text = '引号"\'`${x}\\ </script>\u2028下一行\u2029结束\n第二段';
    for (const script of [
      fillChapterScript({ bookId: '7', bookName: '武堂', chapterNo: 6, title: text, text }),
      submitChapterScript({ chapterNo: 6, title: text, usedAi: true }),
    ]) {
      expect(() => new Function(`return () => ${script}`)).not.toThrow();
    }
  });
});
