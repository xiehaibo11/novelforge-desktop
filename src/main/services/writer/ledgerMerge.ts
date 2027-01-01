import type {
  CharacterCard,
  CharacterRole,
  ExtractLedgerRequest,
  ExtractLedgerResponse,
  ForeshadowItem,
  StoryLedgerEvent,
} from '../../../shared/types';
import {
  isBlockedAutoCharacter,
  MAX_AUTO_NEW_CHARACTERS_PER_CHAPTER,
  resolveExistingCharacterName,
  rolePriority,
} from './characterFilter';
import { cleanStringArray, isRecord } from './textUtils';

export function mergeLlmExtractedLedger(
  raw: unknown,
  req: ExtractLedgerRequest,
  fallback: ExtractLedgerResponse,
): ExtractLedgerResponse {
  if (!isRecord(raw)) {
    return fallback;
  }

  const { chapter, characters, openForeshadows, currentLedger } = req;
  const existingNames = new Set(characters.map((c) => c.name.trim()));
  const chapterSummary =
    typeof raw.chapterSummary === 'string' && raw.chapterSummary.trim().length > 0
      ? raw.chapterSummary.trim().slice(0, 180)
      : fallback.chapterSummary;

  const location =
    typeof raw.currentTimeLocation === 'string' && raw.currentTimeLocation.trim().length > 0
      ? raw.currentTimeLocation.trim().slice(0, 64)
      : fallback.updatedLedger.currentTimeLocation;

  const protagonistState =
    typeof raw.protagonistState === 'string' && raw.protagonistState.trim().length > 0
      ? raw.protagonistState.trim().slice(0, 120)
      : fallback.updatedLedger.protagonistState;

  const inventoryAdded = cleanStringArray(raw.inventory, 18, 32);
  const mergedInventory =
    inventoryAdded.length > 0
      ? inventoryAdded // 提示词要的就是主角当前全部持有，整表替换，旧账里的误识别条目才能被清掉
      : fallback.updatedLedger.inventory;

  const keyChanges = cleanStringArray(raw.keyChanges, 5, 64);

  const hasProtagonist = characters.some((c) => c.role === 'protagonist');
  const candidateCards: CharacterCard[] = [];
  if (Array.isArray(raw.newCharacters)) {
    for (let i = 0; i < Math.min(6, raw.newCharacters.length); i += 1) {
      const item = raw.newCharacters[i];
      if (!isRecord(item) || typeof item.name !== 'string') continue;
      const name = item.name.trim().slice(0, 16);
      if (
        name.length < 2 ||
        existingNames.has(name) ||
        candidateCards.some((c) => c.name === name)
      ) {
        continue;
      }
      const rawRole: CharacterRole =
        item.role === 'protagonist' ||
        item.role === 'antagonist' ||
        item.role === 'ally' ||
        item.role === 'mentor' ||
        item.role === 'other'
          ? item.role
          : 'other';
      // 一本书只能有一个主角卡，防止模型把关键配角标成第二个主角
      const role: CharacterRole = rawRole === 'protagonist' && hasProtagonist ? 'ally' : rawRole;
      const archetype =
        typeof item.archetype === 'string' && item.archetype.trim().length > 0
          ? item.archetype.trim().slice(0, 64)
          : `第${chapter.chapterNo}章出场人物`;
      const currentState =
        typeof item.currentState === 'string' && item.currentState.trim().length > 0
          ? item.currentState.trim().slice(0, 80)
          : `第${chapter.chapterNo}章已出场`;
      if (isBlockedAutoCharacter({ name, role, archetype, currentState }, characters)) {
        continue;
      }
      const motivation = typeof item.motivation === 'string' ? item.motivation.trim().slice(0, 50) : '';
      const weakness = typeof item.weakness === 'string' ? item.weakness.trim().slice(0, 40) : '';
      const relation = typeof item.relation === 'string' ? item.relation.trim().slice(0, 32) : '';
      const bioParts = [
        motivation ? `诉求：${motivation}` : '',
        weakness ? `软肋：${weakness}` : '',
        relation ? `关系：${relation}` : '',
      ].filter((part) => part.length > 0);
      candidateCards.push({
        id: `char-ai-${Date.now()}-${i}`,
        name,
        role,
        archetype,
        traits: cleanStringArray(item.traits, 4, 14),
        catchphrase:
          typeof item.catchphrase === 'string' ? item.catchphrase.trim().slice(0, 64) : '',
        currentState,
        notes:
          bioParts.length > 0
            ? `${bioParts.join('｜')}（第${chapter.chapterNo}章自动建卡）`
            : `由第${chapter.chapterNo}章记忆账本自动抽取沉淀。`,
      });
    }
  }
  const newCharacters = candidateCards
    .sort((a, b) => rolePriority(a.role) - rolePriority(b.role))
    .slice(0, MAX_AUTO_NEW_CHARACTERS_PER_CHAPTER);

  const characterStateUpdates: Array<{ readonly name: string; readonly currentState: string }> = [];
  const seenUpdatedNames = new Set<string>();
  if (Array.isArray(raw.characterStateUpdates)) {
    for (const item of raw.characterStateUpdates.slice(0, 10)) {
      if (!isRecord(item) || typeof item.name !== 'string' || typeof item.currentState !== 'string') {
        continue;
      }
      const rawName = item.name.trim();
      const canonicalName = resolveExistingCharacterName(rawName, characters) ?? rawName;
      const state = item.currentState.trim().slice(0, 90);
      if (canonicalName.length > 0 && state.length > 0 && !seenUpdatedNames.has(canonicalName)) {
        seenUpdatedNames.add(canonicalName);
        characterStateUpdates.push({ name: canonicalName, currentState: state });
      }
    }
  }

  const validOpenIds = new Set(openForeshadows.filter((f) => f.status === 'open').map((f) => f.id));
  const resolvedForeshadowIds = Array.isArray(raw.resolvedForeshadowIds)
    ? raw.resolvedForeshadowIds.filter(
        (id: unknown): id is string => typeof id === 'string' && validOpenIds.has(id),
      )
    : [];

  const newForeshadows: ForeshadowItem[] = [];
  if (Array.isArray(raw.newForeshadows)) {
    for (let i = 0; i < Math.min(3, raw.newForeshadows.length); i += 1) {
      const item = raw.newForeshadows[i];
      if (!isRecord(item) || typeof item.title !== 'string') continue;
      const title = item.title.trim().slice(0, 40);
      if (!title) continue;
      newForeshadows.push({
        id: `fs-ai-${Date.now()}-${i}`,
        title,
        detail: typeof item.detail === 'string' ? item.detail.trim().slice(0, 140) : '',
        plantedChapter: chapter.chapterNo,
        status: 'open',
      });
    }
  }

  const event: StoryLedgerEvent = {
    chapterNo: chapter.chapterNo,
    title: chapter.title,
    summary: chapterSummary,
    location,
    keyChanges: keyChanges.length > 0 ? keyChanges : fallback.updatedLedger.chapterEvents.find((e) => e.chapterNo === chapter.chapterNo)?.keyChanges ?? [],
  };

  const mergedEvents = [
    ...currentLedger.chapterEvents.filter((e) => e.chapterNo !== chapter.chapterNo),
    event,
  ]
    .sort((a, b) => a.chapterNo - b.chapterNo)
    .slice(-15);

  return {
    updatedLedger: {
      ...currentLedger,
      currentTimeLocation: location,
      protagonistState,
      inventory: mergedInventory,
      chapterEvents: mergedEvents,
      updatedAt: new Date().toISOString(),
    },
    chapterSummary,
    // 新人物只认 AI 明确给出来的列表，绝不回退本地规则（本地正则会把「闻言」一类词当人名建卡）
    newCharacters,
    characterStateUpdates,
    resolvedForeshadowIds,
    newForeshadows,
  };
}
