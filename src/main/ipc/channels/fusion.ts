// IPC 通道：融书推荐、拆书、蓝图与融书生成。

import {
  buildFullBookDirectoryDigest,
  isOfflineSampleCatalog,
  isRealDirectorySource,
} from '../../../shared/directoryDigest';
import { IPC_CHANNELS } from '../../../shared/ipc';
import type { DeconstructedBook, FusionBlueprint, FusionRecommendResponse, TitleIdea } from '../../../shared/types';
import type { IpcHandlerDeps } from '../deps';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { createFindVerifiedUniqueReplacement } from '../titleReplacement';
import { parseDeconstructRequest, parseFusionRecommendRequest, parseFusionRequest } from '../validators/fusion';

/** 离线伪目录不能当作真实章节索引参与融书，剥离后按缺目录处理。 */
export function stripOfflineCatalog(book: DeconstructedBook): DeconstructedBook {
  if (!isOfflineSampleCatalog(book.sourceChapters)) {
    return book;
  }
  const { sourceChapters: _chapters, sourceVolumes: _volumes, sourceChapterCount: _count, ...rest } = book;
  return rest;
}

export function registerFusionChannels(deps: IpcHandlerDeps): void {
  const { storage, fanqie, fusion, titleCheck } = deps;
  const findVerifiedUniqueReplacement = createFindVerifiedUniqueReplacement(deps);
  registerChannel<FusionRecommendResponse>(
    IPC_CHANNELS.FANQIE_RECOMMEND_FUSION,
    async (_event, rawReq) => {
      const req = parseFusionRecommendRequest(rawReq);
      if (!req) {
        return validationError('智能推荐融书参数无效，请先选择一本主书');
      }
      return toSafeResult(async () => {
        const existingBooks = await storage.getDeconstructedBooks();
        const existingIds = new Set(existingBooks.map((b) => b.bookId));
        return fanqie.recommendFusionCompanions(req, existingIds);
      }, 'FANQIE_RECOMMEND_ERROR');
    },
  );

  registerChannel<DeconstructedBook>(IPC_CHANNELS.FUSION_DECONSTRUCT, async (_event, rawReq) => {
    const req = parseDeconstructRequest(rawReq);
    if (!req) {
      return validationError('拆书参数无效，请提供完整的书名与作品元数据');
    }
    return toSafeResult(async () => {
      let enrichedReq = req;
      const canAutoFetchDir =
        (!req.book.sourceChapters || req.book.sourceChapters.length === 0) &&
        (/^\d{5,}$/.test(req.book.bookId.trim()) || req.book.bookId.startsWith('fq-snap-'));
      if (canAutoFetchDir) {
        try {
          const dir = await fanqie.fetchBookDirectory(req.book.bookId, false);
          if (dir.chapters.length > 0 && isRealDirectorySource(dir.source)) {
            const digest = buildFullBookDirectoryDigest({
              book: { title: req.book.title, sampleText: req.book.sampleText },
              directory: dir,
            });
            enrichedReq = {
              ...req,
              book: {
                ...req.book,
                sampleText: digest || req.book.sampleText,
                sourceChapterCount: dir.totalChapters,
                sourceVolumes: [...dir.volumes],
                sourceChapters: dir.chapters.slice(0, 2000).map((ch) => ({
                  order: ch.order,
                  title: ch.title,
                  volumeName: ch.volumeName,
                })),
              },
            };
          }
        } catch {
          // 目录自动拉取失败不阻塞拆书主流程
        }
      }
      const book = await fusion.deconstructBook(enrichedReq);
      await storage.addDeconstructedBook(book);
      return book;
    }, 'FUSION_DECONSTRUCT_ERROR');
  });

  registerChannel<DeconstructedBook[]>(IPC_CHANNELS.FUSION_REMOVE_BOOK, async (_event, rawId) => {
    if (typeof rawId !== 'string' || rawId.trim().length === 0) {
      return validationError('拆书记录 ID 不能为空');
    }
    const id = rawId.trim();
    return toSafeResult(() => storage.removeDeconstructedBook(id), 'FUSION_REMOVE_ERROR');
  });

  registerChannel<DeconstructedBook[]>(IPC_CHANNELS.FUSION_CLEAR_BOOKS, async () =>
    toSafeResult(() => storage.clearDeconstructedBooks(), 'FUSION_CLEAR_BOOKS_ERROR'),
  );

  registerChannel<FusionBlueprint[]>(IPC_CHANNELS.FUSION_REMOVE_BLUEPRINT, async (_event, rawId) => {
    if (typeof rawId !== 'string' || rawId.trim().length === 0) {
      return validationError('融书蓝图 ID 不能为空');
    }
    const id = rawId.trim();
    return toSafeResult(() => storage.removeFusionBlueprint(id), 'FUSION_REMOVE_BLUEPRINT_ERROR');
  });

  registerChannel<FusionBlueprint[]>(IPC_CHANNELS.FUSION_CLEAR_HISTORY, async () =>
    toSafeResult(() => storage.clearFusionHistory(), 'FUSION_CLEAR_HISTORY_ERROR'),
  );

  registerChannel<FusionBlueprint>(IPC_CHANNELS.FUSION_GENERATE, async (_event, rawReq) => {
    const req = parseFusionRequest(rawReq);
    if (!req) {
      return validationError('融书参数无效，请检查参考书目与融合权重设置');
    }
    const booksResult = await toSafeResult(
      () => storage.getDeconstructedBooks(),
      'FUSION_GENERATE_ERROR',
    );
    if (!booksResult.ok) {
      return booksResult;
    }
    const allBooks = booksResult.data;
    if (allBooks.length === 0) {
      return validationError('拆书基因库为空，请先拆解至少一本参考作品后再执行融书');
    }
    if (req.sourceIds.length === 0) {
      return validationError('请先至少勾选一本参考拆书样本后再执行融书');
    }
    // 严格按用户勾选顺序匹配参考书，绝不混入未勾选的旧拆书或默认样本
    const byId = new Map<string, DeconstructedBook>();
    for (const item of allBooks) {
      byId.set(item.id, item);
      byId.set(item.bookId, item);
    }
    const seen = new Set<string>();
    const matched: DeconstructedBook[] = [];
    for (const id of req.sourceIds) {
      const found = byId.get(id);
      if (found && !seen.has(found.id)) {
        seen.add(found.id);
        matched.push(stripOfflineCatalog(found));
      }
    }

    if (matched.length === 0) {
      return validationError('未匹配到已选拆书样本，请重新勾选参考书目后再生成融书蓝图');
    }

    return toSafeResult(async () => {
      // 若开启「整书全章参考」或长篇大纲且主参考书尚未缓存全书章节目录，自动拉取一次完整公开目录并持久化
      const wantsFullCatalog = Boolean(req.fullBookReference) || (req.chapterCount ?? 3) > 10;
      if (wantsFullCatalog && matched.length > 0) {
        const refIdx = req.referenceBookId
          ? Math.max(
              0,
              matched.findIndex(
                (b) => b.id === req.referenceBookId || b.bookId === req.referenceBookId,
              ),
            )
          : 0;
        const primaryRef = matched[refIdx];
        const missingCatalog =
          primaryRef &&
          (!primaryRef.sourceChapters || primaryRef.sourceChapters.length === 0) &&
          (/^\d{5,}$/.test(primaryRef.bookId.trim()) || primaryRef.bookId.startsWith('fq-snap-'));
        if (missingCatalog) {
          try {
            const dir = await fanqie.fetchBookDirectory(primaryRef.bookId, false);
            if (dir.chapters.length > 0 && isRealDirectorySource(dir.source)) {
              const enrichedRef: DeconstructedBook = {
                ...primaryRef,
                sourceChapterCount: dir.totalChapters,
                sourceVolumes: [...dir.volumes],
                sourceChapters: dir.chapters.slice(0, 2000).map((ch) => ({
                  order: ch.order,
                  title: ch.title,
                  volumeName: ch.volumeName,
                })),
              };
              matched[refIdx] = enrichedRef;
              await storage.addDeconstructedBook(enrichedRef);
            }
          } catch {
            // 离线或接口受限时按默认多卷长篇架构继续生成
          }
        }
      }

      const blueprint = await fusion.generateFusion(req, matched);
      // 拆书融书完成后自动执行全网书名查重，遇到重名自动替换并复检，绝不推荐全网重名书名
      const initialReports = await titleCheck.checkTitlesBatch(
        blueprint.recommendedTitles.map((t) => t.title),
        false,
      );
      const localEntries = await storage.getKnownLocalTitles(Boolean(blueprint.sourceDrivenOnly));
      const avoidTitles = new Set<string>([
        ...matched.map((b) => b.title),
        ...blueprint.recommendedTitles.map((t) => t.title),
        ...localEntries.map((e) => e.title),
      ]);
      const verifiedTitles: TitleIdea[] = [];
      for (let i = 0; i < blueprint.recommendedTitles.length; i += 1) {
        const idea = blueprint.recommendedTitles[i];
        const report = initialReports[i];
        const hasLocalLeakOrHighOverlap =
          report?.status === 'similar' &&
          report.similarMatches.some((m) => m.source === 'local' || m.similarity >= 80);
        if (report && (report.status === 'duplicate' || hasLocalLeakOrHighOverlap)) {
          const replaced = await findVerifiedUniqueReplacement({
            conflictTitle: idea.title,
            // 纯拆书模式不带旧项目梗概，但要用蓝图自己的 logline，否则换出来的书名和这本新书无关
            premise: blueprint.sourceDrivenOnly ? blueprint.logline : req.premise,
            styles: req.styles,
            sources: matched,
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
      const verifiedBlueprint: FusionBlueprint = {
        ...blueprint,
        recommendedTitles: verifiedTitles,
      };
      await storage.addFusionBlueprint(verifiedBlueprint);
      return verifiedBlueprint;
    }, 'FUSION_GENERATE_ERROR');
  });
}
