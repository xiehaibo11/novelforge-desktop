// 全书分阶段动态写作权重引擎（主进程与前端共用纯函数）：
// 解决「开篇高外挂/高钩子好用、中后期不降外挂不提世界观必崩」问题。
import type { FusionWeights, WritingWeightConfig, WritingWeightMode } from './types';

export type WritingStageId = 'opening' | 'mid' | 'late' | 'finale';
export type WritingWeightPresetId = WritingStageId | 'breather';

export interface WritingStageSpec {
  readonly id: WritingStageId;
  readonly label: string;
  readonly rangeLabel: string;
  readonly summary: string;
  readonly weights: FusionWeights;
}

export interface WritingWeightPreset {
  readonly id: WritingWeightPresetId;
  readonly label: string;
  readonly shortLabel: string;
  readonly summary: string;
  readonly weights: FusionWeights;
}

export interface ResolvedWritingWeights {
  readonly chapterNo: number;
  readonly mode: WritingWeightMode;
  readonly stage: WritingStageSpec;
  readonly weights: FusionWeights;
  readonly usingCustomOpening: boolean;
}

export const WRITING_STAGE_CURVE: readonly WritingStageSpec[] = [
  {
    id: 'opening',
    label: '开篇留存期',
    rangeLabel: '第 1–15 章',
    summary: '单点爆破不倒设定墙，快亮金手指与强钩子抓首屏留存',
    weights: {
      worldBuilding: 45,
      goldenFinger: 85,
      pacingAndCoolPoints: 85,
      comedyAndMemes: 80,
    },
  },
  {
    id: 'mid',
    label: '中期展开期',
    rangeLabel: '第 16–60 章',
    summary: '扩地图立势力格局，金手指引入代价与反制，爽点转向破局夺筹码',
    weights: {
      worldBuilding: 70,
      goldenFinger: 65,
      pacingAndCoolPoints: 75,
      comedyAndMemes: 70,
    },
  },
  {
    id: 'late',
    label: '后期大局期',
    rangeLabel: '第 61–150 章',
    summary: '格局升维串联旧伏笔，拒外挂降维秒杀，重身份揭晓与阵营博弈',
    weights: {
      worldBuilding: 85,
      goldenFinger: 50,
      pacingAndCoolPoints: 75,
      comedyAndMemes: 60,
    },
  },
  {
    id: 'finale',
    label: '终局收束期',
    rangeLabel: '第 151 章起',
    summary: '全线收网闭环、宿命对决与代价兑现，严禁乱开新坑或水日常',
    weights: {
      worldBuilding: 90,
      goldenFinger: 45,
      pacingAndCoolPoints: 80,
      comedyAndMemes: 60,
    },
  },
];

export const WRITING_WEIGHT_PRESETS: readonly WritingWeightPreset[] = [
  ...WRITING_STAGE_CURVE.map((stage) => ({
    id: stage.id,
    label: `${stage.label}（${stage.rangeLabel}）`,
    shortLabel:
      stage.id === 'opening'
        ? '开篇冲签'
        : stage.id === 'mid'
          ? '中期博弈'
          : stage.id === 'late'
            ? '后期大局'
            : '终局收网',
    summary: stage.summary,
    weights: stage.weights,
  })),
  {
    id: 'breather',
    label: '慢档蓄力 / 呼吸期',
    shortLabel: '慢档呼吸',
    summary: '连打硬仗后的消化章：清点战果、立人情烟火气与铺下卷伏笔，禁硬塞打脸',
    weights: {
      worldBuilding: 75,
      goldenFinger: 35,
      pacingAndCoolPoints: 45,
      comedyAndMemes: 75,
    },
  },
];

function clampWeight(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(100, Math.max(10, Math.round(value)));
}

export function normalizeFusionWeights(raw: unknown): FusionWeights | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const worldBuilding = clampWeight(r.worldBuilding);
  const goldenFinger = clampWeight(r.goldenFinger);
  const pacingAndCoolPoints = clampWeight(r.pacingAndCoolPoints);
  const comedyAndMemes = clampWeight(r.comedyAndMemes);
  if (
    worldBuilding === null ||
    goldenFinger === null ||
    pacingAndCoolPoints === null ||
    comedyAndMemes === null
  ) {
    return undefined;
  }
  return { worldBuilding, goldenFinger, pacingAndCoolPoints, comedyAndMemes };
}

export function normalizeWritingWeightConfig(raw: unknown): WritingWeightConfig | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const mode: WritingWeightMode = r.mode === 'manual' ? 'manual' : 'auto-stage';
  const weights = normalizeFusionWeights(r.weights);
  if (!weights) return undefined;
  return { mode, weights };
}

export function resolveWritingStage(chapterNo: number): WritingStageSpec {
  const n = Math.max(1, Math.floor(Number.isFinite(chapterNo) ? chapterNo : 1));
  if (n <= 15) return WRITING_STAGE_CURVE[0];
  if (n <= 60) return WRITING_STAGE_CURVE[1];
  if (n <= 150) return WRITING_STAGE_CURVE[2];
  return WRITING_STAGE_CURVE[3];
}

/**
 * 解析当前章节真正生效的四维写作权重：
 * - manual 模式：严格锁定使用作者手动设定的四维权重；
 * - auto-stage 模式（默认）：前 15 章沿用融书/开篇自定义权重（若未设则用开篇曲线），第 16 章起随阶段曲线自动演进。
 */
export function resolveEffectiveWritingWeights(
  chapterNo: number,
  config?: WritingWeightConfig,
): ResolvedWritingWeights {
  const safeChapter = Math.max(1, Math.floor(Number.isFinite(chapterNo) ? chapterNo : 1));
  const stage = resolveWritingStage(safeChapter);
  if (config?.mode === 'manual') {
    return {
      chapterNo: safeChapter,
      mode: 'manual',
      stage,
      weights: { ...config.weights },
      usingCustomOpening: false,
    };
  }
  const usingCustomOpening = safeChapter <= 15 && Boolean(config?.weights);
  return {
    chapterNo: safeChapter,
    mode: 'auto-stage',
    stage,
    weights: usingCustomOpening && config ? { ...config.weights } : { ...stage.weights },
    usingCustomOpening,
  };
}
