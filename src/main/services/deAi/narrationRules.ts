import type { DeAiGenreProfile } from '../../../shared/types';
import type { ReplacementRule } from './replacementEngine';
import { buildNarrationRulesPrimary } from './narrationRulesPrimary';
import { buildNarrationRulesSecondary } from './narrationRulesSecondary';

export function buildNarrationRules(genreProfile: DeAiGenreProfile = 'general'): ReplacementRule[] {
  return [
    ...buildNarrationRulesPrimary(),
    ...buildNarrationRulesSecondary(genreProfile),
  ];
}
