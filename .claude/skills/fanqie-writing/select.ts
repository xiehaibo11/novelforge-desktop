import { WRITER_SKILL_MODULES } from '../../../src/shared/writerSkills';
import { buildWriterSkillBlock } from '../../../src/shared/writerSkills/prompt';

const [task, arg, ...args] = process.argv.slice(2);
if (task === 'lookup' && arg) {
  const hits = WRITER_SKILL_MODULES.filter((m) =>
    [m.title, m.tab, m.id, ...m.genres, ...m.sources.flatMap((s) => [s.title, s.link])].some((s) => s.includes(arg)));
  for (const skill of hits) {
    console.log(skill.title, skill.id, skill.rules.join('\n'));
    for (const src of skill.sources) console.log(src.material, src.title, src.link);
  }
  if (!hits.length) console.log('未找到相关课程，请换一个关键词。');
} else if (
  (task === 'outline' || task === 'chapter' || task === 'review' || task === 'polish' || task === 'ledger') &&
  /^\d+$/.test(arg ?? '')
) {
  const styles = args.filter((s) => !s.startsWith('--ids='));
  const writerSkillIds = args.find((s) => s.startsWith('--ids='))?.slice(6).split(',').filter(Boolean);
  console.log(buildWriterSkillBlock({ styles, writerSkillIds }, task, Number(arg)));
} else {
  console.error('用法：阶段 章号 [题材…] [--ids=技能ID,...] 或 lookup 关键词');
  process.exitCode = 1;
}
