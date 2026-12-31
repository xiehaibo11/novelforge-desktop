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

const AI_NOTE_LINE = /^\s*(?:[（(].*[）)]|(?:注|备注|说明)[:：].*)\s*$/;
const AI_NOTE_WORDS = /字数|未核对|细纲|本幕|第[一二三四1-4]\s*幕/;

/** 去掉 AI 写给自己的备注：整段是括号或「注：」开头，说的又是字数、细纲、第几幕，不是小说内容 */
export function stripAiNotes(text: string): string {
  const lines = text.split('\n');
  const kept = lines.filter((line) => !(AI_NOTE_LINE.test(line) && AI_NOTE_WORDS.test(line)));
  return kept.length === lines.length ? text : kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * 统一的正文发布前清洗规则（主进程 API 发布与渲染层官站复制共用同一套实现）。
 */
export function cleanChapterForPublish(
  rawContent: string,
  options: CleanPublishTextOptions = {},
): string {
  const normalized = stripAiNotes(rawContent.replace(/\r\n/g, '\n')).trim();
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
