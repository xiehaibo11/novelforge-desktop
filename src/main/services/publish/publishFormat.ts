export function sanitizeFileSlug(raw: string): string {
  const cleaned = raw
    .replace(/[\\/:*?"<>|《》\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return cleaned.length > 0 ? cleaned : 'chapter';
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function countNonWsChars(text: string): number {
  return text.replace(/\s+/g, '').length;
}

export function toIsoDateOrUndefined(raw?: string): string | undefined {
  if (!raw || raw.trim().length === 0) return undefined;
  const parsed = new Date(raw.trim());
  if (Number.isNaN(parsed.getTime())) {
    return undefined;
  }
  return parsed.toISOString();
}
