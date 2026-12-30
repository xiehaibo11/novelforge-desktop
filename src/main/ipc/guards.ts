// IPC 参数类型守卫。

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isOneOf<T extends string>(value: unknown, allowed: ReadonlySet<T>): value is T {
  return typeof value === 'string' && allowed.has(value as T);
}

/** 写作技能 ID：格式不对就忽略，技能只是增强项，不因此拒绝整个写作请求 */
export function pickWriterSkillIds(project: Record<string, unknown>): { writerSkillIds?: string[] } {
  const ids = project.writerSkillIds;
  return isStringArray(ids) ? { writerSkillIds: ids.filter((id) => id.length <= 80).slice(0, 200) } : {};
}

/** AI 为本章挑的技能 ID，格式不对同样忽略 */
export function pickChapterSkillIds(chapter: Record<string, unknown>): { skillIds?: string[] } {
  const ids = chapter.skillIds;
  return isStringArray(ids) && ids.length > 0 ? { skillIds: ids.filter((id) => id.length <= 80).slice(0, 20) } : {};
}
