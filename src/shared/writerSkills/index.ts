// 写作技能包聚合入口：仅做 re-export，避免同目录子模块反向导入入口产生循环依赖。
export { IDEATION_PRESET_SKILLS } from './catalogIdeation';
export {
  PROJECT_AGENT_TOOLS_SET,
  WRITER_SKILL_STAGES_SET,
  WRITER_SKILL_STAGE_FULL_LABELS,
  WRITER_SKILL_STAGE_SHORT_LABELS,
  WRITER_SKILL_TABS_SET,
  WRITER_SKILL_TAB_ORDER,
  isProjectAgentToolName,
  isWriterSkillStage,
  isWriterSkillTab,
  normalizeCustomWriterSkillPure,
  normalizeSkillSettingsPure,
} from './constants';
export { chapterSkillCandidates, parseChapterSkillPicks, withChapterSkills } from './chapterPick';
export {
  WRITER_SKILL_MODULES,
  getAllSkillModules,
  getSelectableIdeationSkills,
  matchGenreSkills,
  matchSkillsForIdeationChat,
  resolveWriterSkillIds,
  resolveWriterSkills,
  writerSkillsForStage,
  type WriterSkillContext,
} from './resolve';
