export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function toStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) {
    return [...fallback];
  }
  const cleaned = value
    .filter((item: unknown): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());
  return cleaned.length > 0 ? cleaned : [...fallback];
}

export function measureDialogueRatio(text: string): number {
  const compact = text.replace(/\s+/g, '');
  if (compact.length === 0) {
    return 45;
  }
  const matches = text.match(/“[^”]*”|「[^」]*」|"[^"]*"/g) ?? [];
  const dialogueChars = matches.reduce((sum, segment) => sum + segment.replace(/\s+/g, '').length, 0);
  return clamp((dialogueChars / compact.length) * 100, 18, 78);
}

export function measureConflictDensity(corpus: string): number {
  const conflictKeywords = [
    '杀', '灭', '崩', '报错', '死', '叛', '挑衅', '围剿', '打脸', '反杀',
    '反派', '魔尊', '问责', '危机', '炸炉', '崩溃', '退婚', '篡改', '越权',
    '裁员', '仲裁', '破防', '追杀', '诡异', '卡死', '翻车',
  ];
  let hits = 0;
  for (const word of conflictKeywords) {
    if (corpus.includes(word)) {
      hits += 1;
    }
  }
  const exclamations = (corpus.match(/[！？!?]/g) ?? []).length;
  return clamp(56 + hits * 4 + exclamations * 2, 48, 96);
}

export function cleanBookName(title: string): string {
  return title.replace(/^《|》$/g, '').trim() || title;
}
