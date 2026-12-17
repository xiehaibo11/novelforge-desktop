// 写作技能包入口：番茄作家课堂提炼出的技能模块与启用项解析（主进程与渲染层共用，纯数据无 I/O）
import type { NovelProject } from '../schema/project';
import type { WriterSkillModule, WriterSkillStage } from '../schema/writerSkill';
import { BEGINNER_SKILLS } from './catalogBeginner';
import { BEGINNER2_SKILLS } from './catalogBeginner2';
import { CRAFT_SKILLS } from './catalogCraft';
import { GENRE_SKILLS } from './catalogGenre';
import { GENRE2_SKILLS } from './catalogGenre2';
import { INTERVIEW_SKILLS } from './catalogInterview';
import { PLATFORM_SKILLS } from './catalogPlatform';

// 按作家课堂栏目分卷（单文件 ≤300 行，新增模块写进对应分卷）
export const WRITER_SKILL_MODULES: readonly WriterSkillModule[] = [
  ...BEGINNER_SKILLS,
  ...BEGINNER2_SKILLS,
  ...CRAFT_SKILLS,
  ...GENRE_SKILLS,
  ...GENRE2_SKILLS,
  ...INTERVIEW_SKILLS,
  ...PLATFORM_SKILLS,
];

/** 解析技能只需要本书的手动选择与风格标签 */
export type WriterSkillContext = Pick<NovelProject, 'writerSkillIds' | 'styles'>;

/** 篇幅形式类品类：书的标签里明确写了才匹配，避免长篇都市书被配上短故事模块 */
const FORMAT_GENRES: readonly string[] = ['短故事', '短剧改编'];

/** 按立项（融书）时写入的风格标签匹配品类模块，如「玄幻升级」命中「玄幻」 */
export function matchGenreSkills(styles: readonly string[]): WriterSkillModule[] {
  const text = styles.join(' ');
  return WRITER_SKILL_MODULES.filter((m) => {
    if (m.stages.length === 0) return false;
    const formats = m.genres.filter((g) => FORMAT_GENRES.includes(g));
    if (formats.length > 0 && !formats.some((g) => text.includes(g))) return false;
    return m.genres.some((g) => text.includes(g));
  });
}

/** 本书启用的模块：平台必选项始终在；未手动选择过就加默认项与题材匹配项，手动选过则只认仍存在的 ID */
export function resolveWriterSkills(project: WriterSkillContext): WriterSkillModule[] {
  if (project.writerSkillIds === undefined) {
    const genreIds = new Set(matchGenreSkills(project.styles).map((m) => m.id));
    return WRITER_SKILL_MODULES.filter((m) => m.mandatory || m.defaultOn || genreIds.has(m.id));
  }
  const wanted = new Set(project.writerSkillIds);
  return WRITER_SKILL_MODULES.filter((m) => m.mandatory || wanted.has(m.id));
}

export function resolveWriterSkillIds(project: WriterSkillContext): string[] {
  return resolveWriterSkills(project).map((m) => m.id);
}

export function writerSkillsForStage(project: WriterSkillContext, stage: WriterSkillStage): WriterSkillModule[] {
  return resolveWriterSkills(project).filter((m) => m.stages.includes(stage));
}
