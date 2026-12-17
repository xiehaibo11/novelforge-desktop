export type BeatArchetype =
  | 'trial'
  | 'dungeon'
  | 'auction'
  | 'ambush'
  | 'counter'
  | 'upgrade'
  | 'mystery'
  | 'ally'
  | 'politics'
  | 'newmap'
  | 'climax'
  | 'general';

export interface BeatBlueprintTemplate {
  readonly label: string;
  readonly titles: readonly string[];
  readonly hooks: readonly string[];
  readonly conflicts: readonly string[];
  readonly payoffs: readonly string[];
  readonly memeLines: readonly string[];
}
