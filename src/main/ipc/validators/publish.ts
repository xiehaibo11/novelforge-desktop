// IPC 入参校验：发布 API 配置、发布章节与打包导出。

import type { PublishApiConfig, PublishBundleExportRequest, PublishChapterRequest } from '../../../shared/types';
import { MAX_PUBLISH_BATCH } from '../../../shared/defaults/publish';
import { PUBLISH_CONNECTORS, PUBLISH_MODES } from '../allowlists';
import { isFiniteNumber, isOneOf, isRecord, isStringArray } from '../guards';

export { MAX_PUBLISH_BATCH };

export function parsePublishApiConfig(raw: unknown): PublishApiConfig | null {
  if (!isRecord(raw)) return null;
  if (
    !isOneOf(raw.activeConnector, PUBLISH_CONNECTORS) ||
    typeof raw.webhookUrl !== 'string' ||
    typeof raw.webhookAuthHeader !== 'string' ||
    typeof raw.webhookToken !== 'string' ||
    typeof raw.wpSiteUrl !== 'string' ||
    typeof raw.wpUsername !== 'string' ||
    typeof raw.wpAppPassword !== 'string' ||
    typeof raw.wpCategoryId !== 'string' ||
    typeof raw.githubOwner !== 'string' ||
    typeof raw.githubRepo !== 'string' ||
    typeof raw.githubBranch !== 'string' ||
    typeof raw.githubDir !== 'string' ||
    typeof raw.githubToken !== 'string' ||
    !isOneOf(raw.defaultMode, PUBLISH_MODES) ||
    !isFiniteNumber(raw.minWordCountGate) ||
    !isFiniteNumber(raw.maxAiScoreGate) ||
    typeof raw.autoCleanFormat !== 'boolean' ||
    typeof raw.indentParagraphs !== 'boolean' ||
    typeof raw.defaultAuthorNote !== 'string'
  ) {
    return null;
  }
  return {
    activeConnector: raw.activeConnector,
    webhookUrl: raw.webhookUrl.trim(),
    webhookAuthHeader: raw.webhookAuthHeader.trim() || 'Authorization',
    webhookToken: raw.webhookToken.trim(),
    wpSiteUrl: raw.wpSiteUrl.trim(),
    wpUsername: raw.wpUsername.trim(),
    wpAppPassword: raw.wpAppPassword.trim(),
    wpCategoryId: raw.wpCategoryId.trim(),
    githubOwner: raw.githubOwner.trim(),
    githubRepo: raw.githubRepo.trim(),
    githubBranch: raw.githubBranch.trim() || 'main',
    githubDir: raw.githubDir.trim(),
    githubToken: raw.githubToken.trim(),
    defaultMode: raw.defaultMode,
    minWordCountGate: Math.min(10000, Math.max(0, Math.floor(raw.minWordCountGate))),
    maxAiScoreGate: Math.min(100, Math.max(10, Math.floor(raw.maxAiScoreGate))),
    autoCleanFormat: raw.autoCleanFormat,
    indentParagraphs: raw.indentParagraphs,
    defaultAuthorNote: raw.defaultAuthorNote,
  };
}

export function parsePublishChapterRequest(raw: unknown): PublishChapterRequest | null {
  if (!isRecord(raw)) return null;
  if (
    !isStringArray(raw.chapterIds) ||
    !isOneOf(raw.connector, PUBLISH_CONNECTORS) ||
    !isOneOf(raw.mode, PUBLISH_MODES)
  ) {
    return null;
  }
  const chapterIds = Array.from(new Set(raw.chapterIds.map((id) => id.trim()).filter(Boolean)));
  if (chapterIds.length === 0 || chapterIds.length > MAX_PUBLISH_BATCH) {
    return null;
  }
  if (raw.scheduledAt !== undefined && typeof raw.scheduledAt !== 'string') return null;
  if (raw.bypassQualityGate !== undefined && typeof raw.bypassQualityGate !== 'boolean') return null;
  if (raw.usedAi !== undefined && typeof raw.usedAi !== 'boolean') return null;
  return {
    chapterIds,
    connector: raw.connector,
    mode: raw.mode,
    ...(raw.scheduledAt ? { scheduledAt: raw.scheduledAt.trim() } : {}),
    ...(raw.bypassQualityGate !== undefined ? { bypassQualityGate: raw.bypassQualityGate } : {}),
    ...(raw.usedAi !== undefined ? { usedAi: raw.usedAi } : {}),
  };
}

export function parsePublishBundleExportRequest(raw: unknown): PublishBundleExportRequest | null {
  if (!isRecord(raw)) return null;
  if (raw.format !== 'fanqie-txt' && raw.format !== 'qidian-txt' && raw.format !== 'json') {
    return null;
  }
  if (raw.chapterIds !== undefined && !isStringArray(raw.chapterIds)) return null;
  if (raw.indentParagraphs !== undefined && typeof raw.indentParagraphs !== 'boolean') return null;
  return {
    format: raw.format,
    ...(raw.chapterIds ? { chapterIds: raw.chapterIds } : {}),
    ...(raw.indentParagraphs !== undefined ? { indentParagraphs: raw.indentParagraphs } : {}),
  };
}
