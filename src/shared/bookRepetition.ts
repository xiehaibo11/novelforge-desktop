import type { ChapterItem, CharacterCard, NovelProject, StoryLedger } from './types';

/** 全书反复出现的说法：单看一章没毛病，连着读就露馅，单章检测查不出来 */
export interface OverusedPhrase {
  readonly phrase: string;
  /** 出现在多少章里 */
  readonly chapterCount: number;
}

/** 用来认出设定词的材料 */
export interface BookSetting {
  readonly project: Pick<NovelProject, 'title' | 'premise' | 'goldenFinger'>;
  readonly characters: readonly CharacterCard[];
  readonly storyLedger?: StoryLedger;
}

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const MIN_PHRASE = 4;
const MAX_PHRASE = 20;
/** 隔几章原样再说一遍的长句：看最近几章、至少几个字 */
const ECHO_CHAPTERS = 5;
const ECHO_PHRASE = 7;
/** 只看最近这些章：更早的读者已经淡忘，全书一起算也会越写越慢 */
const RECENT_CHAPTERS = 30;
const MAX_PHRASES = 30;
/** 切在半截上的虚词，去掉后再判断够不够长 */
const EDGE_NOISE = /^[的了着得地在把被往到从向里和也又就还是]+|[的了着得在把被往到从向里和也又就还是一不没]+$/g;

function writtenRecently(chapters: readonly ChapterItem[]): ChapterItem[] {
  return chapters.filter((c) => c.content.trim().length > 0).slice(-RECENT_CHAPTERS);
}

interface SegmentEntry {
  readonly mark: number;
  readonly text: string;
  active: number[];
}

/** 在至少 minChapters 章里都出现过的说法，值是出现的章数 */
function sharedPhrases(segmentsByChapter: readonly (readonly string[])[], minSize: number, minChapters: number): Map<string, number> {
  const found = new Map<string, number>();
  const entries: SegmentEntry[] = [];
  segmentsByChapter.forEach((segments, chapterIdx) => {
    const mark = chapterIdx + 1;
    for (const text of segments) {
      if (text.length >= minSize) entries.push({ mark, text, active: [] });
    }
  });
  if (entries.length === 0) return found;

  for (let size = minSize; size <= MAX_PHRASE; size += 1) {
    // 高 16 位记出现章数，低 16 位记最近出现过的章序号（支持最多 65535 章），省掉几万个 Set 分配
    const seen = new Map<string, number>();
    for (const entry of entries) {
      const { mark, text, active } = entry;
      if (size === minSize) {
        for (let i = 0; i + size <= text.length; i += 1) {
          const gram = text.slice(i, i + size);
          const prev = seen.get(gram) ?? 0;
          if ((prev & 0xffff) !== mark) seen.set(gram, (((prev >>> 16) + 1) << 16) | mark);
        }
      } else {
        for (let k = 0; k < active.length; k += 1) {
          const i = active[k];
          const gram = text.slice(i, i + size);
          const prev = seen.get(gram) ?? 0;
          if ((prev & 0xffff) !== mark) seen.set(gram, (((prev >>> 16) + 1) << 16) | mark);
        }
      }
    }

    const frequent = new Set<string>();
    for (const [gram, packed] of seen) {
      const count = packed >>> 16;
      if (count < minChapters) continue;
      frequent.add(gram);
      const phrase = gram.replace(EDGE_NOISE, '');
      if (phrase.length >= minSize) found.set(phrase, Math.max(found.get(phrase) ?? 0, count));
    }
    if (frequent.size === 0 || size === MAX_PHRASE) break;

    // 下一轮（size + 1）只有 i 与 i + 1 两处都命中的位置才可能继续频繁，直接收窄位置表
    let remaining = 0;
    for (const entry of entries) {
      const { text, active } = entry;
      const nextActive: number[] = [];
      if (size === minSize) {
        let prevHit = frequent.has(text.slice(0, size));
        for (let i = 0; i + size < text.length; i += 1) {
          const nextHit = frequent.has(text.slice(i + 1, i + 1 + size));
          if (prevHit && nextHit) nextActive.push(i);
          prevHit = nextHit;
        }
      } else {
        for (let k = 0; k + 1 < active.length; k += 1) {
          const i = active[k];
          if (
            active[k + 1] === i + 1 &&
            frequent.has(text.slice(i, i + size)) &&
            frequent.has(text.slice(i + 1, i + 1 + size))
          ) {
            nextActive.push(i);
          }
        }
      }
      entry.active = nextActive;
      remaining += nextActive.length;
    }
    if (remaining === 0) break;
  }
  return found;
}

