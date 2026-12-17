// 发布中心契约：发布 API 配置、质量门禁与批量发布结果。
import type { PublishActionMode, PublishApiConnectorId } from './creator';
import type { ChapterItem } from './writer';

export interface PublishApiConfig {
  activeConnector: PublishApiConnectorId;
  webhookUrl: string;
  webhookAuthHeader: string;
  webhookToken: string;
  wpSiteUrl: string;
  wpUsername: string;
  wpAppPassword: string;
  wpCategoryId: string;
  githubOwner: string;
  githubRepo: string;
  githubBranch: string;
  githubDir: string;
  githubToken: string;
  defaultMode: PublishActionMode;
  minWordCountGate: number;
  maxAiScoreGate: number;
  autoCleanFormat: boolean;
  indentParagraphs: boolean;
  defaultAuthorNote: string;
}

export interface PublishChapterRequest {
  readonly chapterIds: readonly string[];
  readonly connector: PublishApiConnectorId;
  readonly mode: PublishActionMode;
  readonly scheduledAt?: string;
  readonly bypassQualityGate?: boolean;
}

export interface ChapterQualityGateResult {
  readonly chapterId: string;
  readonly chapterNo: number;
  readonly title: string;
  readonly wordCount: number;
  readonly aiScore: number;
  readonly passed: boolean;
  readonly issues: readonly string[];
}

export interface PublishChapterItemResult {
  readonly chapterId: string;
  readonly chapterNo: number;
  readonly title: string;
  readonly ok: boolean;
  readonly connector: PublishApiConnectorId;
  readonly mode: PublishActionMode;
  readonly remoteId?: string;
  readonly remoteUrl?: string;
  readonly message: string;
  readonly publishedAt: string;
}

export interface PublishBatchResponse {
  readonly total: number;
  readonly succeeded: number;
  readonly failed: number;
  readonly results: readonly PublishChapterItemResult[];
  readonly updatedChapters: readonly ChapterItem[];
}

export interface PublishBundleExportRequest {
  readonly format: 'fanqie-txt' | 'qidian-txt' | 'json';
  readonly chapterIds?: readonly string[];
  readonly indentParagraphs?: boolean;
}
