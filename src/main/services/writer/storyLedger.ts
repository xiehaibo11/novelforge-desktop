import type { StoryLedger } from '../../../shared/types';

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

export function formatStoryLedgerContext(ledger?: StoryLedger): string {
  if (!ledger) {
    return '';
  }
  const lines: string[] = [];
  if (ledger.currentTimeLocation.trim()) {
    lines.push(`- 当前时间与地点：${ledger.currentTimeLocation.trim()}`);
  }
  if (ledger.protagonistState.trim()) {
    lines.push(`- 主角当前状态（境界/伤势/身份）：${ledger.protagonistState.trim()}`);
  }
  if (ledger.inventory.length > 0) {
    lines.push(`- 背包道具与资源账本：${ledger.inventory.join('、')}`);
  }
  if (ledger.worldRules.length > 0) {
    lines.push(`- 本书世界观死规则（严禁违背）：\n  ${ledger.worldRules.map((r) => `· ${r}`).join('\n  ')}`);
  }
  if (ledger.chapterEvents.length > 0) {
    const recent = ledger.chapterEvents.slice(-5);
    const eventText = recent
      .map(
        (ev) =>
          `  · 第${ev.chapterNo}章《${ev.title}》[@${ev.location || '主场景'}]：${ev.summary}${
            ev.keyChanges.length > 0 ? `（变动：${ev.keyChanges.slice(0, 3).join('；')}）` : ''
          }`,
      )
      .join('\n');
    lines.push(`- 已发生剧情账本（严禁吃书或重复已发生桥段）：\n${eventText}`);
  }
  return lines.length > 0 ? `【全书记忆账本 · 连续性死基准】\n${lines.join('\n')}` : '';
}
