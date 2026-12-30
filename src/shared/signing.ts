// 番茄长篇签约规则（番茄作家课堂）：
// - 完本签约（《平台规则｜完本模式怎么签？》2026-12）：整本写完、按品类到 15 万或 30 万字、封面书名非默认才能申请，一本书共 3 次机会。
//   据 2026-10 媒体报道，Lv.0/Lv.1 作者此后新建的书只能走完本签约，之前建的书不受影响。
// - 半连载签约（平台公告 7711205840270655550，2026-12-04 起）：写到 30 万字就能申请，不用写完，签约后接着连载；一本书共 3 次机会。
// - 连载签约（《签约流程｜番茄签约最全流程详解》）：已发布字数到 2万/5万/8万 各 1 次申请机会，3 次都失败不能再签。
import type { ChapterItem } from './types';

export type SigningMode = 'wanben-15' | 'wanben-30' | 'banlianzai' | 'lianzai';

export const SIGNING_MODES: Readonly<Record<SigningMode, { readonly label: string; readonly thresholds: readonly number[] }>> = {
  'wanben-15': { label: '完本签约 · 15 万字', thresholds: [150000] },
  'wanben-30': { label: '完本签约 · 30 万字', thresholds: [300000] },
  banlianzai: { label: '半连载签约 · 30 万字', thresholds: [300000] },
  lianzai: { label: '连载签约 · 2万/5万/8万', thresholds: [20000, 50000, 80000] },
};

/** 新手（Lv.0/Lv.1）新书只能完本签约，默认按最常见的 15 万字档 */
export const DEFAULT_SIGNING_MODE: SigningMode = 'wanben-15';

export function isSigningMode(value: unknown): value is SigningMode {
  return typeof value === 'string' && Object.hasOwn(SIGNING_MODES, value);
}

/** 安审会把「格式未分段」打回；单段超过这个字数视为没分段 */
const MAX_PARAGRAPH_CHARS = 500;

export interface SigningProgress {
  readonly totalWords: number;
  /** 已到的档数：0 = 一档都没到 */
  readonly reachedTier: number;
  readonly nextThreshold: number | null;
  /** 距下一档还差的字数 */
  readonly remaining: number;
  /** 按平均每章字数估算还要写几章 */
  readonly chaptersToNext: number;
}

export function computeSigningProgress(
  totalWords: number,
  avgChapterWords: number,
  thresholds: readonly number[],
): SigningProgress {
  const reachedTier = thresholds.filter((t) => totalWords >= t).length;
  const nextThreshold = thresholds[reachedTier] ?? null;
  const remaining = nextThreshold === null ? 0 : nextThreshold - totalWords;
  const chaptersToNext = remaining > 0 ? Math.ceil(remaining / Math.max(1000, avgChapterWords)) : 0;
  return { totalWords, reachedTier, nextThreshold, remaining, chaptersToNext };
}

export interface SigningCheckItem {
  readonly id: string;
  readonly label: string;
  readonly status: 'pass' | 'warn' | 'fail';
  readonly detail: string;
}

const TITLE_NUMBER = /^第\s*(\d+)\s*章/;
const PLACEHOLDER = /待拟标题/;

function listChapters(nos: readonly number[]): string {
  const shown = nos.slice(0, 6).map((n) => `第${n}章`).join('、');
  return nos.length > 6 ? `${shown} 等 ${nos.length} 章` : shown;
}

/** 不依赖 AI 的签约前基础体检：字数、标题、序号、空章、分段；完本和半连载另加需要作者自己确认的条件 */
export function checkSigningBasics(
  chapters: readonly ChapterItem[],
  totalWords: number,
  mode: SigningMode,
): SigningCheckItem[] {
  const sorted = [...chapters].sort((a, b) => a.chapterNo - b.chapterNo);
  const firstTier = SIGNING_MODES[mode].thresholds[0] ?? 20000;
  const untitled = sorted.filter((c) => !c.title.trim() || PLACEHOLDER.test(c.title)).map((c) => c.chapterNo);
  const misnumbered = sorted
    .filter((c, i) => {
      const m = TITLE_NUMBER.exec(c.title.trim());
      return c.chapterNo !== i + 1 || (m !== null && Number(m[1]) !== c.chapterNo);
    })
    .map((c) => c.chapterNo);
  const empty = sorted.filter((c) => c.content.trim().length === 0).map((c) => c.chapterNo);
  const unsplit = sorted
    .filter((c) => c.content.split('\n').some((p) => p.trim().length > MAX_PARAGRAPH_CHARS))
    .map((c) => c.chapterNo);

  const basics: SigningCheckItem[] = [
    {
      id: 'words',
      label: `字数到 ${firstTier / 10000} 万字`,
      status: totalWords >= firstTier ? 'pass' : 'fail',
      detail:
        totalWords >= firstTier
          ? `本地全书 ${totalWords.toLocaleString()} 字（平台按已发布、已过审字数算，以作家后台为准）`
          : `本地全书 ${totalWords.toLocaleString()} 字，还差 ${(firstTier - totalWords).toLocaleString()} 字`,
    },
    {
      id: 'titles',
      label: '每章标题都已定好',
      status: untitled.length === 0 ? 'pass' : 'fail',
      detail: untitled.length === 0 ? '没有「待拟标题」的章' : `${listChapters(untitled)} 还是占位标题`,
    },
    {
      id: 'numbering',
      label: '章节序号连续且和标题一致',
      status: misnumbered.length === 0 ? 'pass' : 'fail',
      detail: misnumbered.length === 0 ? '平台要求标题序号与正文对应' : `${listChapters(misnumbered)} 序号不连续或标题里的序号不对`,
    },
    {
      id: 'empty',
      label: '没有空章',
      status: empty.length === 0 ? 'pass' : 'warn',
      detail: empty.length === 0 ? '每章都有正文' : `${listChapters(empty)} 还没写正文，发布前删掉或写完`,
    },
    {
      id: 'paragraphs',
      label: '正文已分段',
      status: unsplit.length === 0 ? 'pass' : 'fail',
      detail:
        unsplit.length === 0
          ? `没有超过 ${MAX_PARAGRAPH_CHARS} 字的大段`
          : `${listChapters(unsplit)} 有超过 ${MAX_PARAGRAPH_CHARS} 字的大段，安审会按「格式未分段」打回`,
    },
  ];
  if (mode === 'lianzai') return basics;
  return [
    ...basics,
    ...(mode === 'banlianzai'
      ? []
      : [{ id: 'ending', label: '故事已经写到结局', status: 'warn' as const, detail: '完本签约要求整本写完，软件判断不了，请自己确认' }]),
    { id: 'cover', label: '封面和书名都不是默认的', status: 'warn', detail: '在作家后台换好封面和书名再申请' },
  ];
}
