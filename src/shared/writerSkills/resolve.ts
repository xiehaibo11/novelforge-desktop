// 写作技能集合与匹配解析纯函数（无反向入口引用，供 prompt.ts、主进程与渲染层单向导入）。
import type { NovelProject } from '../schema/project';
import type { ProjectCreationMode } from '../schema/projectChat';
import type { SkillSettingsConfig, WriterSkillModule, WriterSkillStage } from '../schema/writerSkill';
import { BEGINNER_SKILLS } from './catalogBeginner';
import { BEGINNER2_SKILLS } from './catalogBeginner2';
import { CRAFT_SKILLS } from './catalogCraft';
import { GENRE_SKILLS } from './catalogGenre';
import { GENRE2_SKILLS } from './catalogGenre2';
import { IDEATION_PRESET_SKILLS } from './catalogIdeation';
import { INTERVIEW_SKILLS } from './catalogInterview';
import { PLATFORM_SKILLS } from './catalogPlatform';
import { SUPPLEMENT_SKILLS } from './catalogSupplement';

// 按作家课堂栏目分卷，立项预设和自定义技能单独管理。
export const WRITER_SKILL_MODULES: readonly WriterSkillModule[] = [
  ...BEGINNER_SKILLS,
  ...BEGINNER2_SKILLS,
  ...CRAFT_SKILLS,
  ...GENRE_SKILLS,
  ...GENRE2_SKILLS,
  ...INTERVIEW_SKILLS,
  ...PLATFORM_SKILLS,
  ...SUPPLEMENT_SKILLS,
];

/** 解析技能只需要本书的手动选择与风格标签 */
export type WriterSkillContext = Pick<NovelProject, 'writerSkillIds' | 'styles'>;

const ALIASES: readonly [RegExp, string][] = [
  [/^短篇$|^短篇 | 短篇$| 短篇 /, '短故事'],
  [/甜宠|言情甜文/, '甜宠 言情'],
  [/修仙|修真/, '仙侠'],
  [/科幻|星际|科技流|数据化进化/, '科幻'],
  [/推理|破案|探案|刑侦|规则怪谈|惊悚|强悬念/, '悬疑'],
  [/权谋争霸|朝堂|大明|大唐/, '历史'],
  [/现代言情|现言|都市言情|双强拉扯|反套路甜爽|豪门|总裁/, '现言 言情'],
  [/古代言情|古言|宫斗|宅斗|古风/, '古言 言情'],
  [/战神|赘婿/, '都市'],
  [/奇幻/, '玄幻'],
  [/短篇小说|短篇故事|短篇网文/, '短故事'],
  [/电竞|网游/, '游戏'],
  [/短剧向|漫剧改编/, '短剧改编'],
];

/** 汇总可用技能：未传 skillSettings 时仅返回官方课堂目录以保持旧单测 100% 兼容；传入时合并立项预设与自定义技能 */
export function getAllSkillModules(skillSettings?: SkillSettingsConfig): readonly WriterSkillModule[] {
  if (!skillSettings) {
    return WRITER_SKILL_MODULES;
  }
  const seen = new Set<string>();
  const merged: WriterSkillModule[] = [];
  for (const mod of [...WRITER_SKILL_MODULES, ...IDEATION_PRESET_SKILLS, ...skillSettings.customSkills]) {
    if (!seen.has(mod.id)) {
      seen.add(mod.id);
      merged.push(mod);
    }
  }
  return merged;
}

/** 面向对话挂载下拉框：包含自定义技能 + 立项预设 + 可注入课堂技能，并过滤掉已在全局设置停用的非必选内置技能 */
export function getSelectableIdeationSkills(skillSettings?: SkillSettingsConfig): WriterSkillModule[] {
  const disabled = new Set(skillSettings?.disabledBuiltinIds ?? []);
  const all = [
    ...(skillSettings?.customSkills ?? []),
    ...IDEATION_PRESET_SKILLS,
    ...WRITER_SKILL_MODULES.filter((m) => m.stages.length > 0),
  ];
  return all.filter((m) => m.isCustom || m.mandatory || !disabled.has(m.id));
}

