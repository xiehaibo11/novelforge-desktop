// 创作技能设置存储层归一化：直接复用 shared 纯函数契约，保持 storage -> shared 单向依赖。
export {
  normalizeCustomWriterSkillPure as normalizeCustomWriterSkill,
  normalizeSkillSettingsPure as normalizeSkillSettings,
} from '../../../shared/writerSkills';
