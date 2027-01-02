// 项目契约：小说项目、立项请求与融书基因。
import type { FusionWeights } from './fusion';

export type TargetPlatform = 'fanqie' | 'qidian' | 'feilu' | 'custom';

export type WritingWeightMode = 'auto-stage' | 'manual';

export interface WritingWeightConfig {
  /** auto-stage：按章节进度自动随前中后期曲线演进；manual：锁定使用当前手动四维权重 */
  readonly mode: WritingWeightMode;
  readonly weights: FusionWeights;
}

export interface NovelProject {
  id: string;
  title: string;
  subtitle: string;
  premise: string;
  styles: string[];
  targetPlatform: TargetPlatform;
  goldenFinger: string;
  draftText: string;
  /** 立项所用的融书蓝图 ID，用于严格隔离不同书的融书基因与记忆 */
  sourceBlueprintId?: string;
  /** 本书专属关联的拆书源 ID 列表（仅含本次融书勾选的样本） */
  sourceBookIds?: string[];
  /** 立项时固化的本书专属融书基因快照，避免后续再融其他书时串书 */
  fusionDna?: WriterFusionDna;
  /** 本书默认单章目标字数 */
  targetChapterWords?: number;
  /** 本书启用的写作技能模块 ID；未设置时用技能包的默认启用项 */
  writerSkillIds?: string[];
  /** 本书分阶段动态写作权重（自动随章节演进或手动锁定），未设置时默认按章号自动演进 */
  writingWeights?: WritingWeightConfig;
  updatedAt: string;
}

/** 作品补丁；writerSkillIds / writingWeights 传 null 表示恢复默认自动模式 */
export type ProjectPatch = Partial<Omit<NovelProject, 'writerSkillIds' | 'writingWeights'>> & {
  writerSkillIds?: string[] | null;
  writingWeights?: WritingWeightConfig | null;
};

export interface ProjectSummary {
  id: string;
  title: string;
  subtitle: string;
  targetPlatform: TargetPlatform;
  chapterCount: number;
  totalWordCount: number;
  /** 由哪份融书蓝图开的书 */
  sourceBlueprintId?: string;
  updatedAt: string;
}

export interface CreateProjectRequest {
  title: string;
  subtitle?: string;
  premise?: string;
  goldenFinger?: string;
  styles?: string[];
  targetPlatform?: TargetPlatform;
}

export type ContinuationDirection = 'fusion-auto' | 'conflict' | 'comedy' | 'cliffhanger' | 'twist';

export interface WriterFusionDna {
  readonly blueprintId?: string;
  readonly sourceBookIds?: readonly string[];
  readonly sourceTitles: readonly string[];
  readonly worldRule?: string;
  readonly goldenFinger?: string;
  readonly dialogueStyleGuide?: readonly string[];
  readonly fusionTraits: readonly string[];
  readonly pacingGuidance?: readonly string[];
}
