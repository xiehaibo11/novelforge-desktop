import type { CharacterCard, ForeshadowItem } from '../../../shared/types';
import {
  CLICHE_AI_NAMING_PROMPT_RULE,
  formatCharacterBioSnippet,
  isGarbageOrTitleOnlyName,
  isRetiredCharacterState,
  rolePriority,
} from './characterFilter';
import { pickRelated } from './recall';

/** 没点到名的人补到这么多张为止；点到名的都给，另设上限防止太长 */
const FILL_CARDS = 14;
const MAX_CARDS = 30;
/** 伏笔：最近埋的几条，加上和眼下最相关的几条 */
const NEWEST_FORESHADOWS = 3;
const RELATED_FORESHADOWS = 5;
/** 本地规则从正文里认出来、之后再没更新过的卡：除了名字什么都没有，名字还常常认错（「闻言」「双手」） */
const isBareCard = (c: CharacterCard): boolean => c.id.startsWith('char-ledger-') && /^于第\d+章《.*》登场$/.test(c.currentState);

/** 书写长了有上百张卡，只给用得上的：主角在前，about 里点到名的按先后都给，不够再按核心活跃角色补齐（排除已退场/已身亡旧龙套） */
function pickCards(characters: readonly CharacterCard[], about: string): CharacterCard[] {
  const rank = (c: CharacterCard): number => (c.role === 'protagonist' ? -1 : about.indexOf(c.name));
  const usable = characters.filter((c) => !isBareCard(c) && !isGarbageOrTitleOnlyName(c.name));
  const named = usable
    .filter((c) => c.role === 'protagonist' || about.includes(c.name))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, MAX_CARDS);
  const namedSet = new Set(named);
  const others = usable
    .filter((c) => !namedSet.has(c) && !isRetiredCharacterState(c.currentState))
    .sort((a, b) => rolePriority(a.role) - rolePriority(b.role));
  return [...named, ...others.slice(0, Math.max(0, FILL_CARDS - named.length))];
}

export function pickProtagonist(characters: readonly CharacterCard[]): CharacterCard {
  const found = characters.find((c) => c.role === 'protagonist') ?? characters[0];
  if (found) {
    return found;
  }
  return {
    id: 'fallback-protag',
    name: '主角',
    role: 'protagonist',
    archetype: '冷静反套路破局者',
    traits: ['嘴毒心细', '护短'],
    catchphrase: '“规则是你们定的，可漏洞是我先发现的。”',
    currentState: '刚切入冲突现场',
    notes: '',
  };
}

export function pickAntagonist(characters: readonly CharacterCard[]): CharacterCard {
  const found =
    characters.find((c) => c.role === 'antagonist') ??
    characters.find((c) => c.role !== 'protagonist');
  if (found) {
    return found;
  }
  return {
    id: 'fallback-antag',
    name: '对手',
    role: 'antagonist',
    archetype: '自负的高位压迫者',
    traits: ['爱面子', '轻敌'],
    catchphrase: '“区区无名之辈，也敢在这里放肆？”',
    currentState: '步步紧逼',
    notes: '',
  };
}

export function pickAlly(characters: readonly CharacterCard[]): CharacterCard | undefined {
  return characters.find((c) => c.role === 'ally' || c.role === 'mentor');
}

export function stripQuotes(text: string): string {
  return text.trim().replace(/^[“"「『]+|[”"」』]+$/g, '');
}

/** about 是这次要写或要查的内容，越要紧的放越前；卡上的处境已经记到后面章节时，withState 传 false */
export function formatCharacterSummary(characters: readonly CharacterCard[], about: string, withState = true): string {
  if (characters.length === 0) {
    return `暂无独立角色卡，请严格依据项目梗概保持人设统一，并随剧情自然引入新人物（${CLICHE_AI_NAMING_PROMPT_RULE}）。`;
  }
  const picked = pickCards(characters, about);
  const cards = picked
    .map((c) => {
      const bio = formatCharacterBioSnippet(c.notes);
      return `- ${c.name}（${c.role}｜${c.archetype}）：特征[${c.traits.join('、') || '鲜明'}]；说话样例：${c.catchphrase || '自然口语'}${bio ? `；动机/背景：${bio}` : ''}${withState ? `；当前状态：${c.currentState || '正常'}` : ''}`;
    })
    .join('\n');
  const dynamicHint =
    picked.length <= 1
      ? `；当前为单主角轻启动模式：其余对手、配角与见证人请随本章具体剧情自然出场，写完后记账会自动为值得返场的立体角色建卡`
      : '';
  return `（说话样例只用来学腔调，台词要按当场的事现写，不要把样例原句搬进正文；旁白叫同一个人，从头到尾用同一个名字${dynamicHint}；${CLICHE_AI_NAMING_PROMPT_RULE}）\n${cards}`;
}

export function formatOpenForeshadows(foreshadows: readonly ForeshadowItem[], about: string): string {
  const open = foreshadows.filter((f) => f.status === 'open');
  const openOnes = [
    ...open.slice(0, NEWEST_FORESHADOWS), // 新埋的排在最前
    ...pickRelated(open.slice(NEWEST_FORESHADOWS), (f) => f.title + f.detail, about, RELATED_FORESHADOWS),
  ];
  if (openOnes.length === 0) {
    return '当前无强制回收的未解伏笔。';
  }
  return openOnes
    .map((f) => `- [第${f.plantedChapter}章埋设] ${f.title}：${f.detail}`)
    .join('\n');
}
