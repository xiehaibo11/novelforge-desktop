import type { WriterSkillModule, WriterSkillStage } from '../../../shared/types';
import { writerSkillsForStage, type WriterSkillContext } from '../../../shared/writerSkills';

const STAGE_LABEL: Record<WriterSkillStage, string> = {
  outline: '细纲规划',
  chapter: '正文写作',
  review: '审稿自检',
};

/** 开篇类技能只用于前几章 */
const OPENING_CHAPTER_LIMIT = 3;

// shortcut: 超出上限按模块整段丢弃（必选项、品类模块优先，其余按目录顺序），模块多到常被截断时再改成按阶段精选
const MAX_BLOCK_CHARS = 2000;

const rank = (skill: WriterSkillModule): number => (skill.mandatory ? 2 : 0) + (skill.genres.length > 0 ? 1 : 0);

/** 把本书启用的作家课堂技能拼成提示词块；审稿阶段用自检清单，其余阶段用写作规则 */
export function buildWriterSkillBlock(
  project: WriterSkillContext,
  stage: WriterSkillStage,
  chapterNo: number,
): string {
  const header = `【番茄作家课堂·写作技能（${STAGE_LABEL[stage]}）——与上文铁律冲突时以铁律为准】`;
  const skills = writerSkillsForStage(project, stage)
    .filter((skill) => !skill.openingOnly || chapterNo <= OPENING_CHAPTER_LIMIT)
    // 额度不够时先保平台必选项，再保贴合本书题材的品类模块
    .sort((a, b) => rank(b) - rank(a));
  const lines: string[] = [];
  let size = header.length;
  for (const skill of skills) {
    const items = stage === 'review' && skill.checklist.length > 0 ? skill.checklist : skill.rules;
    if (items.length === 0) continue;
    // 规则自带句号，去掉再用分号连接，避免「。；」
    const line = `◆ ${skill.title}：${items.map((s) => s.replace(/[。；;.\s]+$/, '')).join('；')}`;
    if (size + line.length + 1 > MAX_BLOCK_CHARS) continue;
    lines.push(line);
    size += line.length + 1;
  }
  return lines.length > 0 ? [header, ...lines].join('\n') : '';
}
