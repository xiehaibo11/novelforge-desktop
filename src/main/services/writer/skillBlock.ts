// 主进程写作技能提示词桥接：自动附带全局设置中的自定义创作技能与启停配置；未同步设置时保持纯内置行为兼容单测。
import type { ChapterItem, SkillSettingsConfig, WriterSkillModule, WriterSkillStage } from '../../../shared/types';
import type { WriterSkillContext } from '../../../shared/writerSkills';
import { chapterSkillCandidates, withChapterSkills } from '../../../shared/writerSkills';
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

/** 写正文、续写和精修用：有 AI 为本章挑的技能就只带那几个，否则按题材匹配 */
export function buildChapterSkillBlock(project: WriterSkillContext, chapter: ChapterItem): string {
  return buildWriterSkillBlock(
    withChapterSkills(project, chapter.skillIds, activeSkillSettings),
    'chapter',
    chapter.chapterNo,
  );
}

/** 给 AI 挑的本章技能候选 */
export function listChapterSkillCandidates(project: WriterSkillContext, chapterNo: number): WriterSkillModule[] {
  return chapterSkillCandidates(project, chapterNo, activeSkillSettings);
}