/** 找出最近几十章里反复用的说法，和最近几章刚说过又说的长句；人名、招式、地名这些设定词不算 */
export function findOverusedPhrases(chapters: readonly ChapterItem[], setting: BookSetting): OverusedPhrase[] {
  const { project, characters, storyLedger } = setting;
  const written = writtenRecently(chapters);
  const minChapters = Math.max(4, Math.ceil(written.length / 4));

  const names = [...new Set(characters.map((c) => c.name.trim()).filter((n) => n.length >= 2))].sort(
    (a, b) => b.length - a.length,
  );
  const namePattern = names.length > 0 ? new RegExp(names.map(escapeRegExp).join('|'), 'g') : null;
  const settingText = [
    project.title,
    project.premise,
    project.goldenFinger,
    ...characters.map((c) => `${c.name} ${c.archetype} ${c.notes}`),
    ...(storyLedger
      ? [
          ...storyLedger.worldRules,
          ...(storyLedger.irreversibleFacts ?? []),
          ...storyLedger.inventory,
          ...storyLedger.chapterEvents.flatMap((e) => [e.summary, ...e.keyChanges]),
        ]
      : []),
    ...written.map((c) => `${c.title} ${c.outlineHook} ${c.outlineConflict} ${c.outlinePayoff}`),
  ].join('\n');
  const segmentsByChapter = written.map((c) =>
    (namePattern ? c.content.replace(namePattern, '|') : c.content).split(/[^\u4e00-\u9fa5]+/),
  );

  const found = new Map(
    [
      // 新书头几章不够下「用滥」的结论，但一长串字隔几章原样再来一遍，两次就算
      ...sharedPhrases(segmentsByChapter.slice(-ECHO_CHAPTERS), ECHO_PHRASE, 2),
      ...sharedPhrases(segmentsByChapter, MIN_PHRASE, minChapters),
    ].filter(([phrase]) => !settingText.includes(phrase)),
  );

  const kept: OverusedPhrase[] = [];
  for (const [phrase, chapterCount] of [...found].sort((a, b) => b[0].length - a[0].length || b[1] - a[1])) {
    // 半截的「配在这里谈」已经包含在更长的说法里
    if (kept.some((k) => k.phrase.includes(phrase) && k.chapterCount >= chapterCount * 0.6)) continue;
    kept.push({ phrase, chapterCount });
  }
  return kept.sort((a, b) => b.chapterCount - a.chapterCount || b.phrase.length - a.phrase.length).slice(0, MAX_PHRASES);
}

/** 角色卡上的代表台词，正文里已经原样说过的那些；「莫急」这种短口头禅本来就该反复说，不算 */
function spokenSamples(chapters: readonly ChapterItem[], characters: readonly CharacterCard[]): string[] {
  const parts = characters.flatMap((c) => c.catchphrase.split(/[^\u4e00-\u9fa5]+/)).filter((part) => part.length >= ECHO_PHRASE);
  return [...new Set(parts)].filter((part) => chapters.some((c) => c.content.includes(part))).slice(0, 12);
}

/** 写新章时交给大模型的提醒：哪些说法别再用、最近几章是怎么收尾的 */
export function buildAvoidRepeatNote(chapters: readonly ChapterItem[], setting: BookSetting): string {
  const phrases = findOverusedPhrases(chapters, setting);
  const spoken = spokenSamples(chapters, setting.characters);
  const endings = writtenRecently(chapters)
    .slice(-5)
    .map((c) => `第${c.chapterNo}章「${c.content.trim().replace(/\s+/g, '').slice(-60)}」`);
  return [
    phrases.length > 0
      ? `- 这些说法全书已经用滥，本章旁白和台词都别再出现，换成贴合当下场景的新动作、新说法：${phrases.map((p) => p.phrase).join('、')}`
      : '',
    spoken.length > 0 ? `- 这些台词前面已经原样说过，本章不要再说第二遍：${spoken.join('、')}` : '',
    endings.length >= 3
      ? `- 最近几章的结尾：${endings.join('；')}。本章结尾换一种收法，不要再用同类的物件、声响或人影。`
      : '',
  ]
    .filter((line) => line.length > 0)
    .join('\n');
}
