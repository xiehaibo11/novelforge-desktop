// 顶级爆款网文核心写作手法引擎（单一真相源：受设置页「顶级爆款开篇与阶梯爽感心法」开关统一控制，按阶段、章号与题材动态裁剪）。
import type { SkillSettingsConfig } from '../../../shared/types';
import { isBuiltinSkillEnabled } from './skillBlock';

export type MasterCraftStage = 'ideation' | 'fusion' | 'outline' | 'chapter' | 'review';

export const MASTER_CRAFT_SKILL_ID = 'preset-blockbuster-master-craft';

const UPGRADE_GENRE_RE =
  /玄幻|仙侠|高武|修仙|武侠|系统|升级|爽文|逆袭|战神|底牌|杀伐|无限流|末世|重生|脑洞/;

const FIRST_CHAPTER_RULES: readonly string[] = [
  '情绪温差与烟火气锚点：前 3 句须用具体人物动作或对话直接入现场（拒景物/简历墙）；可直切危机，也可在有亲友/盟友锚点时采用「先扬后抑」（开篇暖场铺垫严格控制在 200–350 字内，最迟在 450–550 字内必须炸出实质核心变故，严禁拖到 800 字以上才进主冲突），并穿插贴合人设的生活化护短互动，避免全书从头苦大仇深。',
  '首章小爽点与动态断章钩：第 1 章若尚未彻底击败主反派，章末前也必须让主角主动兑现至少 1 个直观可感的金手指/底牌小爽点（用具体成果或实利落袋，严禁消极表态不会使用外挂），并用动态感官/事件悬念钩断章（严禁静态枯坐、空喊口号或原地立 Flag 收尾）。',
];

const EARLY_OPENING_RULES: readonly string[] = [
  '单点爆破不倒设定墙：开篇前 4–5 章按「情绪锚点与核心变故 → 单一核心规则 → 主角核心潜力/缺憾 → 破局手段或外挂落地 → 关系网与对照组」逐章推进；每章只吃透 1 个核心概念，严禁前几章一口气倾倒多套境界、几大势力与繁杂规矩。',
  '留出“消化与呼吸期”：前 5 章忌章章被追杀还债喘不过气，每连打 2 章高烈度危机后留出半章到一章清点战果、体验实力/处境变化与推进人情线。',
];

const OPENING_UPGRADE_RULES: readonly string[] = [
  '外挂自主破律且有量化刻度：金手指应长在世界观死规则痛点上，由主角自主掌控成长而非沦为被债主/系统牵着跑的被动打工仔；每次提升给出贴合本书体系的客观量化指标（如刻度、品阶、耗时、产量或权限变化，严禁照抄他书常见量词）。',
];

const UNIVERSAL_CRAFT_RULES: readonly string[] = [
  '情绪彻底镜头化：写屈辱、戒备、杀意、护短或失态，严禁写「心中涌起滔天恨意/暗自发誓/众人惊骇」等总结旁白，改用贴合当下道具与身份的细微身体动作、停顿反应与利益改口呈现（严禁反复套用“指甲掐进掌心流血”“打翻茶盏”类陈词）。',
  '强弱节奏交替呼吸：高烈度生死局连排不超 2 章，硬仗打完必接实利落袋、生活日常或对手复盘调整部署，既解腻又自然挂出下一阶段大钩子。',
];

const UPGRADE_PAYOFF_RULES: readonly string[] = [
  '三段式阶梯爽点（仅用于比试、验货、亮底牌或拆局章，日常/过渡/查案/感情章禁硬套）：① 先立客观基准或对照组标尺；② 主角以直观实绩拉穿标尺后，先演一拍对手基于私心的自我安慰或嘴硬质疑；③ 借在场内行、长辈或利害第三方一句平淡实话与改口退步当众粉碎对方尊严，同时让读者知道主角仍留更深底牌未亮。',
];

function isUpgradeTrack(styles: readonly string[], stage: MasterCraftStage): boolean {
  if (styles.length === 0) return stage === 'ideation' || stage === 'fusion';
  return UPGRADE_GENRE_RE.test(styles.join(' '));
}

/** 构造顶级爆款写作手法注入块（关闭对应预设技能时返回空串，避免假开关与重复注入） */
export function buildMasterCraftBlock(
  stage: MasterCraftStage,
  chapterNo = 1,
  styles: readonly string[] = [],
  overrideSkills?: SkillSettingsConfig,
): string {
  if (!isBuiltinSkillEnabled(MASTER_CRAFT_SKILL_ID, overrideSkills)) {
    return '';
  }
  const upgrade = isUpgradeTrack(styles, stage);
  const isFirstChapter = chapterNo === 1;
  const isEarlyOpening = chapterNo <= 5;
  const isOpeningArc = chapterNo <= 10;
  const isIdeationOrFusion = stage === 'ideation' || stage === 'fusion';

  if (stage === 'review') {
    const checks: string[] = [
      ...(isFirstChapter
        ? [
            '第 1 章首屏与收尾核查：前 150 字是否直入人物与事件现场（暖场须控制在 200–350 字内，最迟 450–550 字内炸出实质核心变故，严禁拖到 800 字以上），以及章末前是否兑现至少 1 个直观可感的金手指/底牌小爽点（严禁消极表态不会使用外挂）并用动态感官/事件悬念钩断章（严禁静态枯坐/空喊口号/原地立 Flag 收尾）；',
          ]
        : []),
      ...(isEarlyOpening
        ? [
            '开篇前 3–5 章是否犯了“设定墙”病（一口气倒太多境界势力），以及前 150 字是否直入人物与事件现场、情绪是否有呼吸节奏；',
          ]
        : []),
      ...(upgrade
        ? [
            '主角是自主掌控外挂/底牌破局，还是总被外部任务或债主牵着疲于奔命；比试/亮牌章是否写出对照组标尺与阶梯反差，而非廉价“秒杀+全场震惊”；',
          ]
        : []),
      '情绪是否有温差与烟火气，是否真正落到具体动作、道具与利益改口，而非偷懒写总结式心理旁白。',
    ];
    const scope = isOpeningArc ? '（前 10 章黄金留存期加严）' : '';
    return [`【顶级爆款写作手法终审标尺${scope}】`, ...checks.map((r, i) => `${i + 1}) ${r}`)].join('\n');
  }

  const rules = [
    ...(isIdeationOrFusion || isFirstChapter ? FIRST_CHAPTER_RULES : []),
    ...(isIdeationOrFusion || isEarlyOpening ? EARLY_OPENING_RULES : []),
    ...(upgrade && (isIdeationOrFusion || isOpeningArc) ? OPENING_UPGRADE_RULES : []),
    ...(upgrade ? UPGRADE_PAYOFF_RULES : []),
    ...UNIVERSAL_CRAFT_RULES,
  ];

  const heading = isIdeationOrFusion
    ? '【顶级爆款开篇与长线爽感心法（必须吃透并直接落地到设定与细纲中）】'
    : stage === 'outline'
      ? isOpeningArc
        ? '【顶级爆款开篇规划心法（前 10 章死基准）】'
        : '【顶级爆款爽感与节奏心法】'
      : isOpeningArc
        ? '【顶级爆款开篇正文写法（前 10 章死基准）】'
        : '【顶级爆款正文表现手法】';

  return [heading, ...rules.map((rule, idx) => `${idx + 1}) ${rule}`)].join('\n');
}
