// 去 AI 味契约：检测报告、改写选项与结果。
export type RiskLevel = 'low' | 'medium' | 'high';

export interface AiSentenceIssue {
  index: number;
  text: string;
  riskScore: number;
  level: RiskLevel;
  reasons: string[];
  matchedCliches: string[];
  suggestion: string;
}

export interface AiMetricsBreakdown {
  burstinessScore: number;
  clicheDensity: number;
  preachyScore: number;
  dialogueRatio: number;
  actionWeaveScore: number;
  colloquialScore: number;
}

export interface AiDetectionReport {
  overallScore: number;
  riskLevel: RiskLevel;
  charCount: number;
  sentenceCount: number;
  metrics: AiMetricsBreakdown;
  topFlags: string[];
  sentences: AiSentenceIssue[];
  repetitionScore?: number;
  customClicheHits?: string[];
  analyzedAt: string;
}

export type DeAiIntensity = 'light' | 'medium' | 'hardcore';
export type DeAiGenreProfile =
  | 'general'
  | 'comedy'
  | 'xuanhuan'
  | 'urban'
  | 'suspense'
  | 'romance';

export interface DeAiOptions {
  mode: 'local' | 'llm';
  intensity: DeAiIntensity;
  preserveDialogue: boolean;
  styleTags: string[];
  writerSkillIds?: string[];
  genreProfile?: DeAiGenreProfile;
  customCliches?: string[];
  chunkLongText?: boolean;
}

export interface DeAiDiffLine {
  type: 'same' | 'removed' | 'added';
  text: string;
}

export interface DeAiResult {
  originalText: string;
  rewrittenText: string;
  beforeReport: AiDetectionReport;
  afterReport: AiDetectionReport;
  scoreDelta: number;
  wordCountDeltaPct?: number;
  chunksProcessed?: number;
  appliedRules: string[];
  diff: DeAiDiffLine[];
  modeUsed: 'local' | 'llm';
  warning?: string;
}
