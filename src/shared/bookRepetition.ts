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

/** 在至少 minChapters 章里都出现过的说法，值是出现的章数 */
function sharedPhrases(segmentsByChapter: readonly (readonly string[])[], minSize: number, minChapters: number): Map<string, number> {
  const found = new Map<string, number>();
  let shorter: ReadonlySet<string> | null = null;
  for (let size = minSize; size <= MAX_PHRASE; size += 1) {
    const seen = new Map<string, Set<number>>();
    segmentsByChapter.forEach((segments, chapterIdx) => {
      for (const segment of segments) {
        for (let i = 0; i + size <= segment.length; i += 1) {
          const gram = segment.slice(i, i + size);
          // 长的说法要够频繁，去头去尾也必然够频繁，先用上一轮结果筛掉绝大多数
          if (shorter && !(shorter.has(gram.slice(1)) && shorter.has(gram.slice(0, -1)))) continue;
          const chaptersOfGram = seen.get(gram) ?? new Set<number>();
          chaptersOfGram.add(chapterIdx);
          seen.set(gram, chaptersOfGram);
        }
      }
    });
    const frequent = [...seen].filter(([, set]) => set.size >= minChapters);
    if (frequent.length === 0) break;
    for (const [gram, set] of frequent) {
      const phrase = gram.replace(EDGE_NOISE, '');
      if (phrase.length >= minSize) found.set(phrase, Math.max(found.get(phrase) ?? 0, set.size));
    }
    shorter = new Set(frequent.map(([gram]) => gram));
  }
  return found;
}

/** 找出最近几十章里反复用的说法，和最近几章刚说过又说的长句；人名、招式、地名这些设定词不算 */
export function findOverusedPhrases(chapters: readonly ChapterItem[], setting: BookSetting): OverusedPhrase[] {
  const { project, characters, storyLedger } = setting;
  const written = writtenRecently(chapters);
  const minChapters = Math.max(4, Math.ceil(written.length / 4));

  const names = characters.map((c) => c.name.trim()).filter((n) => n.length >= 2);
  const settingText = [
    project.title,
    project.premise,
    project.goldenFinger,
    ...characters.map((c) => `${c.name} ${c.archetype} ${c.notes}`),
    ...(storyLedger
      ? [...storyLedger.worldRules, ...storyLedger.inventory, ...storyLedger.chapterEvents.flatMap((e) => [e.summary, ...e.keyChanges])]
      : []),
    ...written.map((c) => `${c.title} ${c.outlineHook} ${c.outlineConflict} ${c.outlinePayoff}`),
  ].join('\n');
  const segmentsByChapter = written.map((c) =>
    names.reduce((text, name) => text.split(name).join('|'), c.content).split(/[^\u4e00-\u9fa5]+/),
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
