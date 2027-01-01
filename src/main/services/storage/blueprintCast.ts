// 融书蓝图初始角色抽取：遵循番茄「开篇精简人物、配角随剧情自然出场」原则，不再硬塞苏青禾/沈长老等写死模板配角。
import type { CharacterCard, FusionBlueprint } from '../../../shared/types';
import { extractAntagonistName, extractProtagonistName } from './blueprintNames';

export function extractCharactersFromBlueprint(blueprint: FusionBlueprint): CharacterCard[] {
  const protagName = extractProtagonistName(blueprint.protagonistCard, blueprint.openingSample);
  const rivalName = extractAntagonistName(blueprint, protagName);
  const firstMeme = blueprint.goldenThreeChapters[0]?.memeLine?.trim() ?? '';
  const firstConflict = blueprint.goldenThreeChapters[0]?.conflict?.trim() ?? '';
  const secondConflict = blueprint.goldenThreeChapters[1]?.conflict?.trim() ?? '';
  const nowTs = Date.now();

  const traitMatches = blueprint.protagonistCard
    .split(/[，,、；;。！!\s+＋]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 8 && !/^主角|^人设|^表面|^【/.test(s))
    .slice(0, 4);

  const protagCard: CharacterCard = {
    id: `char-bp-protag-${nowTs}`,
    name: protagName,
    role: 'protagonist',
    archetype: blueprint.protagonistCard.trim().slice(0, 80) || '冷静反套路破局主角',
    traits: traitMatches.length > 0 ? traitMatches : ['反差感强', '冷静破局', '行动力足'],
    catchphrase: firstMeme,
    currentState: `第1章切入主线：${blueprint.goldenThreeChapters[0]?.hook?.slice(0, 40) || '危机开局'}`,
    notes: blueprint.protagonistCard.trim(),
  };

  if (!rivalName) {
    return [protagCard];
  }

  const rivalCard: CharacterCard = {
    id: `char-bp-antag-${nowTs + 1}`,
    name: rivalName,
    role: 'antagonist',
    archetype: '蓝图开局冲突直接对手',
    traits: ['利益驱动', '步步紧逼'],
    catchphrase: '',
    currentState: (firstConflict || secondConflict || '开局与主角正面博弈').slice(0, 60),
    notes: `来自蓝图开局冲突：${firstConflict}`,
  };

  return [protagCard, rivalCard];
}
