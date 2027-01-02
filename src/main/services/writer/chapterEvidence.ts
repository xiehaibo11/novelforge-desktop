import type { ChapterItem, CharacterCard, StoryLedger } from '../../../shared/types';
import { formatCharacterSummary } from './characters';
import { formatStoryLedgerContext } from './storyLedger';

/** 重写或审阅旧章时，后文状态不能提前给本章人物。保留早先事件与不随时间变化的规则。 */
export function priorContext(
  chapterNo: number, characters: readonly CharacterCard[], ledger: StoryLedger | undefined, focus: string,
): { cast: string; ledgerBlock: string } {
  const newer = ledger?.chapterEvents.some((event) => event.chapterNo >= chapterNo) === true;
  const prior = ledger && newer
    ? {
        ...ledger, currentTimeLocation: '', protagonistState: '', inventory: [], irreversibleFacts: [],
        chapterEvents: ledger.chapterEvents.filter((event) => event.chapterNo < chapterNo),
      }
    : ledger;
  return {
    cast: formatCharacterSummary(characters, focus, !newer),
    ledgerBlock: formatStoryLedgerContext(prior, undefined, focus),
  };
}

/** 保留开场、过程与结局；省略处显式标出，避免相隔很远的动作被当成同一时刻。 */
export function excerptWrittenProse(content: string, budget: number): string {
  const trimmed = content.trim();
  if (trimmed.length <= budget) return trimmed;
  const head = Math.floor(budget / 4);
  const midStart = Math.floor((trimmed.length - head) / 2);
  return `${trimmed.slice(0, head)}\n…\n${trimmed.slice(midStart, midStart + head)}\n…\n${trimmed.slice(-(budget - 2 * head))}`;
}

/** 取设定的首尾，免得审稿和精修只看到能力优势，漏掉末尾的限制与代价。 */
export function canonExcerpt(value: string, limit: number): string {
  const text = value.trim();
  const half = Math.floor(limit / 2);
  return text.length <= limit ? text : `${text.slice(0, half)}…${text.slice(-half)}`;
}

export function recentReviewEvidence(chapters: readonly ChapterItem[] | undefined, chapterNo: number): string {
  const recent = (chapters ?? [])
    .filter((c) => c.chapterNo < chapterNo && (c.content.trim() || c.chapterSummary?.trim()))
    .sort((a, b) => a.chapterNo - b.chapterNo)
    .slice(-3);
  if (!recent.length) return '';
  return [
    '【近 3 章剧情与爽点参照】摘要只供定位，事实以正文为准。省略处不推断。',
    ...recent.map((c) => {
      const summary = c.chapterSummary?.trim().slice(0, 180);
      const prose = excerptWrittenProse(c.content, 360);
      return [
        `第${c.chapterNo}章 ${c.title}`,
        summary && !prose.includes(summary) ? `摘要：${summary}` : '',
        prose ? `正文节选：${prose}` : '',
      ].filter(Boolean).join('\n');
    }),
  ].join('\n');
}
