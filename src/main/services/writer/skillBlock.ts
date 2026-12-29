// 主进程写作技能提示词桥接：自动附带全局设置中的自定义创作技能与启停配置；未同步设置时保持纯内置行为兼容单测。
import type { SkillSettingsConfig, WriterSkillStage } from '../../../shared/types';
import type { WriterSkillContext } from '../../../shared/writerSkills';
import { buildWriterSkillBlock as buildSharedWriterSkillBlock } from '../../../shared/writerSkills/prompt';

let activeSkillSettings: SkillSettingsConfig | undefined;

export function syncMainSkillSettings(skills?: SkillSettingsConfig): void {
  activeSkillSettings = skills;
}

export function buildWriterSkillBlock(
  project: WriterSkillContext,
  stage: WriterSkillStage,
  chapterNo: number,
  overrideSkills?: SkillSettingsConfig,
): string {
  return buildSharedWriterSkillBlock(
    project,
    stage,
    chapterNo,
    overrideSkills ?? activeSkillSettings,
  );
}
