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
import { MAX_LEDGER_CHAPTER_EVENTS, MAX_LEDGER_IRREVERSIBLE_FACTS } from './storyLedger';

function zhBigrams(text: string): ReadonlySet<string> {
  const clean = text.replace(/[^\u4e00-\u9fa5\d]/g, '');
  const set = new Set<string>();
  for (let i = 0; i + 2 <= clean.length; i += 1) set.add(clean.slice(i, i + 2));
  return set;
}

/** 轻量近义去重：防止 AI 隔几章换措辞复读同一条不可逆铁账挤满槽位 */
function mergeIrreversibleFacts(existing: readonly string[], incoming: readonly string[]): string[] {
  const kept = [...existing];
  for (const raw of incoming) {
    const fact = raw.trim();
    if (!fact) continue;
    const bNew = zhBigrams(fact);
    const dupIdx = kept.findIndex((old) => {
      if (old === fact) return true;
      const bOld = zhBigrams(old);
      if (bNew.size < 3 || bOld.size < 3) return false;
      let inter = 0;
      for (const p of bNew) if (bOld.has(p)) inter += 1;
      return inter / (bNew.size + bOld.size - inter) >= 0.65;
    });
    if (dupIdx >= 0) {
      if (fact.length > kept[dupIdx].length) kept[dupIdx] = fact;
    } else {
      kept.push(fact);
    }
  }
  return kept.slice(-MAX_LEDGER_IRREVERSIBLE_FACTS);
}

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
      ? raw.chapterSummary.trim().slice(0, 220)
      : fallback.chapterSummary;

  const location =
    typeof raw.currentTimeLocation === 'string' && raw.currentTimeLocation.trim().length > 0
      ? raw.currentTimeLocation.trim().slice(0, 64)
      : currentLedger.currentTimeLocation;

  const protagonistState =
    typeof raw.protagonistState === 'string' && raw.protagonistState.trim().length > 0
      ? raw.protagonistState.trim().slice(0, 160)
      : currentLedger.protagonistState;

  const inventoryAdded = cleanStringArray(raw.inventory, 24, 40);
  const mergedInventory =
    inventoryAdded.length > 0 || (Array.isArray(raw.inventory) && raw.inventory.length === 0)
      ? inventoryAdded // 提示词要的就是主角当前全部持有，整表替换，旧账里的误识别条目才能被清掉
      : currentLedger.inventory;

  const keyChanges = cleanStringArray(raw.keyChanges, 5, 64);
  const newIrreversible = cleanStringArray(raw.irreversibleFacts, 4, 100);
  const mergedIrreversible = mergeIrreversibleFacts(
    currentLedger.irreversibleFacts ?? [],
    newIrreversible,
  );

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
      const canonicalName = resolveExistingCharacterName(rawName, characters)?.trim();
      const state = item.currentState.trim().slice(0, 160);
      if (canonicalName && state.length > 0 && !seenUpdatedNames.has(canonicalName)) {
        seenUpdatedNames.add(canonicalName);
        characterStateUpdates.push({ name: canonicalName, currentState: state });
      }
    }
  }

  // 有些模型会把已登场角色又放进新卡，旧做法只去重，连同它的最新处境一起丢了。
  if (Array.isArray(raw.newCharacters)) {
    for (const item of raw.newCharacters.slice(0, 6)) {
      if (!isRecord(item) || typeof item.name !== 'string' || typeof item.currentState !== 'string') continue;
      const name = resolveExistingCharacterName(item.name, characters)?.trim();
      const currentState = item.currentState.trim().slice(0, 160);
      if (!name || !currentState || seenUpdatedNames.has(name)) continue;
      characterStateUpdates.push({ name, currentState });
      seenUpdatedNames.add(name);
    }
  }

  const open = openForeshadows.filter((f) => f.status === 'open' && f.plantedChapter <= chapter.chapterNo);
  const lookup = (value: string): ForeshadowItem | undefined => {
    const key = value.trim();
    const byId = open.find((f) => f.id === key);
    if (byId) return byId;
    const byTitle = open.filter((f) => f.title.trim() === key);
    return byTitle.length === 1 ? byTitle[0] : undefined;
  };
  const resolved = new Set<string>();
  if (Array.isArray(raw.resolvedForeshadowIds)) {
    for (const token of raw.resolvedForeshadowIds) {
      const item = typeof token === 'string' ? lookup(token) : undefined;
      if (item) resolved.add(item.id);
    }
  }
  const resolvedForeshadowIds = [...resolved];
  const newForeshadows: ForeshadowItem[] = [];
  let added = 0;
  if (Array.isArray(raw.newForeshadows)) {
    for (const item of raw.newForeshadows.slice(0, 10)) {
      if (!isRecord(item)) continue;
      const title = typeof item.title === 'string' ? item.title.trim().slice(0, 40) : '';
      const detail = typeof item.detail === 'string' ? item.detail.trim().slice(0, 180) : '';
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      const existing = id ? open.find((f) => f.id === id) : lookup(title);
      if (existing) {
        if (detail && !resolved.has(existing.id) && !newForeshadows.some((f) => f.id === existing.id)) {
          newForeshadows.push({ ...existing, detail });
        }
        continue;
      }
      if (id || !title || open.some((f) => f.title.trim() === title) ||
          newForeshadows.some((f) => f.title === title)) continue;
      if (added >= 3) continue;
      added++;
      newForeshadows.push({
        id: `fs-ai-${Date.now()}-${newForeshadows.length}`,
        title, detail, plantedChapter: chapter.chapterNo, status: 'open',
      });
    }
  }

  const event: StoryLedgerEvent = {
    chapterNo: chapter.chapterNo,
    title: chapter.title,
    summary: chapterSummary,
    location,
    // 细纲只表达计划，不能把尚未发生的情节补成已落地事实。
    keyChanges,
  };

  const maxExistingChapterNo = currentLedger.chapterEvents.reduce(
    (max, ev) => Math.max(max, ev.chapterNo),
    0,
  );
  const isHistoricalResync = maxExistingChapterNo > chapter.chapterNo;
  const mergedEvents = [
    ...currentLedger.chapterEvents.filter((e) => e.chapterNo !== chapter.chapterNo),
    event,
  ]
    .sort((a, b) => a.chapterNo - b.chapterNo)
    .slice(-MAX_LEDGER_CHAPTER_EVENTS);

  return {
    updatedLedger: {
      ...currentLedger,
      // 重同步历史旧章时只回写该章事件与铁账，绝不拿旧章状态和背包倒灌覆盖当前最新进度
      currentTimeLocation: isHistoricalResync ? currentLedger.currentTimeLocation : location,
      protagonistState: isHistoricalResync ? currentLedger.protagonistState : protagonistState,
      inventory: isHistoricalResync ? currentLedger.inventory : mergedInventory,
      ...(mergedIrreversible.length > 0 ? { irreversibleFacts: mergedIrreversible } : {}),
      chapterEvents: mergedEvents,
      updatedAt: new Date().toISOString(),
    },
    chapterSummary,
    // 新人物只认 AI 明确给出来的列表，绝不回退本地规则（本地正则会把「闻言」一类词当人名建卡）
    newCharacters,
    // 回补旧章不能把已更新到后文的角色、线索状态改回旧版本。
    characterStateUpdates: isHistoricalResync ? [] : characterStateUpdates,
    resolvedForeshadowIds,
    newForeshadows: isHistoricalResync ? newForeshadows.filter((f) => !open.some((o) => o.id === f.id)) : newForeshadows,
  };
}
