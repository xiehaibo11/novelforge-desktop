import type { ContinuationDirection, WriterFusionDna } from '../../../shared/types';
import type { ActSpec } from './actPlan';

export const DIRECTION_LABEL: Readonly<Record<ContinuationDirection, string>> = {
  'fusion-auto': '按拆书与融书基因自动融合推进剧情',
  conflict: '冲突升级与正面交锋',
  comedy: '对话张力与反差节奏',
  cliffhanger: '埋设强悬念章末断章钩',
  twist: '抛出意料之外的剧情反转破局',
};
export function buildContinueSegmentPlans(
  direction: ContinuationDirection,
  totalRemaining: number,
  customInstruction?: string,
  fusionDna?: WriterFusionDna,
): ActSpec[] {
  const custom = customInstruction?.trim() ?? '';
  const hasDna = Boolean(
    fusionDna &&
      (fusionDna.fusionTraits.length > 0 ||
        fusionDna.worldRule ||
        fusionDna.goldenFinger ||
        (fusionDna.pacingGuidance && fusionDna.pacingGuidance.length > 0)),
  );
  const focusDirective = custom
    ? `本次作者指定的剧情融合方向：「${custom}」`
    : direction === 'fusion-auto'
      ? hasDna
        ? '自动深度融合已接入的拆书/融书核心基因（世界观规则、金手指爽点机制、叙事节奏与对话调性），紧贴本章细纲与前文悬念自然向前推演高能剧情'
        : '紧贴本书题材气质、核心金手指与前文悬念，自然推演下一波高能冲突与高潮转折'
      : `围绕「${DIRECTION_LABEL[direction]}」展开，同时深度融合本书拆书/融书基因，不要写得生硬套路`;

  if (totalRemaining <= 1800) {
    return [
      {
        title: custom
          ? `智能融合续写（${custom.slice(0, 18)}${custom.length > 18 ? '…' : ''}）`
          : `智能融合续写（${DIRECTION_LABEL[direction]}）`,
        ratio: 1,
        instruction: `紧接前文末尾无缝续写：${focusDirective}。写出具体场景细节、人物潜台词交锋与实质剧情推进，结尾留有强追读张力。`,
      },
    ];
  }

  const count = Math.min(4, Math.max(2, Math.ceil(totalRemaining / 1150)));
  if (count === 2) {
    return [
      {
        title: '续写第 1 段 · 融书基因承接与局势推进',
        ratio: 0.52,
        instruction: `紧接前文末尾无缝续写：${focusDirective}。把当前局面推向更深层的博弈与多轮对话交锋，注意保留后半段爆发空间，不要匆忙收尾。`,
      },
      {
        title: '续写第 2 段 · 高潮兑现与章末悬念',
        ratio: 0.48,
        instruction: `紧接上段结尾无缝续写：紧扣本书拆书/融书爽点机制兑现本段核心回报或反转，交代即时筹码/格局变化，并在最后 200 字落下强悬念章末断章钩。`,
      },
    ];
  }

  return [
    {
      title: '续写第 1 段 · 融书氛围铺压与细节博弈',
      ratio: 0.34,
      instruction: `紧接前文末尾无缝续写：${focusDirective}。放大眼前的危局或信息差，用动作和锋利的短句对话推进，名词前不堆修饰词，暂不揭晓最终底牌。`,
    },
    {
      title: '续写第 2 段 · 融合机制爆发与破局爽点',
      ratio: 0.36,
      instruction: `紧接上段结尾无缝续写：主角顺势动用融书设定中的核心能力/规则漏洞完成破局或反转，把过程细节与各方反应写实写透。`,
    },
    {
      title: '续写第 3 段 · 战果落袋与强悬念断章',
      ratio: 0.3,
      instruction: `紧接上段高潮余波无缝收束：写明主角此番实质收获与背后暗流涌动，自然呼应未回收伏笔，并在最后 200 字给出极具吸引力的下一章钩子。`,
    },
  ];
}
