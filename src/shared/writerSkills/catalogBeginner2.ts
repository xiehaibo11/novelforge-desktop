// 番茄作家课堂「新手专区」技能：由子代理通读原文后用自己的话归纳，来源见各模块 sources；可直接手工修改
import type { WriterSkillModule } from '../schema/writerSkill';

export const BEGINNER2_SKILLS: readonly WriterSkillModule[] = [
  {
    id: 'fq-conflict-payoff',
    title: '冲突升级与爽点节奏',
    tab: '新手专区',
    genres: [],
    stages: ['outline', 'chapter', 'review'],
    defaultOn: false,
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
    sources: [
      { title: '写作避雷｜节奏混乱？冲突乏力？爽点不足？一篇让你从踩雷到吸睛', link: 'https://fanqienovel.com/writer/zone/article/7598058727509327896' },
      { title: '大纲设计｜感情线与事业线大纲全攻略（下）', link: 'https://fanqienovel.com/writer/zone/article/7476362088164622361' },
      { title: '开篇设计｜从情节、感情、人设出发，3招抓住读者眼球', link: 'https://fanqienovel.com/writer/zone/article/7541251851241390104' },
      { title: '开篇设计｜开篇五步走，轻松拿捏读者期待感（下）', link: 'https://fanqienovel.com/writer/zone/article/7480089164512247832' },
      { title: '题材选择｜写作之路千千万，选对题材好开篇！', link: 'https://fanqienovel.com/writer/zone/article/7551631577109774398' },
    ],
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
    sources: [
      { title: '稳定更新｜如何保证不断更', link: 'https://fanqienovel.com/writer/zone/article/7410314379003969598' },
      { title: '稳定更新｜如何提升签约率', link: 'https://fanqienovel.com/writer/zone/article/7424803345107271742' },
      { title: '稳定更新｜编辑助你作品写到推荐字数', link: 'https://fanqienovel.com/writer/zone/article/7172872330849288228' },
      { title: '大神答疑｜新手写作第一步？先动笔再说！', link: 'https://fanqienovel.com/writer/zone/article/7571294020903632958' },
      { title: '大神答疑丨还在纠结怎么写？3步带你找到答案！', link: 'https://fanqienovel.com/writer/zone/article/7576612076861259838' },
    ],
  },
];
