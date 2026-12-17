import type {
  ChapterItem,
  PublishBatchResponse,
  PublishChapterRequest,
  PublishChapterItemResult,
  PublishApiConnectorId,
} from '../../../shared/types';
import { cleanChapterForPublish } from '../../../shared/textFormat';
import { countNonWsChars } from './publishFormat';
import type { PublishContext } from './publishContext';
import { getPublishConfig } from './publishContext';
import { evaluateChapterQuality } from './qualityGate';
import { redactSecrets } from './publishHttp';
import { publishSingleChapterViaWebhook } from './webhookConnector';
import { publishSingleChapterViaWordPress } from './wordpressConnector';
import { publishSingleChapterViaGitHub } from './githubConnector';

const CONNECTOR_LABELS: Readonly<Record<PublishApiConnectorId, string>> = {
  webhook: '开放 Webhook / REST API',
  wordpress: 'WordPress 开源书站 API',
  github: 'GitHub 开源连载仓库 API',
};

/** 单章发布结果，发布结束后据此在最新章节列表上合并。 */
interface PublishOutcome {
  readonly ok: boolean;
  readonly publishStatus: 'published' | 'scheduled' | 'failed';
  readonly platformTag: string;
  readonly scheduledAt?: string;
  readonly at: string;
}

function applyPublishOutcome(chapter: ChapterItem, outcome: PublishOutcome): ChapterItem {
  if (!outcome.ok) {
    return { ...chapter, publishStatus: 'failed', updatedAt: outcome.at };
  }
  return {
    ...chapter,
    publishStatus: outcome.publishStatus,
    ...(outcome.scheduledAt ? { scheduledAt: outcome.scheduledAt } : {}),
    publishedAt: outcome.at,
    publishedPlatforms: Array.from(
      new Set([...(chapter.publishedPlatforms ?? []), outcome.platformTag]),
    ),
    updatedAt: outcome.at,
  };
}

function skipResult(
  chapter: ChapterItem,
  req: PublishChapterRequest,
  message: string,
  nowIso: string,
): PublishChapterItemResult {
  return {
    chapterId: chapter.id,
    chapterNo: chapter.chapterNo,
    title: chapter.title,
    ok: false,
    connector: req.connector,
    mode: req.mode,
    message,
    publishedAt: nowIso,
  };
}

export async function publishChapters(
  ctx: PublishContext,
  req: PublishChapterRequest,
): Promise<PublishBatchResponse> {
  const [{ project, chapters }, config] = await Promise.all([
    ctx.storage.getActiveProjectAndChapters(),
    getPublishConfig(ctx),
  ]);

  const idSet = new Set(req.chapterIds);
  const selected = chapters.filter((c) => idSet.has(c.id));
  if (selected.length === 0) {
    throw new Error('请至少勾选 1 个待发布章节');
  }

  const results: PublishChapterItemResult[] = [];
  const outcomes = new Map<string, PublishOutcome>();
  const secrets = [config.webhookToken, config.wpAppPassword, config.githubToken];

  for (let i = 0; i < selected.length; i += 1) {
    const chapter = selected[i];
    const nowIso = new Date().toISOString();
    const cleaned = cleanChapterForPublish(chapter.content, {
      autoCleanFormat: config.autoCleanFormat,
      indentParagraphs: config.indentParagraphs,
    });

    // 发布前质检拦截：与 checkChaptersQuality 共用规则；跳过质检时只拦截空正文
    if (!req.bypassQualityGate) {
      const quality = evaluateChapterQuality(chapter, config, ctx.deAi);
      if (!quality.passed) {
        results.push(skipResult(chapter, req, `质检未通过：${quality.issues.join('；')}`, nowIso));
        continue;
      }
    } else if (countNonWsChars(cleaned) === 0) {
      results.push(skipResult(chapter, req, '本章正文为空，跳过发布', nowIso));
      continue;
    }

    const effectiveSchedule = req.scheduledAt?.trim() || chapter.scheduledAt;
    const platformTag = CONNECTOR_LABELS[req.connector];

    try {
      let out: { remoteId?: string; remoteUrl?: string; message: string };
      if (req.connector === 'wordpress') {
        out = await publishSingleChapterViaWordPress(
          config,
          project,
          chapter,
          cleaned,
          req.mode,
          effectiveSchedule,
        );
      } else if (req.connector === 'github') {
        out = await publishSingleChapterViaGitHub(
          config,
          project,
          chapter,
          cleaned,
          req.mode,
          effectiveSchedule,
        );
      } else {
        out = await publishSingleChapterViaWebhook(
          config,
          project,
          chapter,
          cleaned,
          req.mode,
          effectiveSchedule,
        );
      }

      const scheduled = req.mode === 'schedule';
      outcomes.set(chapter.id, {
        ok: true,
        publishStatus: scheduled ? 'scheduled' : 'published',
        platformTag,
        ...(scheduled && effectiveSchedule ? { scheduledAt: effectiveSchedule } : {}),
        at: nowIso,
      });

      results.push({
        chapterId: chapter.id,
        chapterNo: chapter.chapterNo,
        title: chapter.title,
        ok: true,
        connector: req.connector,
        mode: req.mode,
        ...(out.remoteId ? { remoteId: out.remoteId } : {}),
        ...(out.remoteUrl ? { remoteUrl: out.remoteUrl } : {}),
        message: out.message,
        publishedAt: nowIso,
      });
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : '发布失败';
      const message = redactSecrets(raw, secrets);
      outcomes.set(chapter.id, { ok: false, publishStatus: 'failed', platformTag, at: nowIso });
      results.push({
        chapterId: chapter.id,
        chapterNo: chapter.chapterNo,
        title: chapter.title,
        ok: false,
        connector: req.connector,
        mode: req.mode,
        message,
        publishedAt: nowIso,
      });
    }
  }

  // 发布期间用户可能编辑了章节：重新读取该书最新列表，只合并发布结果字段
  const latest = await ctx.storage.getActiveProjectAndChapters(project.id);
  const finalChapters =
    outcomes.size > 0
      ? await ctx.storage.saveChapters(
          latest.chapters.map((ch) => {
            const outcome = outcomes.get(ch.id);
            return outcome ? applyPublishOutcome(ch, outcome) : ch;
          }),
          project.id,
        )
      : latest.chapters;

  const succeeded = results.filter((r) => r.ok).length;
  return {
    total: results.length,
    succeeded,
    failed: results.length - succeeded,
    results,
    updatedChapters: finalChapters,
  };
}
