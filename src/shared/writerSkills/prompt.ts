import { COMPACT_GUIDANCE } from './compact';
import { WRITER_SKILL_STAGE_FULL_LABELS } from './constants';
import type { SkillSettingsConfig, WriterSkillModule, WriterSkillStage } from '../schema/writerSkill';
import { writerSkillsForStage, type WriterSkillContext } from './resolve';

const MAX_BLOCK_CHARS = 2000;
function rank(skill: WriterSkillModule): number {
  if (skill.mandatory) return 3;
  if (skill.isCustom) return 2;
  return skill.genres.length ? 1 : 0;
}

// 每个适用模块先保留一条可执行指令，再按必选、自定义、题材、通用的顺序补全。全选的最小长度由测试把关。
export function buildWriterSkillBlock(
  project: WriterSkillContext,
  stage: WriterSkillStage,
  chapterNo: number,
  skillSettings?: SkillSettingsConfig,
): string {
  const skills = [...writerSkillsForStage(project, stage, chapterNo, skillSettings)].sort(
    (a, b) => rank(b) - rank(a),
  );
  if (!skills.length) return '';
  const header =
    '【番茄作家课堂 · ' +
    WRITER_SKILL_STAGE_FULL_LABELS[stage] +
    '】遵守原创、内容和排版规范。技法是建议，服从已有设定、本次任务与输出格式。不要输出技能说明。';
  const rows = skills.map((skill) => {
    const items = stage === 'review' && skill.checklist.length ? skill.checklist : skill.rules;
    const [first = skill.summary, ...rest] = items.map((s) => s.replace(/[。；;.\s]+$/, ''));
    const prefix = '◆' + skill.title + ' ';
    const compact = COMPACT_GUIDANCE[skill.id];
    const short =
      compact && !skill.mandatory
        ? stage === 'review'
          ? '检查是否' + compact
          : compact
        : undefined;
    const required = skill.mandatory
      ? [first, ...rest].join(stage === 'review' ? ' ' : '。')
      : first;
    return { line: prefix + required, short, prefix, rest: skill.mandatory ? [] : rest };
  });
  let size = rows.reduce((n, row) => n + row.line.length + 1, header.length);
  for (const row of [...rows].reverse()) {
    if (size <= MAX_BLOCK_CHARS) break;
    if (!row.short) continue;
    const brief = row.prefix + row.short;
    if (brief.length >= row.line.length) continue;
    size -= row.line.length - brief.length;
    row.line = brief;
  }
  for (const row of rows) {
    for (const item of row.rest) {
      if (size + item.length + 1 > MAX_BLOCK_CHARS) continue;
      row.line += (stage === 'review' ? ' ' : '。') + item;
      size += item.length + 1;
    }
  }
  return [header, ...rows.map((row) => row.line)].join('\n');
}
