import type {
  ChapterItem,
  PublishBatchResponse,
  PublishChapterRequest,
  PublishChapterItemResult,
  PublishApiConnectorId,
} from '../../../shared/types';
import { chapterHold } from '../../../shared/chapterIntegrity';
import { CREATOR_PLATFORMS } from '../../../shared/constants';
import { cleanChapterForPublish } from '../../../shared/textFormat';
import { countNonWsChars } from './publishFormat';
import type { PublishContext } from './publishContext';
import { getPublishConfig } from './publishContext';
import { evaluateChapterQuality } from './qualityGate';
import { redactSecrets } from './publishHttp';
import { publishSingleChapterViaWebhook } from './webhookConnector';
import { publishSingleChapterViaWordPress } from './wordpressConnector';
import { publishSingleChapterViaGitHub } from './githubConnector';
import type { FanqiePage, FanqieSession } from './fanqieSession';
import { openFanqieSession } from './fanqieSession';
import { chapterBusyWith, withChapterLock } from '../writer/chapterLock';

const CONNECTOR_LABELS: Readonly<Record<PublishApiConnectorId, string>> = {
  fanqie: CREATOR_PLATFORMS.fanqie.label,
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
  readonly error?: string;
  readonly at: string;
}

function applyPublishOutcome(chapter: ChapterItem, outcome: PublishOutcome): ChapterItem {
  if (!outcome.ok) {
    return { ...chapter, publishStatus: 'failed', publishError: outcome.error, updatedAt: outcome.at };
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

  const toFanqie = req.connector === 'fanqie';
  if (toFanqie && req.mode === 'schedule') {
    throw new Error('番茄暂时不能从软件里定时发，请改成「立即发布」');
  }
  // 番茄必须按章号一章接一章发，中间断了后面的就不能再发
  const queue = toFanqie ? [...selected].sort((a, b) => a.chapterNo - b.chapterNo) : selected;
  let fanqie = null as FanqieSession | null;
  let page = null as FanqiePage | null;
  let stopped = false;
  let stopReason = '';

  const results: PublishChapterItemResult[] = [];
  const outcomes = new Map<string, PublishOutcome>();
  const secrets = [config.webhookToken, config.wpAppPassword, config.githubToken];

  /** 发完一章马上记，中途退出也不会漏；返回发布期间作者有没有改过正文 */
  const record = async (chapter: ChapterItem, outcome: PublishOutcome): Promise<boolean> => {
    outcomes.set(chapter.id, outcome);
    let edited = false;
    await ctx.storage.updateChapter(project.id, chapter.id, (prev) => {
      edited = prev.content !== chapter.content;
      return applyPublishOutcome(prev, outcome);
    });
    return edited;
  };

  const publishOne = async (picked: ChapterItem): Promise<PublishChapterItemResult> => {
    const nowIso = new Date().toISOString();
    // 一批要发好几分钟，期间这章可能改过或精修过，轮到它时再读一次
    const { chapters: stored } = await ctx.storage.getActiveProjectAndChapters(project.id);
    const chapter = stored.find((c) => c.id === picked.id);
    if (!chapter) {
      stopped = toFanqie;
      return skipResult(picked, req, '这一章已经删掉了', nowIso);
    }
    const cleaned = cleanChapterForPublish(chapter.content, {
      autoCleanFormat: config.autoCleanFormat,
      indentParagraphs: config.indentParagraphs,
    });

    // 跳过常规质检不能将中断稿或待核稿投递到外部。
    const hold = chapterHold(chapter);
    if (hold) {
      stopped = toFanqie;
      return skipResult(chapter, req, `请先在写作页核对本章：${hold}`, nowIso);
    }
    if (!req.bypassQualityGate) {
      const quality = evaluateChapterQuality(chapter, config);
      if (!quality.passed) {
        stopped = toFanqie;
        return skipResult(chapter, req, `质检未通过：${quality.issues.join('；')}`, nowIso);
      }
    } else if (countNonWsChars(cleaned) === 0) {
      stopped = toFanqie;
      return skipResult(chapter, req, '本章正文为空，跳过发布', nowIso);
    }

    const effectiveSchedule = req.scheduledAt?.trim() || chapter.scheduledAt;
    const platformTag = CONNECTOR_LABELS[req.connector];

    if (toFanqie) {
      // 没登录或找不到同名的书时整批报错，不把章节记成发布失败
      if (!fanqie) {
        const opened = ctx.openFanqiePage();
        page = opened;
        fanqie = await openFanqieSession(opened, project.title).catch((err: unknown) => {
          opened.stopped(err instanceof Error ? err.message : '番茄后台没有打开');
          throw err;
        });
      }
      if (chapter.chapterNo <= fanqie.latestNo()) {
        if (chapter.publishStatus === 'published') return skipResult(chapter, req, '番茄上已经有这一章，没有重复发', nowIso);
        // 上次提交成功但没等到回应，或发到一半退出了软件：补记上，免得精修再去改它
        await record(chapter, { ok: true, publishStatus: 'published', platformTag, at: nowIso });
        return skipResult(chapter, req, '番茄上已经有这一章，没有重复发，已补记成「已发布」', nowIso);
      }
    }

    let out: { remoteId?: string; remoteUrl?: string; message: string };
    try {
      if (fanqie) {
        out = await fanqie.publish({
          chapterNo: chapter.chapterNo,
          title: chapter.title,
          text: cleaned,
          mode: req.mode,
          usedAi: req.usedAi ?? true,
        });
      } else if (req.connector === 'wordpress') {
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

    } catch (err: unknown) {
      stopped = toFanqie;
      const error = redactSecrets(err instanceof Error ? err.message : '发布失败', secrets);
      await record(chapter, { ok: false, publishStatus: 'failed', platformTag, error, at: nowIso });
      return skipResult(chapter, req, error, nowIso);
    }

    const scheduled = req.mode === 'schedule';
    // 存进番茄草稿箱还不算发布
    const edited =
      (!toFanqie || req.mode !== 'draft') &&
      (await record(chapter, {
        ok: true,
        publishStatus: scheduled ? 'scheduled' : 'published',
        platformTag,
        ...(scheduled && effectiveSchedule ? { scheduledAt: effectiveSchedule } : {}),
        at: nowIso,
      }));
    return {
      chapterId: chapter.id,
      chapterNo: chapter.chapterNo,
      title: chapter.title,
      ok: true,
      connector: req.connector,
      mode: req.mode,
      ...(out.remoteId ? { remoteId: out.remoteId } : {}),
      ...(out.remoteUrl ? { remoteUrl: out.remoteUrl } : {}),
      message: `${out.message}${edited ? '（发布期间你改过正文，平台上是改之前的版本）' : ''}`,
      publishedAt: nowIso,
    };
  };

  for (const picked of queue) {
    const doing = chapterBusyWith(picked.id);
    if (stopped || doing) {
      const reason = stopped ? '前面有章节没发成功，这章先没发' : `这一章正在${doing}，等它做完再发`;
      stopped = toFanqie;
      stopReason ||= reason;
      results.push(skipResult(picked, req, reason, new Date().toISOString()));
      continue;
    }
    const result = await withChapterLock(picked.id, '发布', () => publishOne(picked));
    if (stopped) stopReason = result.message;
    results.push(result);
  }

  // 没发成功时窗口留着，让作者看到番茄停在哪一步
  if (stopped) page?.stopped(stopReason);
  else fanqie?.close();

  // 发布期间写作页可能整表存过，那份列表里没有刚记的状态：重新读取该书最新列表，再合并一次发布结果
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
