import type {
  ChapterItem,
  NovelProject,
  PublishActionMode,
  PublishApiConfig,
} from '../../../shared/types';
import { isRecord, isValidHttpUrl, buildWebhookHeaders, fetchJsonWithTimeout, extractApiErrorDetail } from './publishHttp';
import { chapterTextToHtml } from '../../../shared/textFormat';
import { countNonWsChars } from './publishFormat';

export async function publishSingleChapterViaWebhook(
  config: PublishApiConfig,
  project: NovelProject,
  chapter: ChapterItem,
  cleanContent: string,
  mode: PublishActionMode,
  scheduledAt?: string,
): Promise<{ remoteId?: string; remoteUrl?: string; message: string }> {
  const endpoint = config.webhookUrl.trim();
  if (!isValidHttpUrl(endpoint)) {
    throw new Error('Webhook 发布接口地址无效：远程地址必须使用 https://（仅 localhost 可用 http://），请在「发布接口配置」中修正并保存');
  }
  const authorNote = chapter.authorNote?.trim() || config.defaultAuthorNote.trim();
  const payload = {
    event: 'chapter.publish',
    source: 'NovelForge Desktop',
    book: {
      id: project.id,
      title: project.title,
      subtitle: project.subtitle,
      styles: project.styles,
      targetPlatform: project.targetPlatform,
    },
    chapter: {
      id: chapter.id,
      chapterNo: chapter.chapterNo,
      volumeName: chapter.volumeName || '正文卷',
      title: chapter.title,
      content: cleanContent,
      contentHtml: chapterTextToHtml(cleanContent),
      wordCount: countNonWsChars(cleanContent),
      authorNote,
      publishMode: mode,
      ...(scheduledAt ? { scheduledAt } : {}),
    },
    publishedAt: new Date().toISOString(),
  };

  const res = await fetchJsonWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: buildWebhookHeaders(config),
      body: JSON.stringify(payload),
    },
    [config.webhookToken],
  );
  if (!res.ok) {
    throw new Error(extractApiErrorDetail(res.parsed, res.status, res.rawText));
  }

  const parsed = isRecord(res.parsed) ? res.parsed : {};
  const remoteId =
    typeof parsed.id === 'string' || typeof parsed.id === 'number'
      ? String(parsed.id)
      : typeof parsed.chapterId === 'string'
        ? parsed.chapterId
        : undefined;
  const remoteUrl =
    typeof parsed.url === 'string'
      ? parsed.url
      : typeof parsed.link === 'string'
        ? parsed.link
        : undefined;
  const serverMsg =
    typeof parsed.message === 'string' && parsed.message.trim().length > 0
      ? parsed.message.trim()
      : `Webhook 返回 HTTP ${res.status}，章节推送成功`;
  return {
    ...(remoteId ? { remoteId } : {}),
    ...(remoteUrl ? { remoteUrl } : {}),
    message: serverMsg,
  };
}
