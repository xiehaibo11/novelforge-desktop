import type { RiskLevel } from '../../../shared/types';
import { clamp } from '../writer/textUtils';

export function toRiskLevel(score: number): RiskLevel {
  if (score >= 65) {
    return 'high';
  }
  if (score >= 35) {
    return 'medium';
  }
  return 'low';
}

/** 把一段话切成句子：引号里的台词不拆开，台词和紧跟的叙述算一句 */
export function splitIntoSentences(para: string): string[] {
  const sentences: string[] = [];
  let buffer = '';
  let inQuote = false;
  for (let i = 0; i < para.length; i += 1) {
    const ch = para[i];
    buffer += ch;
    if (ch === '“' || ch === '「') inQuote = true;
    if (ch === '”' || ch === '」') inQuote = false;
    if (!inQuote && /[。！？!?]/.test(ch) && !/[”」』】）)》。！？!?]/.test(para[i + 1] ?? '')) {
      sentences.push(buffer.trim());
      buffer = '';
    }
  }
  sentences.push(buffer.trim());
  return sentences.filter((s) => s.length > 0);
}

export function computeDialogueRatio(text: string): number {
  const compact = text.replace(/\s+/g, '');
  if (compact.length === 0) {
    return 0;
  }
  const matches = text.match(/“[^”]*”|「[^」]*」|"[^"]*"/g) ?? [];
  const dialogueChars = matches.reduce(
    (sum, seg) => sum + seg.replace(/\s+/g, '').length,
    0,
  );
  return clamp((dialogueChars / compact.length) * 100, 0, 100);
}

/** 只裁剪半角空白与换行，保留段首全角缩进（U+3000）；JS 的 trim() 会误删全角空格 */
export function trimHalfWidthSpace(text: string): string {
  return text.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
}

export function normalizeCustomCliches(raw?: readonly string[]): string[] {
  if (!raw || raw.length === 0) {
    return [];
  }
  const unique = new Set<string>();
  for (const item of raw) {
    const trimmed = item.trim();
    if (trimmed.length >= 2 && trimmed.length <= 24) {
      unique.add(trimmed);
    }
  }
  return Array.from(unique).slice(0, 40);
}

export function computeWordCountDeltaPct(originalText: string, rewrittenText: string): number {
  const origLen = originalText.replace(/\s+/g, '').length;
  if (origLen === 0) {
    return 0;
  }
  const nextLen = rewrittenText.replace(/\s+/g, '').length;
  return Math.round(((nextLen - origLen) / origLen) * 100);
}

/** 三个一组并发执行：会员通道每次调用都要开一个命令行进程，不能一次全开 */
export async function runInThrees<T, R>(items: readonly T[], task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += 3) {
    results.push(...(await Promise.all(items.slice(i, i + 3).map(task))));
  }
  return results;
}
