// 技能编辑弹窗纯函数与阶段元数据。
import type { WriterSkillStage } from '@shared/types';
import { WRITER_SKILL_STAGE_FULL_LABELS } from '@shared/writerSkills';

export const SKILL_EDITOR_STAGE_OPTIONS: ReadonlyArray<{
  readonly id: WriterSkillStage;
  readonly label: string;
}> = (
  ['ideation', 'outline', 'chapter', 'review', 'polish', 'ledger'] as const
).map((id) => ({
  id,
  label: WRITER_SKILL_STAGE_FULL_LABELS[id],
}));

export function splitSkillLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•☐\d.)\s]+/, '').trim())
    .filter((line) => line.length > 0);
}

export function splitSkillTags(raw: string): string[] {
  return raw
    .split(/[,，、;\s]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}
