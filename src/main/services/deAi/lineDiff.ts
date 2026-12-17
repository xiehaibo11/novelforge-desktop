import type { DeAiDiffLine } from '../../../shared/types';
import { splitIntoSentences } from './textUtils';

const MAX_LCS_CELLS = 250_000;

function buildLinearLineDiff(a: readonly string[], b: readonly string[]): DeAiDiffLine[] {
  const diff: DeAiDiffLine[] = [];
  const maxLen = Math.max(a.length, b.length);
  for (let idx = 0; idx < maxLen; idx += 1) {
    const left = idx < a.length ? a[idx] : undefined;
    const right = idx < b.length ? b[idx] : undefined;
    if (left !== undefined && right !== undefined && left === right) {
      diff.push({ type: 'same', text: left });
    } else {
      if (left !== undefined) {
        diff.push({ type: 'removed', text: left });
      }
      if (right !== undefined) {
        diff.push({ type: 'added', text: right });
      }
    }
  }
  return diff;
}

export function buildLineDiff(originalText: string, rewrittenText: string): DeAiDiffLine[] {
  const splitLines = (input: string): string[] =>
    input
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

  // 两侧必须使用同一粒度：任一侧为多行时两侧都按行切，否则两侧都按句切，避免单行与多行混比造成错位
  const linesA = splitLines(originalText);
  const linesB = splitLines(rewrittenText);
  const useLines = linesA.length > 1 || linesB.length > 1;
  const a = useLines ? linesA : splitIntoSentences(originalText);
  const b = useLines ? linesB : splitIntoSentences(rewrittenText);
  const n = a.length;
  const m = b.length;

  // 超大文本降级为 O(n+m) 线性逐行对照，避免二维 LCS DP 阻塞主进程或引发 OOM
  if (n * m > MAX_LCS_CELLS) {
    return buildLinearLineDiff(a, b);
  }

  const dp: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const diff: DeAiDiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      diff.push({ type: 'same', text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      diff.push({ type: 'removed', text: a[i] });
      i += 1;
    } else {
      diff.push({ type: 'added', text: b[j] });
      j += 1;
    }
  }
  while (i < n) {
    diff.push({ type: 'removed', text: a[i] });
    i += 1;
  }
  while (j < m) {
    diff.push({ type: 'added', text: b[j] });
    j += 1;
  }
  return diff;
}
