import type { StoryLedger } from '../../../shared/types';
import { pickRelated } from './recall';

export const MAX_LEDGER_CHAPTER_EVENTS = 24;
export const MAX_LEDGER_IRREVERSIBLE_FACTS = 60;
const PROMPT_IRREVERSIBLE_CAP = 24;
const RECENT_EVENTS_WITH_CHANGES = 10;

export function createEmptyStoryLedger(now = new Date().toISOString()): StoryLedger {
  return {
    currentTimeLocation: '',
    protagonistState: '',
    inventory: [],
    worldRules: [],
    styleSample: '',
    chapterEvents: [],
    updatedAt: now,
  };
}

/**
 * 格式化全书记忆账本。
 * 若传入 beforeChapterNo 且账本已记到更后面的章节，则保留恒定有效的 worldRules，
 * 但屏蔽更晚章节的主角状态、背包、铁账与事件，避免重写中间章时被后文剧透误判。
 */
export function formatStoryLedgerContext(
  ledger?: StoryLedger,
  beforeChapterNo?: number,
  focusQuery = '',
): string {
  if (!ledger) {
    return '';
  }
  const stateIsPrior =
    beforeChapterNo === undefined ||
    (ledger.chapterEvents.length > 0 &&
      ledger.chapterEvents.every((e) => e.chapterNo < beforeChapterNo));

  const lines: string[] = [];
  if (stateIsPrior && ledger.currentTimeLocation.trim()) {
    lines.push(`- 当前时间与地点：${ledger.currentTimeLocation.trim()}`);
  }
  if (stateIsPrior && ledger.protagonistState.trim()) {
    lines.push(`- 主角当前状态（境界/伤势/身份）：${ledger.protagonistState.trim()}`);
  }
  if (stateIsPrior && ledger.inventory.length > 0) {
    lines.push(`- 背包道具与资源账本：${ledger.inventory.join('、')}`);
  }
  if (ledger.worldRules.length > 0) {
    lines.push(
      `- 本书世界观死规则（严禁违背）：\n  ${ledger.worldRules.map((r) => `· ${r}`).join('\n  ')}`,
    );
  }
  if (stateIsPrior && ledger.irreversibleFacts && ledger.irreversibleFacts.length > 0) {
    const facts = ledger.irreversibleFacts;
    const picked =
      facts.length <= PROMPT_IRREVERSIBLE_CAP
        ? facts
        : (() => {
            const latest = facts.slice(-8);
            const older = facts.slice(0, -8);
            const matched = focusQuery.trim()
              ? pickRelated(older, (f) => f, focusQuery, PROMPT_IRREVERSIBLE_CAP - latest.length)
              : older.slice(-(PROMPT_IRREVERSIBLE_CAP - latest.length));
            return [...matched, ...latest];
          })();
    lines.push(
      `- 不可逆铁账（已考完大事/已耗尽或归还道具/永久伤残与死亡，后续严禁吃书翻案）：\n  ${picked.map((f) => `· ${f}`).join('\n  ')}`,
    );
  }
  if (stateIsPrior && ledger.chapterEvents.length > 0) {
    const all = ledger.chapterEvents.slice(-MAX_LEDGER_CHAPTER_EVENTS);
    const splitAt = Math.max(0, all.length - RECENT_EVENTS_WITH_CHANGES);
    const eventText = all
      .map((ev, idx) => {
        const changes =
          idx >= splitAt && ev.keyChanges.length > 0
            ? `（变动：${ev.keyChanges.slice(0, 3).join('；')}）`
            : '';
        return `  · 第${ev.chapterNo}章《${ev.title}》[@${ev.location || '主场景'}]：${ev.summary}${changes}`;
      })
      .join('\n');
    lines.push(`- 已发生剧情账本（严禁吃书或重复已发生桥段）：\n${eventText}`);
  }
  return lines.length > 0 ? `【全书记忆账本 · 连续性死基准】\n${lines.join('\n')}` : '';
}
