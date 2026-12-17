import type { FusionMatchKind } from '@shared/types';

export type KindFilter = 'all' | FusionMatchKind;

export function getKindBadgeStyle(kind: FusionMatchKind): string {
  if (kind === 'same-genre') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  }
  if (kind === 'tag-synergy') {
    return 'bg-cyber/15 text-cyber border-cyber/35';
  }
  return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
}
