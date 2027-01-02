// 换名流程：每轮生成候选并批量查重，找到 unique 即停；全部失败返回 null，由调用方丢弃该书名。
// 重名蓝图书名替换：按蓝图与来源书选取语境，换名后同步回写蓝图。

import type {
  DeconstructedBook,
  FusionBlueprint,
  TitleIdea,
  TitleReplaceRequest,
  TitleReplaceResponse,
  TitleUniquenessReport,
} from '../../../shared/types';
import { titleDeepVerdict } from '../../../shared/titleVerdict';

export interface ReplacementFusionPort {
  generateReplacementCandidates(opts: {
    premise: string;
    blueprint?: FusionBlueprint;
    styles: readonly string[];
    sources: readonly DeconstructedBook[];
    avoidTitles: readonly string[];
    salt?: number;
    count?: number;
  }): readonly TitleIdea[];
  generateAiReplacementCandidates?(opts: {
    premise: string;
    blueprint?: FusionBlueprint;
    styles: readonly string[];
    sources: readonly DeconstructedBook[];
    avoidTitles: readonly string[];
    salt?: number;
    count?: number;
  }): Promise<readonly TitleIdea[] | null>;
}

export interface TitleCheckPort {
  checkTitlesBatch(rawTitles: readonly string[], forceRefresh?: boolean): Promise<TitleUniquenessReport[]>;
}

export interface FindReplacementOptions {
  blueprint?: FusionBlueprint;
  conflictTitle: string;
  premise: string;
  styles: readonly string[];
  sources: readonly DeconstructedBook[];
  avoidTitles: readonly string[];
}

export type FindVerifiedUniqueReplacement = (opts: FindReplacementOptions) => Promise<TitleReplaceResponse | null>;

export interface TitleReplacementPorts {
  readonly fusion: ReplacementFusionPort;
  readonly titleCheck: TitleCheckPort;
}

export function createFindVerifiedUniqueReplacement(ports: TitleReplacementPorts): FindVerifiedUniqueReplacement {
  const { fusion, titleCheck } = ports;
  async function findVerifiedUniqueReplacement(opts: FindReplacementOptions): Promise<TitleReplaceResponse | null> {
    const avoidPool = new Set<string>([opts.conflictTitle, ...opts.avoidTitles]);

    for (let salt = 1; salt <= 3; salt += 1) {
      const reqOpts = {
        premise: opts.premise,
        blueprint: opts.blueprint,
        styles: opts.styles,
        sources: opts.sources,
        avoidTitles: Array.from(avoidPool),
        salt,
        count: 6,
      };
      const aiCandidates =
        salt === 1 && fusion.generateAiReplacementCandidates
          ? await fusion.generateAiReplacementCandidates(reqOpts)
          : null;
      const candidates: readonly TitleIdea[] =
        aiCandidates && aiCandidates.length > 0
          ? aiCandidates
          : fusion.generateReplacementCandidates(reqOpts);
      if (!candidates.length) return null;
      for (const candidate of candidates) {
        avoidPool.add(candidate.title);
      }
      // 每轮批量查重（内部并发），找到 unique 即停
      const reports = await titleCheck.checkTitlesBatch(
        candidates.map((c) => c.title),
        false,
      );
      const idx = reports.findIndex((r) => r.status === 'unique' && !titleDeepVerdict(r).blocked);
      if (idx >= 0) {
        const report = reports[idx];
        return { idea: { ...candidates[idx], uniqueness: report }, report };
      }
    }
    return null;
  }
  return findVerifiedUniqueReplacement;
}

export interface TitleReplaceStoragePort {
  getFusionBlueprint(id: string): Promise<FusionBlueprint | undefined>;
  getDeconstructedBooks(): Promise<DeconstructedBook[]>;
  replaceBlueprintTitleIdea(
    blueprintId: string,
    targetIdeaId: string,
    nextIdea: TitleIdea,
  ): Promise<FusionBlueprint | null>;
}

export async function replaceDuplicateTitleIdea(
  ports: {
    readonly storage: TitleReplaceStoragePort;
    readonly findVerifiedUniqueReplacement: FindVerifiedUniqueReplacement;
  },
  req: TitleReplaceRequest,
): Promise<TitleReplaceResponse> {
  const { storage, findVerifiedUniqueReplacement } = ports;
  const blueprint = req.blueprintId ? await storage.getFusionBlueprint(req.blueprintId) : undefined;
  if (req.blueprintId && !blueprint) throw new Error('找不到原蓝图，请重新选择作品');
  const allBooks = await storage.getDeconstructedBooks();
  const idSet = new Set(blueprint?.sourceBookIds ?? req.sourceIds ?? []);
  const matchedSources =
    idSet.size > 0
      ? allBooks.filter((b) => idSet.has(b.id) || idSet.has(b.bookId))
      : [];
  const replacement = await findVerifiedUniqueReplacement({
    blueprint,
    conflictTitle: req.conflictTitle,
    premise: req.premise ?? '',
    styles: req.styles ?? [],
    sources: matchedSources,
    avoidTitles: [...(req.avoidTitles ?? []), ...(blueprint?.recommendedTitles.map((t) => t.title) ?? [])],
  });
  if (!replacement) {
    throw new Error('暂无更多符合本书剧情且通过查重的短书名，请手动拟名或补充蓝图设定');
  }
  if (req.blueprintId && req.titleIdeaId) {
    const syncedIdea: TitleIdea = {
      ...replacement.idea,
      id: req.titleIdeaId,
    };
    await storage.replaceBlueprintTitleIdea(req.blueprintId, req.titleIdeaId, syncedIdea);
    return { idea: syncedIdea, report: replacement.report };
  }
  return replacement;
}
