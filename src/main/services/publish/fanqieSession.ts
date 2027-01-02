import type { PublishActionMode } from '../../../shared/types';
import { chapterTitleBody } from '../../../shared/chapterTitle';
import type { FanqieStepResult } from './fanqieScripts';
import { LIST_BOOKS_SCRIPT, fillChapterScript, latestChapterNoScript, submitChapterScript } from './fanqieScripts';
import { isRecord } from './publishHttp';

const WRITER_URL = 'https://fanqienovel.com/main/writer';

/** 番茄后台页面的最小操作面；测试里换成假页面，不碰真网站 */
export interface FanqiePage {
  readonly load: (url: string) => Promise<void>;
  readonly run: (script: string) => Promise<unknown>;
  /** 没发完就停了：窗口留着，标题写明原因 */
  readonly stopped: (reason: string) => void;
  readonly close: () => void;
}

export interface FanqieBook {
  readonly id: string;
  readonly name: string;
}

export interface FanqieChapterInput {
  readonly chapterNo: number;
  readonly title: string;
  readonly text: string;
  readonly mode: PublishActionMode;
  readonly usedAi: boolean;
}

export interface FanqieSession {
  /** 番茄上已有的最新章号，审核中的也算 */
  readonly latestNo: () => number;
  readonly publish: (input: FanqieChapterInput) => Promise<{ remoteUrl: string; message: string }>;
  readonly close: () => void;
}

function plainName(name: string): string {
  return name.replace(/[《》\s]/g, '');
}

function parseBooks(raw: unknown): FanqieBook[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.filter(
    (b): b is FanqieBook => isRecord(b) && typeof b.id === 'string' && /^\d+$/.test(b.id) && typeof b.name === 'string',
  );
}

function isWindowClosedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('发布窗口已关闭') || msg.includes('窗口已关闭');
}

/** 页面刚打开或刚跳转时接口可能还没就绪，隔一会儿再读，读不到返回 null */
async function readWithRetry<T>(
  read: () => Promise<T | null>,
  retryDelayMs: number,
  maxAttempts = 10,
): Promise<T | null> {
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      const value = await read();
      if (value !== null) return value;
    } catch (err: unknown) {
      if (isWindowClosedError(err)) throw err;
    }
    if (i + 1 < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }
  return null;
}

export async function listFanqieBooks(page: FanqiePage, retryDelayMs = 1000): Promise<FanqieBook[]> {
  await page.load(`${WRITER_URL}/book-manage`);
  const books = await readWithRetry(async () => parseBooks(await page.run(LIST_BOOKS_SCRIPT)), retryDelayMs);
  if (!books) {
    throw new Error('没有读到番茄的作品列表，请先到「各大平台扫码登录」登录番茄作家');
  }
  return books;
}

async function runStep(page: FanqiePage, script: string): Promise<string> {
  const raw = await page.run(script);
  const result: FanqieStepResult =
    isRecord(raw) && typeof raw.ok === 'boolean' && typeof raw.message === 'string'
      ? { ok: raw.ok, message: raw.message }
      : { ok: false, message: '番茄页面没有返回结果' };
  if (!result.ok) throw new Error(result.message);
  return result.message;
}

/**
 * 打开番茄后台并认准要发的书：书名必须和软件里的作品名完全一致，避免发进同账号的别的书；
 * 章号必须接着番茄上最新的一章，避免跳章和重复。
 */
export async function openFanqieSession(
  page: FanqiePage,
  projectTitle: string,
  retryDelayMs = 1000,
): Promise<FanqieSession> {
  const books = await listFanqieBooks(page, retryDelayMs);
  const matched = books.filter((b) => plainName(b.name) === plainName(projectTitle));
  const book = matched[0];
  if (!book || matched.length > 1) {
    const existing = books.map((b) => `《${b.name}》`).join('、') || '还没有作品';
    throw new Error(
      `番茄账号里没有和「${projectTitle}」同名的书（现有：${existing}）。请先在番茄建书，或把两边书名改成一样；刚改的书名要等番茄审核通过`,
    );
  }
  const readLatestNo = (): Promise<number | null> =>
    readWithRetry(async () => {
      const value = await page.run(latestChapterNoScript(book.id));
      return typeof value === 'number' ? value : null;
    }, retryDelayMs);
  const confirmChapterSubmitted = async (targetNo: number): Promise<boolean> => {
    const found = await readWithRetry(
      async () => {
        const value = await page.run(latestChapterNoScript(book.id));
        return typeof value === 'number' && value >= targetNo ? value : null;
      },
      Math.min(retryDelayMs, 650),
      5,
    );
    return found !== null;
  };
  const latest = await readLatestNo();
  if (latest === null) {
    throw new Error(`没有读到《${book.name}》在番茄上的最新章号，为避免重复发布已停下`);
  }
  let latestNo = latest;

  return {
    latestNo: () => latestNo,
    publish: async (input) => {
      const { chapterNo, text, usedAi } = input;
      if (input.mode !== 'draft' && chapterNo !== latestNo + 1) {
        throw new Error(`番茄上最新是第${latestNo}章，请先发第${latestNo + 1}章，不能跳到第${chapterNo}章`);
      }
      const title = chapterTitleBody(input.title);
      await page.load(`${WRITER_URL}/${book.id}/publish/?enter_from=newchapter_0`);
      await runStep(page, fillChapterScript({ bookId: book.id, bookName: book.name, chapterNo, title, text }));
      const remoteUrl = `${WRITER_URL}/chapter-manage/${book.id}&${encodeURIComponent(book.name)}?type=1`;
      // 填完时番茄已自动存进草稿箱
      if (input.mode === 'draft') return { remoteUrl, message: '已存到番茄草稿箱' };
      const message = await runStep(page, submitChapterScript({ chapterNo, title, usedAi })).catch(async (err: unknown) => {
        if (isWindowClosedError(err)) throw err;
        // 提交后番茄马上换页，会把等结果的脚本冲掉，且列表接口可能滞后 1-3 秒才同步：轮询直到见到该章号
        if (await confirmChapterSubmitted(chapterNo).catch(() => false)) return '已提交番茄审核';
        throw err;
      });
      latestNo = chapterNo;
      return { remoteUrl, message };
    },
    close: page.close,
  };
}
