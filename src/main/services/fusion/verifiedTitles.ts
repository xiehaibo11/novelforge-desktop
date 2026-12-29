// 融书书名全网查重：重名或相似的推荐书名换名复检，找不到唯一候选则丢弃，绝不写入重名书名。

import type { DeconstructedBook, FusionBlueprint, TitleIdea } from '../../../shared/types';
import type { FindVerifiedUniqueReplacement, TitleCheckPort } from './titleReplacement';

export interface LocalTitlesPort {
  getKnownLocalTitles(includeActiveProject?: boolean): Promise<ReadonlyArray<{ readonly title: string }>>;
}

export interface VerifyFusionTitlesPorts {
  readonly storage: LocalTitlesPort;
  readonly titleCheck: TitleCheckPort;
  readonly findVerifiedUniqueReplacement: FindVerifiedUniqueReplacement;
}

export async function verifyFusionBlueprintTitles(
  ports: VerifyFusionTitlesPorts,
  input: {
    readonly blueprint: FusionBlueprint;
    readonly styles: readonly string[];
    readonly sources: readonly DeconstructedBook[];
  },
): Promise<FusionBlueprint> {
  const { storage, titleCheck, findVerifiedUniqueReplacement } = ports;
  const { blueprint, styles, sources } = input;
  // 拆书融书完成后自动执行全网书名查重，遇到重名自动替换并复检，绝不推荐全网重名书名
  const initialReports = await titleCheck.checkTitlesBatch(
    blueprint.recommendedTitles.map((t) => t.title),
    false,
  );
  const localEntries = await storage.getKnownLocalTitles(Boolean(blueprint.sourceDrivenOnly));
  const avoidTitles = new Set<string>([
    ...sources.map((b) => b.title),
    ...blueprint.recommendedTitles.map((t) => t.title),
    ...localEntries.map((e) => e.title),
  ]);
  const verifiedTitles: TitleIdea[] = [];
  for (let i = 0; i < blueprint.recommendedTitles.length; i += 1) {
    const idea = blueprint.recommendedTitles[i];
    const report = initialReports[i];
    if (report && (report.status === 'duplicate' || report.status === 'similar')) {
      const replaced = await findVerifiedUniqueReplacement({
        conflictTitle: idea.title,
        blueprint,
        premise: blueprint.logline,
        styles,
        sources,
        avoidTitles: Array.from(avoidTitles),
      });
      // 找不到全网唯一候选时丢弃该书名，绝不把重名书名写入蓝图
      if (replaced) {
        avoidTitles.add(replaced.idea.title);
        verifiedTitles.push({
          ...replaced.idea,
          id: idea.id,
          uniqueness: replaced.report,
        });
      }
    } else {
      verifiedTitles.push({
        ...idea,
        ...(report ? { uniqueness: report } : {}),
      });
    }
  }
  return {
    ...blueprint,
    recommendedTitles: verifiedTitles,
  };
}
