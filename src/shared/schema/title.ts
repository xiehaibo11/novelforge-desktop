// 选题查重与起名契约。
export type TitleCheckSourceId = 'fanqie' | 'zongheng' | 'baike' | 'web-index' | 'local';
export type TitleUniquenessStatus = 'unique' | 'similar' | 'duplicate' | 'offline-unchecked';

export interface TitleConflictMatch {
  readonly source: TitleCheckSourceId;
  readonly sourceLabel: string;
  readonly matchedTitle: string;
  readonly author?: string;
  readonly category?: string;
  readonly similarity: number;
  readonly matchType: 'exact' | 'similar';
}

export interface TitleSourceCheckDetail {
  readonly source: TitleCheckSourceId;
  readonly label: string;
  readonly ok: boolean;
  readonly hitCount: number;
  readonly error?: string;
}

export interface TitleUniquenessReport {
  readonly title: string;
  readonly normalizedTitle: string;
  readonly status: TitleUniquenessStatus;
  readonly maxSimilarity: number;
  readonly exactMatches: readonly TitleConflictMatch[];
  readonly similarMatches: readonly TitleConflictMatch[];
  readonly checkedSources: readonly TitleSourceCheckDetail[];
  readonly checkedAt: string;
  readonly summary: string;
}

export interface TitleIdea {
  id: string;
  title: string;
  angle: string;
  hookScore: number;
  reason: string;
  uniqueness?: TitleUniquenessReport;
}

export interface TitleReplaceRequest {
  readonly conflictTitle: string;
  readonly sourceIds?: readonly string[];
  readonly premise?: string;
  readonly styles?: readonly string[];
  readonly avoidTitles?: readonly string[];
  readonly blueprintId?: string;
  readonly titleIdeaId?: string;
}

export interface TitleReplaceResponse {
  readonly idea: TitleIdea;
  readonly report: TitleUniquenessReport;
}

export interface TitleGenerateRequest {
  premise: string;
  styles: string[];
  keywords: string[];
  count?: number;
  useLlm?: boolean;
}
