import type {
  CharacterCard,
  CharacterRole,
  ExtractLedgerRequest,
  ExtractLedgerResponse,
  ForeshadowItem,
  StoryLedgerEvent,
} from '../../../shared/types';
import { cleanStringArray, isRecord } from './textUtils';
import { isPlaceholderCharacterName } from './titleAnchors';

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

  const newCharacters: CharacterCard[] = [];
  if (Array.isArray(raw.newCharacters)) {
    for (let i = 0; i < Math.min(6, raw.newCharacters.length); i += 1) {
      const item = raw.newCharacters[i];
      if (!isRecord(item) || typeof item.name !== 'string') continue;
      const name = item.name.trim().slice(0, 16);
      if (
        name.length < 2 ||
        existingNames.has(name) ||
        isPlaceholderCharacterName(name) ||
        newCharacters.some((c) => c.name === name)
      ) {
        continue;
      }
      const role: CharacterRole =
        item.role === 'protagonist' ||
        item.role === 'antagonist' ||
        item.role === 'ally' ||
        item.role === 'mentor' ||
        item.role === 'other'
          ? item.role
          : 'other';
      newCharacters.push({
        id: `char-ai-${Date.now()}-${i}`,
        name,
        role,
        archetype:
          typeof item.archetype === 'string' && item.archetype.trim().length > 0
            ? item.archetype.trim().slice(0, 64)
            : `第${chapter.chapterNo}章出场人物`,
        traits: cleanStringArray(item.traits, 4, 14),
        catchphrase:
          typeof item.catchphrase === 'string' ? item.catchphrase.trim().slice(0, 64) : '',
        currentState:
          typeof item.currentState === 'string' && item.currentState.trim().length > 0
            ? item.currentState.trim().slice(0, 80)
            : `第${chapter.chapterNo}章已出场`,
        notes: `由第${chapter.chapterNo}章记忆账本自动抽取沉淀。`,
      });
    }
  }

  const characterStateUpdates: Array<{ readonly name: string; readonly currentState: string }> = [];
  if (Array.isArray(raw.characterStateUpdates)) {
    for (const item of raw.characterStateUpdates.slice(0, 8)) {
      if (!isRecord(item) || typeof item.name !== 'string' || typeof item.currentState !== 'string') {
        continue;
      }
      const name = item.name.trim();
      const state = item.currentState.trim().slice(0, 90);
      if (name.length > 0 && state.length > 0) {
        characterStateUpdates.push({ name, currentState: state });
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
    // 大模型说没有新人物就是没有，不拿本地规则认出来的半截词顶上
    newCharacters: Array.isArray(raw.newCharacters) ? newCharacters : fallback.newCharacters,
    characterStateUpdates,
    resolvedForeshadowIds,
    newForeshadows,
    modeUsed: 'llm',
  };
}
