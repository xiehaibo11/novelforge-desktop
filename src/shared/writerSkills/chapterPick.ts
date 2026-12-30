// 「AI 自动选择」：作者没手动选过技能时，由大模型按每一章要写的内容挑技能（纯函数，供主进程与渲染层共用）。
import type { SkillSettingsConfig, WriterSkillModule } from '../schema/writerSkill';
import { getAllSkillModules, resolveWriterSkills, type WriterSkillContext } from './resolve';

/** 一章最多挑几个：再多就会被压成一句话，等于没挑 */
const MAX_CHAPTER_SKILLS = 8;
/** 少于这个数多半是模型没认真填，退回按题材匹配 */
const MIN_CHAPTER_SKILLS = 3;

/** 给 AI 挑的候选：正文用得上的全部技能，不限本书题材；作者手动选过时为空，完全听作者的 */
export function chapterSkillCandidates(
  project: WriterSkillContext,
  chapterNo: number,
  skillSettings?: SkillSettingsConfig,
): WriterSkillModule[] {
  if (project.writerSkillIds !== undefined) return [];
  const disabled = new Set(skillSettings?.disabledBuiltinIds ?? []);
  const matched = new Set(resolveWriterSkills(project, skillSettings).map((m) => m.id));
  return getAllSkillModules(skillSettings).filter(
    (m) =>
      m.stages.includes('chapter') &&
      // 必选和作者自己写的技能一直带着，不用挑
      !m.mandatory &&
      !m.isCustom &&
      !disabled.has(m.id) &&
      (!m.openingOnly || chapterNo <= 3) &&
      // 短故事的结构和长篇相反，只有短故事书才给
      (!m.genres.includes('短故事') || matched.has(m.id)),
  );
}

/** 解析模型填的编号（从 1 起）；填得太少返回 undefined */
export function parseChapterSkillPicks(
  raw: unknown,
  candidates: readonly WriterSkillModule[],
): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const ids = raw.flatMap((n) => candidates[Number(n) - 1]?.id ?? []);
  const picked = [...new Set(ids)].slice(0, MAX_CHAPTER_SKILLS);
  return picked.length >= MIN_CHAPTER_SKILLS ? picked : undefined;
}

/** 把本章挑中的技能套到书上：必选项由 resolve 自动带上，作者自定义的默认技能也保留 */
export function withChapterSkills(
  project: WriterSkillContext,
  pickedIds: readonly string[] | undefined,
  skillSettings?: SkillSettingsConfig,
): WriterSkillContext {
  if (project.writerSkillIds !== undefined || !pickedIds?.length) return project;
  const disabled = new Set(skillSettings?.disabledBuiltinIds ?? []);
  const custom = resolveWriterSkills(project, skillSettings).filter((m) => m.isCustom);
  return {
    styles: project.styles,
    writerSkillIds: [...pickedIds.filter((id) => !disabled.has(id)), ...custom.map((m) => m.id)],
  };
}
