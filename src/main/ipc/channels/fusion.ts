// IPC 通道：融书推荐、拆书、蓝图与融书生成。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { DeconstructedBook, FusionBlueprint, FusionRecommendResponse } from '../../../shared/types';
import { enrichBookFromDirectory } from '../../services/fusion/directoryEnrichment';
import { matchSourceBooksInOrder } from '../../services/fusion/sourceBookMatching';
import { createFindVerifiedUniqueReplacement } from '../../services/fusion/titleReplacement';
import { verifyFusionBlueprintTitles } from '../../services/fusion/verifiedTitles';
import type { IpcHandlerDeps } from '../deps';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { parseDeconstructRequest, parseFusionRecommendRequest, parseFusionRequest } from '../validators/fusion';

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
      // 目录自动拉取失败不阻塞拆书主流程
      const enrichedBook = await enrichBookFromDirectory(fanqie, req.book, { withDigest: true });
      if (enrichedBook) {
        enrichedReq = { ...req, book: enrichedBook };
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
    const matched = matchSourceBooksInOrder(allBooks, req.sourceIds);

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
        const enrichedRef = primaryRef
          ? await enrichBookFromDirectory(fanqie, primaryRef, { withDigest: false })
          : null;
        if (enrichedRef) {
          matched[refIdx] = enrichedRef;
          try {
            await storage.addDeconstructedBook(enrichedRef);
          } catch {
            // 离线或接口受限时按默认多卷长篇架构继续生成
          }
        }
      }

      const blueprint = await fusion.generateFusion(req, matched);
      const verifiedBlueprint = await verifyFusionBlueprintTitles(
        { storage, titleCheck, findVerifiedUniqueReplacement },
        { blueprint, styles: req.styles, sources: matched },
      );
      await storage.addFusionBlueprint(verifiedBlueprint);
      return verifiedBlueprint;
    }, 'FUSION_GENERATE_ERROR');
  });
}
