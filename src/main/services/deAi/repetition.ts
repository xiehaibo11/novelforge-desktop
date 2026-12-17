import { clamp } from './textUtils';

export function computeRepetitionScore(sentences: readonly string[]): number {
  if (sentences.length < 4) {
    return 0;
  }
  const openers: string[] = [];
  const firstChars: string[] = [];
  let consecutiveTwo = 0;
  let maxConsecutiveTwo = 0;
  let consecutiveOne = 0;
  let maxConsecutiveOne = 0;

  for (const sentence of sentences) {
    const clean = sentence.replace(/^[“「"\s]+/, '').trim();
    const first = clean.slice(0, 1);
    const two = clean.slice(0, 2);

    if (first.length === 1 && /[他她我它这那其]/.test(first)) {
      if (firstChars.length > 0 && firstChars[firstChars.length - 1] === first) {
        consecutiveOne += 1;
        maxConsecutiveOne = Math.max(maxConsecutiveOne, consecutiveOne + 1);
      } else {
        consecutiveOne = 0;
      }
      firstChars.push(first);
    } else {
      consecutiveOne = 0;
      firstChars.push('');
    }

    if (two.length === 2) {
      if (openers.length > 0 && openers[openers.length - 1] === two) {
        consecutiveTwo += 1;
        maxConsecutiveTwo = Math.max(maxConsecutiveTwo, consecutiveTwo + 1);
      } else {
        consecutiveTwo = 0;
      }
      openers.push(two);
    }
  }

  const openerFreq = new Map<string, number>();
  for (const op of openers) {
    openerFreq.set(op, (openerFreq.get(op) ?? 0) + 1);
  }
  let topOpenerCount = 0;
  for (const count of openerFreq.values()) {
    if (count > topOpenerCount) {
      topOpenerCount = count;
    }
  }
  const openerRatio = openers.length > 0 ? topOpenerCount / openers.length : 0;

  const pronounFreq = new Map<string, number>();
  for (const ch of firstChars) {
    if (ch.length > 0) {
      pronounFreq.set(ch, (pronounFreq.get(ch) ?? 0) + 1);
    }
  }
  let topPronounCount = 0;
  for (const count of pronounFreq.values()) {
    if (count > topPronounCount) {
      topPronounCount = count;
    }
  }
  const pronounRatio = sentences.length > 0 ? topPronounCount / sentences.length : 0;

  // 统计跨句重复 4 字短语（排除纯标点）
  const phraseSentenceCount = new Map<string, number>();
  for (const sentence of sentences) {
    const compact = sentence.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '');
    if (compact.length < 6) {
      continue;
    }
    const seenInSentence = new Set<string>();
    for (let i = 0; i <= compact.length - 4; i += 2) {
      const gram = compact.slice(i, i + 4);
      if (!seenInSentence.has(gram)) {
        seenInSentence.add(gram);
        phraseSentenceCount.set(gram, (phraseSentenceCount.get(gram) ?? 0) + 1);
      }
    }
  }
  let repeatedPhrases = 0;
  for (const count of phraseSentenceCount.values()) {
    if (count >= 3) {
      repeatedPhrases += 1;
    }
  }

  const streakTwoPenalty = maxConsecutiveTwo >= 3 ? (maxConsecutiveTwo - 2) * 18 : 0;
  const streakOnePenalty = maxConsecutiveOne >= 3 ? (maxConsecutiveOne - 2) * 16 : 0;
  const ratioPenalty = openerRatio >= 0.45 ? Math.round((openerRatio - 0.35) * 90) : 0;
  const pronounRatioPenalty = pronounRatio >= 0.6 ? Math.round((pronounRatio - 0.45) * 90) : 0;
  const phrasePenalty = Math.min(35, repeatedPhrases * 12);
  return clamp(
    Math.max(streakTwoPenalty, streakOnePenalty) +
      Math.max(ratioPenalty, pronounRatioPenalty) +
      phrasePenalty,
    0,
    100,
  );
}
