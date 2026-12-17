import type {
  PublishBundleExportRequest,
} from '../../../shared/types';
import { cleanChapterForPublish } from '../../../shared/textFormat';
import type { PublishContext } from './publishContext';
import { getPublishConfig } from './publishContext';
import { countNonWsChars } from './publishFormat';

export async function buildPublishBundle(
  ctx: PublishContext,
  req: PublishBundleExportRequest,
): Promise<{ defaultFileName: string; extension: 'txt' | 'json'; content: string; count: number }> {
  const [{ project, chapters }, config] = await Promise.all([
    ctx.storage.getActiveProjectAndChapters(),
    getPublishConfig(ctx),
  ]);
  const idSet = new Set(req.chapterIds ?? []);
  const selected =
    idSet.size > 0 ? chapters.filter((c) => idSet.has(c.id)) : chapters;
  const indent = req.indentParagraphs ?? config.indentParagraphs;
  const safeBookName = project.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '小说连载稿件';

  if (req.format === 'json') {
    const payload = {
      exportedAt: new Date().toISOString(),
      book: {
        title: project.title,
        subtitle: project.subtitle,
        premise: project.premise,
        styles: project.styles,
        targetPlatform: project.targetPlatform,
      },
      chapters: selected.map((ch) => {
        const clean = cleanChapterForPublish(ch.content, {
          autoCleanFormat: config.autoCleanFormat,
          indentParagraphs: indent,
        });
        return {
          chapterNo: ch.chapterNo,
          volumeName: ch.volumeName || '第一卷',
          title: ch.title,
          wordCount: countNonWsChars(clean),
          scheduledAt: ch.scheduledAt ?? null,
          publishStatus: ch.publishStatus ?? 'unpublished',
          authorNote: ch.authorNote?.trim() || config.defaultAuthorNote.trim(),
          content: clean,
        };
      }),
    };
    return {
      defaultFileName: `${safeBookName}-连载发布包.json`,
      extension: 'json',
      content: JSON.stringify(payload, null, 2),
      count: selected.length,
    };
  }

  const platformTag = req.format === 'qidian-txt' ? '起点标准版' : '番茄标准版';
  const blocks = selected.map((ch) => {
    const clean = cleanChapterForPublish(ch.content, {
      autoCleanFormat: config.autoCleanFormat,
      indentParagraphs: indent,
    });
    const heading = ch.title.startsWith('第') ? ch.title : `第${ch.chapterNo}章 ${ch.title}`;
    const note = ch.authorNote?.trim() || config.defaultAuthorNote.trim();
    const volumeBanner = ch.volumeName ? `【${ch.volumeName}】\n` : '';
    return [
      `${volumeBanner}${heading}`,
      '',
      clean || '（本章暂无正文）',
      ...(note && req.format === 'fanqie-txt' ? ['', `【作家的话】${note}`] : []),
    ].join('\n');
  });

  return {
    defaultFileName: `${safeBookName}-${platformTag}连载稿.txt`,
    extension: 'txt',
    content: `${blocks.join('\n\n\n')}\n`,
    count: selected.length,
  };
}
