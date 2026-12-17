import type { CharacterCard, ForeshadowItem } from '../../../shared/types';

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

export function formatCharacterSummary(characters: readonly CharacterCard[]): string {
  if (characters.length === 0) {
    return '暂无独立角色卡，请严格依据项目梗概保持人设统一。';
  }
  return characters
    .slice(0, 14)
    .map(
      (c) =>
        `- ${c.name}（${c.role}｜${c.archetype}）：特征[${c.traits.join('、') || '鲜明'}]；口癖：${c.catchphrase || '自然口语'}；当前状态：${c.currentState || '正常'}`,
    )
    .join('\n');
}

export function formatOpenForeshadows(foreshadows: readonly ForeshadowItem[]): string {
  const openOnes = foreshadows.filter((f) => f.status === 'open').slice(0, 6);
  if (openOnes.length === 0) {
    return '当前无强制回收的未解伏笔。';
  }
  return openOnes
    .map((f) => `- [第${f.plantedChapter}章埋设] ${f.title}：${f.detail}`)
    .join('\n');
}
