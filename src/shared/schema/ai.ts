// 去 AI 味契约：检测报告、改写选项与结果。
import type { ChapterItem } from './writer';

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
  intensity: DeAiIntensity;
  preserveDialogue: boolean;
  styleTags: string[];
  writerSkillIds?: string[];
  genreProfile?: DeAiGenreProfile;
  customCliches?: string[];
  /** 全书反复出现的说法，改写时一并换掉 */
  overusedPhrases?: string[];
  /** 顺带改错字病句，并对照番茄作家课堂润色；发布中心的一键精修用 */
  proofread?: boolean;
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
  wordCountDeltaPct: number;
  /** 改好的段数 */
  changedCount: number;
  /** 点了名但改完没变好、留了原文的段数 */
  keptCount: number;
  diff: DeAiDiffLine[];
}

/** 一键精修一章的结果；chapter 是已经存好的那一章 */
export interface ChapterPolishResult {
  chapter: ChapterItem;
  beforeScore: number;
  afterScore: number;
  changedCount: number;
  keptCount: number;
  /** 和前文对不上、已经改正的地方 */
  factFixes: string[];
  /** 核对前文没查成（超时、额度用完等） */
  factCheckFailed: boolean;
}
