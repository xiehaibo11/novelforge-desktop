import type { DeAiGenreProfile, DeAiOptions } from '../../../shared/types';
import { buildDialogueRules } from './dialogueRules';
import { buildNarrationRules } from './narrationRules';
import { escapeRegExp, normalizeCustomCliches, splitDialogueSegments, trimHalfWidthSpace } from './textUtils';
import { applyReplacementList, boostBurstiness } from './replacementEngine';

export function rewriteLocally(
  text: string,
  options: DeAiOptions,
): { rewrittenText: string; appliedRules: string[] } {
  const appliedSet = new Set<string>();
  const genreProfile: DeAiGenreProfile = options.genreProfile ?? 'general';
  const narrationRules = buildNarrationRules(genreProfile);
  const dialogueRules = buildDialogueRules();
  const customCliches = normalizeCustomCliches(options.customCliches);

  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const rewrittenParagraphs = paragraphs.map((paragraph) => {
    if (paragraph.trim().length === 0) {
      return '';
    }
    const segments = splitDialogueSegments(paragraph);
    const processed = segments.map((seg) => {
      if (seg.isDialogue) {
        if (options.preserveDialogue) {
          return seg.text;
        }
        return applyReplacementList(
          seg.text,
          dialogueRules,
          options.intensity,
          appliedSet,
        );
      }
      let chunk = applyReplacementList(
        seg.text,
        narrationRules,
        options.intensity,
        appliedSet,
      );
      if (customCliches.length > 0) {
        for (const word of customCliches) {
          const matcher = new RegExp(escapeRegExp(word), 'g');
          const replaced = chunk.replace(matcher, '');
          if (replaced !== chunk) {
            chunk = replaced;
            appliedSet.add(`清理自定义违禁套话词库（如“${word}”）`);
          }
        }
      }
      chunk = boostBurstiness(chunk, options.intensity, appliedSet);
      return chunk;
    });

    return processed
      .join('')
      .replace(/[，,]\s*([。！？!?])/g, '$1')
      .replace(/([，,]){2,}/g, '$1')
      .replace(/([，。！？])，+/g, '$1')
      .replace(/。。+/g, '。')
      .replace(/^[，,。]+/, '')
      .replace(/^[ \t]+|[ \t]+$/g, '');
  });

  const rewrittenText = trimHalfWidthSpace(rewrittenParagraphs.join('\n'));

  const appliedRules = Array.from(appliedSet);
  if (appliedRules.length === 0) {
    appliedRules.push('全文已处于较低 AI 味状态，保留原文节奏未做破坏性改写');
  }

  return { rewrittenText, appliedRules };
}
