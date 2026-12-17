import type {
  ChapterItem,
  CharacterCard,
  DramaCameraMotion,
  DramaCharacterVisual,
  DramaStoryboardRequest,
  NovelProject,
} from '../../../shared/types';

export interface StoryboardContext {
  readonly project: NovelProject;
  readonly chapter?: ChapterItem;
  readonly characters: readonly CharacterCard[];
}

export const CAMERA_SEQUENCE: readonly DramaCameraMotion[] = [
  'zoom-in',
  'pan-right',
  'zoom-out',
  'pan-left',
  'zoom-in',
  'static',
];

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function randomSeed(seedOffset: number): number {
  return ((Date.now() + seedOffset * 9973) % 900_000_000) + 100_000;
}

export function inferCharacterAppearanceEn(char: CharacterCard, styleId: DramaStoryboardRequest['visualStyle']): string {
  const blob = `${char.name} ${char.archetype} ${char.traits.join(' ')} ${char.notes} ${char.role}`;
  const isFemale = /女|师姐|公主|大小姐|千金|圣女|皇后|苏|林婉|雪|月/.test(blob);
  const genderTerm = isFemale ? 'young Chinese woman' : 'young Chinese man';
  const outfit =
    styleId === 'urban-romance'
      ? isFemale
        ? 'tailored designer evening dress, pearl earrings, sleek dark hair'
        : 'bespoke charcoal business suit, crisp white shirt, sharp jawline'
      : styleId === 'cyberpunk-3d'
        ? 'futuristic dark tactical coat with glowing cyan trim, sleek hairstyle'
        : styleId === 'dark-suspense'
          ? 'weathered dark trench coat, tense sharp eyes, moody rim lighting'
          : char.role === 'antagonist'
            ? 'ornate dark crimson and gold embroidered robe, arrogant cold expression'
            : isFemale
              ? 'flowing celadon silk hanfu robe, jade hairpin, resolute calm gaze'
              : 'dark ink-blue martial hanfu robe with silver belt, calm sharp eyes';

  const roleCue =
    char.role === 'protagonist'
      ? 'charismatic lead, determined expression'
      : char.role === 'antagonist'
        ? 'menacing rival, cold smirk'
        : 'expressive supporting character';
  return `${genderTerm}, ${outfit}, ${roleCue}`;
}

export function buildDefaultCharacterBible(
  characters: readonly CharacterCard[],
  styleId: DramaStoryboardRequest['visualStyle'],
): DramaCharacterVisual[] {
  if (characters.length === 0) {
    return [
      {
        name: '主角',
        role: 'protagonist',
        appearanceZh: '轮廓分明、眼神沉静锐利、衣着利落有辨识度的核心主角',
        appearanceEn: inferCharacterAppearanceEn(
          {
            id: 'default-protagonist',
            name: '主角',
            role: 'protagonist',
            archetype: '冷静果决主角',
            traits: ['冷静', '果断'],
            catchphrase: '',
            currentState: '',
            notes: '',
          },
          styleId,
        ),
      },
    ];
  }
  return characters.slice(0, 5).map((char) => ({
    name: char.name,
    role: char.role,
    appearanceZh:
      [char.archetype, ...char.traits].filter(Boolean).join(' · ').slice(0, 60) ||
      `${char.name}（${char.role}）`,
    appearanceEn: inferCharacterAppearanceEn(char, styleId),
  }));
}

export function inferLocationEn(zhText: string, styleId: DramaStoryboardRequest['visualStyle']): string {
  if (/丹房|药|炉/.test(zhText)) return 'ancient Chinese alchemy chamber, bronze pill furnace with glowing embers and rising mist';
  if (/大殿|宗门|长老|演武/.test(zhText)) return 'grand ancient xianxia sect hall, towering stone pillars, drifting mountain clouds';
  if (/医院|病房|走廊|凶宅|怪谈|禁区|黑夜|墓/.test(zhText)) return 'eerie dimly lit misty corridor at night, flickering cold fluorescent light, deep shadows';
  if (/公司|写字楼|宴会|酒店|豪门|别墅/.test(zhText)) return 'luxury modern Shanghai penthouse overlooking glittering night skyline, glass windows';
  if (/剑|战场|秘境|洞府|荒野/.test(zhText)) return 'dramatic misty cliffside battlefield, floating sword energy sparks, storm clouds';
  if (styleId === 'urban-romance') return 'modern luxury cityscape at golden hour, warm cinematic bokeh lights';
  if (styleId === 'dark-suspense') return 'rainy dark neon alley at midnight, wet reflective pavement, fog';
  return 'dramatic atmospheric Chinese drama scene, cinematic depth and volumetric lighting';
}

export function inferSceneLocationZh(zhText: string, fallback: string): string {
  const m =
    /(废丹房|演武场|执事堂|藏经阁|宗门大殿|后山禁地|摩天大楼|宴会厅|废弃医院|诡异走廊|地下室|古老神殿|灵田|酒楼|宫殿)/.exec(
      zhText,
    );
  return m ? m[1] : fallback;
}

export function splitScriptIntoBeats(rawText: string, targetCount: number): string[] {
  const cleaned = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (cleaned.length === 0) {
    return [];
  }

  // Split long paragraphs by Chinese sentence punctuation
  const sentences: string[] = [];
  for (const para of cleaned) {
    const parts = para
      .split(/(?<=[。！？!?…”」])/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 4);
    if (parts.length > 0) {
      sentences.push(...parts);
    } else {
      sentences.push(para);
    }
  }

  if (sentences.length <= targetCount) {
    return sentences;
  }

  const buckets: string[] = [];
  const step = sentences.length / targetCount;
  for (let i = 0; i < targetCount; i += 1) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    const slice = sentences.slice(start, end).join(' ');
    buckets.push(slice.slice(0, 120));
  }
  return buckets;
}

export function estimateNarrationDurationSec(narration: string): number {
  const pureChars = narration.replace(/[\s，。！？、：；“”"'（）()【】\[\]—…]/g, '').length;
  // Short drama pacing: ~4.5 Chinese chars / second, clamped between 3.5s and 9.5s
  const est = pureChars / 4.6 + 0.9;
  return Number(Math.max(3.5, Math.min(9.5, est)).toFixed(1));
}

