// 融书契约：推荐、融合请求与蓝图。
import type { FanqieBook, FanqieChannel } from './fanqie';
import type { TitleIdea } from './title';

export type FusionMatchKind = 'same-genre' | 'tag-synergy' | 'cross-genre';

export interface FusionRecommendationItem {
  readonly book: FanqieBook;
  readonly matchScore: number;
  readonly matchKind: FusionMatchKind;
  readonly matchLabel: string;
  readonly reason: string;
  readonly sharedTraits: readonly string[];
  readonly alreadyDeconstructed: boolean;
}

export interface FusionRecommendRequest {
  readonly seedBook: Pick<
    FanqieBook,
    'bookId' | 'title' | 'author' | 'category' | 'tags' | 'abstract'
  > & { readonly channel?: FanqieChannel };
  readonly candidatePool?: readonly FanqieBook[];
  readonly limit?: number;
}

export interface FusionRecommendResponse {
  readonly seedTitle: string;
  readonly extractedKeywords: readonly string[];
  readonly matchedCategoryNames: readonly string[];
  readonly recommendations: readonly FusionRecommendationItem[];
  readonly source: 'live-api' | 'cached' | 'offline-snapshot';
  readonly fetchedAt: string;
  readonly warning?: string;
}

export interface FusionWeights {
  worldBuilding: number;
  goldenFinger: number;
  pacingAndCoolPoints: number;
  comedyAndMemes: number;
}

export type FusionGenreFocus =
  | 'auto'
  | 'free-mix'
  | 'urban'
  | 'xuanhuan'
  | 'suspense'
  | 'scifi'
  | 'history'
  | 'romance'
  | 'coder-isekai';

export interface FusionElementMapping {
  worldSourceId?: string;
  goldenFingerSourceId?: string;
  pacingSourceId?: string;
  comedySourceId?: string;
}

export interface FusionMatrixRow {
  dimension: string;
  sourceTitle: string;
  extractedTrait: string;
  weight: number;
}

export interface FusionRequest {
  sourceIds: string[];
  projectTitle: string;
  premise: string;
  styles: string[];
  weights: FusionWeights;
  genreFocus?: FusionGenreFocus;
  chapterCount?: number;
  /** true 时直接以主参考书的全部章节数与分卷结构生成整书原创细纲 */
  fullBookReference?: boolean;
  /** 指定哪本已选拆书作为整书章节结构的主参考书 */
  referenceBookId?: string;
  elementMapping?: FusionElementMapping;
  /** true 时完全依据已勾选拆书内容与自由风格生成，不带入旧项目默认设定 */
  sourceDrivenOnly?: boolean;
}

export interface ChapterBeat {
  chapterNo: number;
  title: string;
  volumeName?: string;
  /** 可选：对标参考书对应章节的结构节拍提示（仅作节奏参考，内容原创） */
  referenceHint?: string;
  hook: string;
  conflict: string;
  payoff: string;
  memeLine: string;
}

export interface FusionBlueprint {
  id: string;
  createdAt: string;
  mode: 'local' | 'llm';
  genreApplied?: FusionGenreFocus;
  /** 本次融书实际勾选的拆书源 ID（按用户勾选顺序） */
  sourceBookIds?: string[];
  /** 本次融书使用的自定义风格标签 */
  stylesApplied?: string[];
  /** 本次融书使用的开篇四维权重（立项开书时继承为前 15 章基调，16 章起默认自动演进） */
  weightsApplied?: FusionWeights;
  /** 本次融书是否严格仅由所选拆书驱动 */
  sourceDrivenOnly?: boolean;
  /** 是否以单本/主参考书整书全部章节作为结构基准 */
  fullBookReference?: boolean;
  /** 整书参考的主参考书书名 */
  referenceBookTitle?: string;
  /** 蓝图规划的总章节数 */
  totalPlannedChapters?: number;
  sourceBookTitles: string[];
  fusionMatrix?: FusionMatrixRow[];
  recommendedTitles: TitleIdea[];
  /** 模型只交付部分设定时，记录可用于重拟书名的原始剧情，隔离后补的本地模板。 */
  titleBasis?: {
    logline: string;
    worldRule: string;
    goldenFinger: string;
    goldenThreeChapters: ChapterBeat[];
  };
  logline: string;
  worldRule: string;
  goldenFinger: string;
  protagonistCard: string;
  dialogueStyleGuide: string[];
  goldenThreeChapters: ChapterBeat[];
  openingSample: string;
  warning?: string;
}
