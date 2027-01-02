// 将当前章生效的四维写作权重翻译为具体、可执行的阶段写作与审稿约束（拒绝甩给 AI 抽象百分比）。
import type { WritingWeightConfig } from '../../../shared/types';
import { resolveEffectiveWritingWeights } from '../../../shared/writingWeights';

export type WritingWeightPromptStage = 'outline' | 'beat' | 'chapter' | 'review';

function describeWorldRule(weight: number): string {
  if (weight < 55) {
    return '世界观（轻）：只聚焦眼前冲突与 1 条核心规则，严禁倒设定墙或展开大段宏观背景。';
  }
  if (weight < 75) {
    return '世界观（中）：在推进冲突时自然抬出势力利益链、地域规矩或上位格局，为后续换地图和暗线铺路。';
  }
  return '世界观（重）：以大局规则、势力博弈、幕后因果串联与旧伏笔收网为主轴，严禁退回低格局原地打转。';
}

function describeGoldenFingerRule(weight: number): string {
  if (weight >= 75) {
    return '金手指（重）：让核心外挂/底牌在本章给出直接可见的破局收益或清晰量化进度，牢牢立住核心卖点。';
  }
  if (weight >= 50) {
    return '金手指（中）：外挂须带真实代价、冷却或局限，允许对手试探或针对性反制，靠规则博弈赢筹码，禁无脑碾压。';
  }
  return '金手指（轻）：严禁靠外挂降维秒杀！本章主要靠智谋、情报、人脉、旧伏笔或硬实力博弈推进，金手指仅作关键一击或规则反噬伏笔。';
}

function describePacingRule(weight: number, chapterNo: number): string {
  if (weight >= 75) {
    return chapterNo <= 15
      ? '节奏爽点（重 · 开篇）：强首屏钩子、鲜明情绪温差与密集反转，快速把读者按在坑里。'
      : '节奏爽点（重 · 中后期）：高张力推进但严禁重复低级装逼打脸套娃，须靠破局夺利、势力洗牌、大伏笔回收或身份揭晓兑现爽感。';
  }
  if (weight >= 55) {
    return '节奏爽点（中）：每章落实新信息、关系变化或实质筹码进账，强弱交替，不硬凑廉价打脸。';
  }
  return '节奏爽点（慢档呼吸）：允许沉下心写战果消化、人物烟火气、幕后复盘与大局铺垫，禁强行塞冲突或硬套打脸。';
}

function describeStyleRule(weight: number): string {
  if (weight >= 75) {
    return '风格与对话（高密）：以带潜台词的短句交锋、鲜明反差与生活化互动推进，但严禁复读口癖或抖无关网络烂梗。';
  }
  if (weight >= 55) {
    return '风格与对话（平衡）：对白克制利落、贴合人物身份与算盘，留足动作调度与局势压迫感。';
  }
  return '风格与对话（凝练留白）：压低油腻互怼与插科打诨，重动作细节、大场面厚重感、冷静博弈与留白余韵。';
}

/** 构造当前章节的阶段权重执行指令块，供细纲 / 分场 / 正文 / 审稿共用 */
export function buildWritingWeightDirective(
  promptStage: WritingWeightPromptStage,
  chapterNo: number,
  config?: WritingWeightConfig,
): string {
  const resolved = resolveEffectiveWritingWeights(chapterNo, config);
  const { weights: w, stage, mode, usingCustomOpening } = resolved;
  const modeLabel =
    mode === 'manual'
      ? '作者手动锁定'
      : usingCustomOpening
        ? '自动演进 · 开篇沿用融书设定'
        : '按章号自动演进';

  if (promptStage === 'review') {
    const checks: string[] = [
      `核查本章是否符合「第 ${resolved.chapterNo} 章 · ${stage.label}」配比（世界观 ${w.worldBuilding}% / 金手指 ${w.goldenFinger}% / 节奏爽点 ${w.pacingAndCoolPoints}% / 风格对话 ${w.comedyAndMemes}%）：`,
      w.goldenFinger < 70
        ? '- 中后期防外挂通胀：若主角仍靠金手指无代价降维秒杀、对手毫无反制，标为 pacing/canon 问题；'
        : '- 外挂卖点在线：若开篇/高权重章金手指隐身或毫无可见反馈，标为 drift 问题；',
      resolved.chapterNo > 15 && w.pacingAndCoolPoints >= 55
        ? '- 中后期防打脸套娃：若仍用低级嘲讽→亮牌→全场震惊套路，未推进势力格局或伏笔，标为 pacing 问题；'
        : w.pacingAndCoolPoints < 55
          ? '- 慢档呼吸章容忍度：本章重消化、人情与铺垫，勿以“没有打脸高潮”误判扣分；'
          : '- 开篇抓留存：若开篇钩子软、节奏拖沓或倒设定墙，标为 pacing 问题；',
      w.worldBuilding >= 75
        ? '- 大局纵深核查：若章节原地打转、未触碰更高层级规则、势力利益或旧伏笔串联，指出可抬升格局处。'
        : w.comedyAndMemes < 60
          ? '- 对话克制核查：若大场面里仍充斥油腻互怼、抖机灵或口癖复读，指出需收紧留白处。'
          : '- 对白与风味：核查对话是否贴合身份、推动利益博弈而非水字数。',
    ];
    return [`【阶段权重终审标尺（${modeLabel}）】`, ...checks].join('\n');
  }

  return [
    `【当前写作阶段与四维权重重心（第 ${resolved.chapterNo} 章 · ${stage.label} · ${modeLabel}）】`,
    `配比：世界观与主线纵深 ${w.worldBuilding}% ｜ 金手指占比 ${w.goldenFinger}% ｜ 节奏爽点 ${w.pacingAndCoolPoints}% ｜ 风格与对话密度 ${w.comedyAndMemes}%`,
    `1) ${describeWorldRule(w.worldBuilding)}`,
    `2) ${describeGoldenFingerRule(w.goldenFinger)}`,
    `3) ${describePacingRule(w.pacingAndCoolPoints, resolved.chapterNo)}`,
    `4) ${describeStyleRule(w.comedyAndMemes)}`,
  ].join('\n');
}
