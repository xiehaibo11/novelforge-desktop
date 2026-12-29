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
    summary: '安排冲突递进与爽点反馈，避免高开低走。',
    rules: [
      '冲突逐步升级，主角手里要有读者知道而对手不知道的底牌，适时亮出。',
      '爽点按小冲突、快解决、强反馈的节奏，每三到五章安排一次，先抑后扬。',
      '高潮前三到五章埋下线索，高潮后一两章写出它带来的实际改变。',
      '爽点类型交替使用，智斗、逆袭、情感回报与打脸混合，别只靠打脸。',
    ],
    checklist: [
      '近三到五章内是否出现了一次小爽点的反馈？',
      '高潮之前是否已埋好足够的线索和伏笔？',
      '主角的底牌是否在合适时机亮出，而非突然凭空出现？',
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
