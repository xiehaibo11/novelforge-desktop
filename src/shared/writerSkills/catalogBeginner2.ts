// 番茄作家课堂「新手专区」技能：按主题提炼，来源见作家课堂目录
import { sourcesFor } from './courses';
import type { WriterSkillModule } from '../schema/writerSkill';

export const BEGINNER2_SKILLS: readonly WriterSkillModule[] = [
  {
    id: 'fq-conflict-payoff',
    title: '冲突升级与爽点节奏',
    tab: '新手专区',
    genres: [],
    stages: ['outline', 'chapter', 'review'],
    defaultOn: true,
    summary: '核对破局条件、冲突余波、场景张弛与悬念进展。',
    rules: [
      '写清哪项行动或证据让僵局松动，胜负落定后保留实际影响，别让旧怨一句话消失。',
      '连续激战后可用一次善后或谈判换气，连续日常中用异常细节牵住尚未解开的疑问。',
      '让人物在两种损失之间取舍，若他不肯解释或求助，交代他顾忌的具体后果。',
      '爽点类型交替使用，智斗、逆袭、情感回报与打脸混合，别只靠打脸。',
    ],
    checklist: [
      '冲突为何能化解，留下什么后果？相邻场景有张弛吗？',
      '人物明明能解释或求援却不做，文中有根据吗？',
      '旧悬念有没有新线索、排除项或阶段答案？',
      '爽点是否只集中在同一种类型上？',
    ],
    sources: sourcesFor('fq-conflict-payoff'),
  },
  {
    id: 'fq-steady-habit',
    title: '稳定更新与写作习惯',
    tab: '新手专区',
    genres: [],
    stages: [],
    defaultOn: false,
    summary: '用固定码字计划、读者反馈和阶段目标维持稳定更新。',
    rules: [
      '给每天设定固定码字时段与字数目标，让更新节奏保持稳定。',
      '前期找一两位固定读者给章节反馈，比等数据更能支撑写作动力。',
      '把长篇目标拆成一万字左右的小阶段，每段完成后给自己一个小奖励。',
      '卡文时先把想到的内容写下去，过度推敲单句细节会拖慢进度。',
    ],
    checklist: [
      '本周的更新计划是否有固定时段与字数目标？',
      '最近卡文时，是否先写下去，少反复修改细节？',
      '阶段目标是否拆成了几天内就能完成的小段？',
      '是否有一两位固定读者能给出章节反馈？',
    ],
    sources: sourcesFor('fq-steady-habit'),
  },
];
