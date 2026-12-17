import type { DeAiIntensity } from '../../../shared/types';

export interface ReplacementRule {
  readonly pattern: RegExp;
  readonly light: string | ((...args: string[]) => string);
  readonly medium: string | ((...args: string[]) => string);
  readonly hardcore: string | ((...args: string[]) => string);
  readonly stage: string;
}

export function applyReplacementList(
  input: string,
  rules: readonly ReplacementRule[],
  intensity: DeAiIntensity,
  appliedSet: Set<string>,
): string {
  let current = input;
  for (const rule of rules) {
    const replacement = rule[intensity];
    const next =
      typeof replacement === 'function'
        ? current.replace(rule.pattern, (...args: string[]) => replacement(...args))
        : current.replace(rule.pattern, replacement);
    if (next !== current) {
      appliedSet.add(rule.stage);
      current = next;
    }
  }
  return current;
}

export function boostBurstiness(
  narration: string,
  intensity: DeAiIntensity,
  appliedSet: Set<string>,
): string {
  if (intensity === 'light') {
    return narration;
  }
  const threshold = intensity === 'hardcore' ? 32 : 38;
  const sentences = narration.split(/(?<=[。！？!?])/);
  const transformed = sentences.map((sentence) => {
    const trimmed = sentence.trim();
    if (trimmed.length < threshold) {
      return sentence;
    }
    const commaPositions: number[] = [];
    for (let i = 0; i < trimmed.length; i += 1) {
      if (trimmed[i] === '，') {
        commaPositions.push(i);
      }
    }
    if (commaPositions.length < 2) {
      return sentence;
    }
    // 在靠近中段且前句语义完整（>=16字）的逗号处断句，制造自然短句节奏
    const targetIdx = commaPositions.find(
      (pos) => pos >= 16 && pos <= Math.floor(trimmed.length * 0.68),
    );
    if (targetIdx === undefined) {
      return sentence;
    }
    const before = trimmed.slice(0, targetIdx);
    const after = trimmed.slice(targetIdx + 1);
    if (after.length < 8) {
      return sentence;
    }
    appliedSet.add('拆分过长平缓句，拉高句长方差与短句爆发力');
    return `${before}。${after}`;
  });
  return transformed.join('');
}
