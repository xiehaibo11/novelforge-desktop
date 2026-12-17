export interface CleanPublishTextOptions {
  readonly autoCleanFormat?: boolean;
  readonly indentParagraphs?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 统一的正文发布前清洗规则（主进程 API 发布与渲染层官站复制共用同一套实现）。
 */
export function cleanChapterForPublish(
  rawContent: string,
  options: CleanPublishTextOptions = {},
): string {
  const normalized = rawContent.replace(/\r\n/g, '\n').trim();
  if (normalized.length === 0) {
    return '';
  }

  let lines = normalized.split('\n').map((line) => line.trim());
  if (options.autoCleanFormat !== false) {
    lines = lines
      .map((line) =>
        line
          .replace(/^```(?:\w+)?$/g, '')
          .replace(/^#{1,6}\s+/, '')
          .replace(/\*\*([^*]+)\*\*/g, '$1')
          .replace(/__([^_]+)__/g, '$1')
          .replace(/^[　\s]+/, '')
          .trim(),
      )
      .filter((line) => line.length > 0);
  } else {
    lines = lines.filter((line) => line.length > 0);
  }

  if (options.indentParagraphs) {
    return lines.map((line) => `　　${line}`).join('\n\n');
  }
  return lines.join('\n\n');
}

export function chapterTextToHtml(cleanText: string): string {
  const paragraphs = cleanText
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  return paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
}
