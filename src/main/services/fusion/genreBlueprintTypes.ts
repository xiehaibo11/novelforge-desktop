import type { ChapterBeat } from '../../../shared/types';

export interface GenreBlueprintPack {
  readonly genreLabel: string;
  readonly worldRule: string;
  readonly goldenFinger: string;
  readonly protagonistCard: string;
  readonly dialogueLead: string;
  readonly baseChapters: ChapterBeat[];
  readonly openingSample: string;
}
