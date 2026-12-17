import type { RiskLevel } from '../../../shared/types';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function toRiskLevel(score: number): RiskLevel {
  if (score >= 65) {
    return 'high';
  }
  if (score >= 35) {
    return 'medium';
  }
  return 'low';
}

export function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (normalized.length === 0) {
    return [];
  }
  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const sentences: string[] = [];
  for (const para of paragraphs) {
    let buffer = '';
    let inQuote = false;
    for (let i = 0; i < para.length; i += 1) {
      const ch = para[i];
      buffer += ch;
      if (ch === '“' || ch === '「') {
        inQuote = true;
      } else if (ch === '”' || ch === '」') {
        inQuote = false;
        const prev = i > 0 ? para[i - 1] : '';
        const next = i + 1 < para.length ? para[i + 1] : '';
        const isDialogueEnd = /[。！？!?]/.test(prev) && next.length > 0 && !/[，,、]/.test(next);
        if (isDialogueEnd && !/^[他她我林玄掌魔师长]/.test(next)) {
          sentences.push(buffer.trim());
          buffer = '';
        }
      } else if (!inQuote && /[。！？!?]/.test(ch)) {
        const next = i + 1 < para.length ? para[i + 1] : '';
        if (next === '”' || next === '」') {
          continue;
        }
        if (buffer.trim().length > 0) {
          sentences.push(buffer.trim());
          buffer = '';
        }
      }
    }
    if (buffer.trim().length > 0) {
      sentences.push(buffer.trim());
    }
  }
  return sentences;
}

export function computeBurstinessScore(sentences: string[]): number {
  if (sentences.length <= 1) {
    return 50;
  }
  const lengths = sentences.map((s) => s.replace(/\s+/g, '').length);
  const mean = lengths.reduce((sum, len) => sum + len, 0) / lengths.length;
  if (mean === 0) {
    return 50;
  }
  const variance =
    lengths.reduce((sum, len) => sum + Math.pow(len - mean, 2), 0) / lengths.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;

  const shortPunchCount = lengths.filter((len) => len <= 16).length;
  const mediumCount = lengths.filter((len) => len > 16 && len <= 38).length;
  const veryLongCount = lengths.filter((len) => len >= 48).length;

  const shortBonus = Math.min(24, shortPunchCount * 9);
  const mixBonus = shortPunchCount > 0 && mediumCount > 0 ? 12 : 0;
  const longPenalty = veryLongCount * 8;
  const cvScore = Math.min(58, cv * 95);

  return clamp(18 + cvScore + shortBonus + mixBonus - longPenalty, 12, 96);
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

export interface TextSegment {
  readonly isDialogue: boolean;
  readonly text: string;
}

export function splitDialogueSegments(paragraph: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const regex = /(“[^”]+”|「[^」]+」|"[^"\n]+")/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(paragraph);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({
        isDialogue: false,
        text: paragraph.slice(lastIndex, match.index),
      });
    }
    const quoted = match[0];
    // 仅把长度 >= 7 或包含句读的引号内容视为对话，避免把“诛仙阵”这类短专有名词误判为对话
    const isRealDialogue = quoted.length >= 7 || /[，。！？!?：]/.test(quoted);
    segments.push({
      isDialogue: isRealDialogue,
      text: quoted,
    });
    lastIndex = match.index + quoted.length;
    match = regex.exec(paragraph);
  }

  if (lastIndex < paragraph.length) {
    segments.push({
      isDialogue: false,
      text: paragraph.slice(lastIndex),
    });
  }
  return segments;
}

/** 只裁剪半角空白与换行，保留段首全角缩进（U+3000）；JS 的 trim() 会误删全角空格 */
export function trimHalfWidthSpace(text: string): string {
  return text.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
}

export function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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

export function splitOversizedParagraph(para: string, maxChunkChars: number): string[] {
  if (para.length <= maxChunkChars) {
    return [para];
  }
  const sentences = para.split(/(?<=[。！？!?])/).filter((s) => s.length > 0);
  if (sentences.length <= 1) {
    const hardSlices: string[] = [];
    for (let i = 0; i < para.length; i += maxChunkChars) {
      hardSlices.push(para.slice(i, i + maxChunkChars));
    }
    return hardSlices;
  }
  const pieces: string[] = [];
  let buf = '';
  for (const s of sentences) {
    if (buf.length > 0 && buf.length + s.length > maxChunkChars) {
      pieces.push(buf.trim());
      buf = s;
    } else {
      buf += s;
    }
  }
  if (buf.trim().length > 0) {
    pieces.push(buf.trim());
  }
  return pieces;
}

export function splitTextIntoChunks(text: string, maxChunkChars = 2400): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (normalized.length <= maxChunkChars) {
    return [normalized];
  }
  const rawParagraphs = normalized.split('\n');
  const paragraphs: string[] = [];
  for (const para of rawParagraphs) {
    if (para.length > maxChunkChars) {
      paragraphs.push(...splitOversizedParagraph(para, maxChunkChars));
    } else {
      paragraphs.push(para);
    }
  }

  const chunks: string[] = [];
  let buffer = '';

  for (const para of paragraphs) {
    if (buffer.length > 0 && buffer.length + para.length + 1 > maxChunkChars) {
      chunks.push(buffer.trim());
      buffer = para;
    } else {
      buffer = buffer.length > 0 ? `${buffer}\n${para}` : para;
    }
  }
  if (buffer.trim().length > 0) {
    chunks.push(buffer.trim());
  }
  return chunks;
}

export function computeWordCountDeltaPct(originalText: string, rewrittenText: string): number {
  const origLen = originalText.replace(/\s+/g, '').length;
  if (origLen === 0) {
    return 0;
  }
  const nextLen = rewrittenText.replace(/\s+/g, '').length;
  return Math.round(((nextLen - origLen) / origLen) * 100);
}