export function matchGenreSkills(
  styles: readonly string[],
  skillSettings?: SkillSettingsConfig,
): WriterSkillModule[] {
  const raw = styles.join(' ');
  const text = [raw, ...ALIASES.filter(([pattern]) => pattern.test(raw)).map(([, tag]) => tag)].join(' ');
  const catalog = getAllSkillModules(skillSettings);
  const disabled = new Set(skillSettings?.disabledBuiltinIds ?? []);
  return catalog.filter((m) => {
    if (!m.stages.length || !m.genres.length) return false;
    if (!m.mandatory && !m.isCustom && disabled.has(m.id)) return false;
    if (m.genres.includes('短故事')) {
      const topics = m.genres.filter((g) => g !== '短故事');
      return text.includes('短故事') && (!topics.length || topics.some((g) => text.includes(g)));
    }
    return m.genres.some((g) => text.includes(g));
  });
}

export function resolveWriterSkills(
  project: WriterSkillContext,
  skillSettings?: SkillSettingsConfig,
): WriterSkillModule[] {
  const catalog = getAllSkillModules(skillSettings);
  const disabled = new Set(skillSettings?.disabledBuiltinIds ?? []);
  if (project.writerSkillIds === undefined) {
    const genreIds = new Set(matchGenreSkills(project.styles, skillSettings).map((m) => m.id));
    return catalog.filter(
      (m) => m.mandatory || ((!disabled.has(m.id) || m.isCustom) && (m.defaultOn || genreIds.has(m.id))),
    );
  }
  const wanted = new Set(project.writerSkillIds);
  return catalog.filter((m) => m.mandatory || (m.stages.length > 0 && wanted.has(m.id)));
}

export function resolveWriterSkillIds(
  project: WriterSkillContext,
  skillSettings?: SkillSettingsConfig,
): string[] {
  return resolveWriterSkills(project, skillSettings).map((m) => m.id);
}

export function writerSkillsForStage(
  project: WriterSkillContext,
  stage: WriterSkillStage,
  chapterNo = 1,
  skillSettings?: SkillSettingsConfig,
): WriterSkillModule[] {
  return resolveWriterSkills(project, skillSettings).filter(
    (m) => m.stages.includes(stage) && (!m.openingOnly || (chapterNo >= 1 && chapterNo <= 3)),
  );
}

/** 面向作品设定 AI 对话：必选项与显式挂载项全量保留不裁切，自动匹配项按优先级限量补充 */
export function matchSkillsForIdeationChat(params: {
  readonly userText: string;
  readonly styles: readonly string[];
  readonly creationMode: ProjectCreationMode;
  readonly pinnedSkillIds?: readonly string[];
  readonly skillSettings?: SkillSettingsConfig;
}): WriterSkillModule[] {
  const fullCatalog: readonly WriterSkillModule[] = [
    ...WRITER_SKILL_MODULES,
    ...IDEATION_PRESET_SKILLS,
    ...(params.skillSettings?.customSkills ?? []),
  ];
  const disabled = new Set(params.skillSettings?.disabledBuiltinIds ?? []);
  const pinned = new Set(params.pinnedSkillIds ?? []);
  const autoLoad = params.skillSettings?.autoLoadInChat ?? true;
  const hay = `${params.userText} ${params.styles.join(' ')}`.toLowerCase();

  const requiredOrPinned: WriterSkillModule[] = [];
  const autoMatched: WriterSkillModule[] = [];

  for (const m of fullCatalog) {
    if (m.mandatory || pinned.has(m.id)) {
      requiredOrPinned.push(m);
      continue;
    }
    if (!autoLoad || (!m.isCustom && disabled.has(m.id))) continue;
    const hitDerivative = params.creationMode === 'derivative' && m.id === 'preset-derivative-desensitize';
    const hitBaseIdeation = m.id === 'preset-ideation-5step' || m.id === 'fq-title-blurb';
    const hitCustomDefault = Boolean(m.isCustom && m.defaultOn && m.stages.includes('ideation'));
    const hitKeyword = Boolean(m.triggerKeywords?.some((kw) => kw.trim().length > 0 && hay.includes(kw.toLowerCase())));
    const hitGenre = m.genres.length > 0 && m.genres.some((g) => hay.includes(g.toLowerCase()));
    if (hitDerivative || hitBaseIdeation || hitCustomDefault || hitKeyword || hitGenre) {
      autoMatched.push(m);
    }
  }

  const priority = (m: WriterSkillModule): number => (m.isCustom ? 4 : 0) + (m.isPreset ? 3 : 0);
  const cappedAuto = [...autoMatched].sort((a, b) => priority(b) - priority(a)).slice(0, 8);
  return [...requiredOrPinned, ...cappedAuto];
}
