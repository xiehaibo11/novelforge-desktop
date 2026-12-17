import type {
  ChapterItem,
  NovelProject,
  PublishActionMode,
  PublishApiConfig,
} from '../../../shared/types';
import { buildWpHeaders, fetchJsonWithTimeout, extractApiErrorDetail, isRecord, isValidHttpUrl } from './publishHttp';
import { chapterTextToHtml } from '../../../shared/textFormat';
import { escapeHtml, toIsoDateOrUndefined } from './publishFormat';

export async function publishSingleChapterViaWordPress(
  config: PublishApiConfig,
  project: NovelProject,
  chapter: ChapterItem,
  cleanContent: string,
  mode: PublishActionMode,
  scheduledAt?: string,
): Promise<{ remoteId?: string; remoteUrl?: string; message: string }> {
  const siteUrl = config.wpSiteUrl.trim().replace(/\/+$/, '');
  if (!isValidHttpUrl(siteUrl) || !config.wpUsername.trim() || !config.wpAppPassword.trim()) {
    throw new Error('WordPress 站点地址、用户名或应用密码未配置完整（远程站点必须使用 https://）');
  }
  const authorNote = chapter.authorNote?.trim() || config.defaultAuthorNote.trim();
  const fullHtml = [
    chapterTextToHtml(cleanContent),
    authorNote ? `<hr /><p><em>作家的话：${escapeHtml(authorNote)}</em></p>` : '',
  ]
    .filter((s) => s.length > 0)
    .join('\n');

  const wpStatus =
    mode === 'draft' ? 'draft' : mode === 'schedule' && scheduledAt ? 'future' : 'publish';
  const isoSchedule = wpStatus === 'future' ? toIsoDateOrUndefined(scheduledAt) : undefined;
  const categoryNum = Number.parseInt(config.wpCategoryId.trim(), 10);

  const body: Record<string, unknown> = {
    title: `${project.title.replace(/^《|》$/g, '')} · ${chapter.title}`,
    content: fullHtml,
    status: wpStatus,
    ...(isoSchedule ? { date: isoSchedule } : {}),
    ...(Number.isFinite(categoryNum) && categoryNum > 0 ? { categories: [categoryNum] } : {}),
  };

  const res = await fetchJsonWithTimeout(
    `${siteUrl}/wp-json/wp/v2/posts`,
    {
      method: 'POST',
      headers: buildWpHeaders(config),
      body: JSON.stringify(body),
    },
    [config.wpAppPassword],
  );
  if (!res.ok) {
    throw new Error(extractApiErrorDetail(res.parsed, res.status, res.rawText));
  }
  const parsed = isRecord(res.parsed) ? res.parsed : {};
  const remoteId =
    typeof parsed.id === 'number' || typeof parsed.id === 'string' ? String(parsed.id) : undefined;
  const remoteUrl = typeof parsed.link === 'string' ? parsed.link : undefined;
  return {
    ...(remoteId ? { remoteId } : {}),
    ...(remoteUrl ? { remoteUrl } : {}),
    message:
      wpStatus === 'future'
        ? `已在 WordPress 创建定时发布文章（ID ${remoteId ?? '-'}）`
        : wpStatus === 'draft'
          ? `已保存为 WordPress 草稿（ID ${remoteId ?? '-'}）`
          : `已直接发布到 WordPress 开源书站（ID ${remoteId ?? '-'}）`,
  };
}
