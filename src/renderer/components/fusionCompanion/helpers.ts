import type { FusionMatchKind } from '@shared/types';
import type { BadgeTone } from '../ui/Badge';

export type KindFilter = 'all' | FusionMatchKind;

/** 推荐类型标签用哪种颜色 */
export function getKindBadgeTone(kind: FusionMatchKind): BadgeTone {
  if (kind === 'same-genre') {
    return 'success';
  }
  if (kind === 'tag-synergy') {
    return 'cyber';
  }
  return 'warning';
}
