// 换名流程：每轮生成候选并批量查重，找到 unique 即停；全部失败返回 null，由调用方丢弃该书名。

import type { DeconstructedBook, TitleIdea, TitleReplaceResponse } from '../../shared/types';
import type { IpcHandlerDeps } from './deps';

export function createFindVerifiedUniqueReplacement(
  deps: Pick<IpcHandlerDeps, 'fusion' | 'titleCheck'>,
): (opts: {
  conflictTitle: string;
  premise: string;
  styles: readonly string[];
  sources: readonly DeconstructedBook[];
  avoidTitles: readonly string[];
}) => Promise<TitleReplaceResponse | null> {
  const { fusion, titleCheck } = deps;
  async function findVerifiedUniqueReplacement(opts: {
    conflictTitle: string;
    premise: string;
    styles: readonly string[];
    sources: readonly DeconstructedBook[];
    avoidTitles: readonly string[];
  }): Promise<TitleReplaceResponse | null> {
    const avoidPool = new Set<string>([opts.conflictTitle, ...opts.avoidTitles]);

    for (let salt = 1; salt <= 3; salt += 1) {
      const candidates: readonly TitleIdea[] = fusion.generateReplacementCandidates({
        premise: opts.premise,
        styles: opts.styles,
        sources: opts.sources,
        avoidTitles: Array.from(avoidPool),
        salt,
        count: 6,
      });
      for (const candidate of candidates) {
        avoidPool.add(candidate.title);
      }
      // 每轮批量查重（内部并发），找到 unique 即停
      const reports = await titleCheck.checkTitlesBatch(
        candidates.map((c) => c.title),
        false,
      );
      const idx = reports.findIndex((r) => r.status === 'unique');
      if (idx >= 0) {
        const report = reports[idx];
        return { idea: { ...candidates[idx], uniqueness: report }, report };
      }
    }
    return null;
  }
  return findVerifiedUniqueReplacement;
}
