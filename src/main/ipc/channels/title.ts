// IPC 通道：选题生成、查重与换名。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { TitleIdea, TitleReplaceResponse, TitleUniquenessReport } from '../../../shared/types';
import type { IpcHandlerDeps } from '../deps';
import { isStringArray } from '../guards';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { createFindVerifiedUniqueReplacement } from '../titleReplacement';
import { parseTitleGenerateRequest, parseTitleReplaceRequest } from '../validators/title';

export function registerTitleChannels(deps: IpcHandlerDeps): void {
  const { storage, fusion, titleCheck } = deps;
  const findVerifiedUniqueReplacement = createFindVerifiedUniqueReplacement(deps);
  registerChannel<TitleIdea[]>(IPC_CHANNELS.TITLE_GENERATE, async (_event, rawReq) => {
    const req = parseTitleGenerateRequest(rawReq);
    if (!req) {
      return validationError('书名生成参数无效，请提供核心设定、关键词或风格标签');
    }
    return toSafeResult(() => fusion.generateTitles(req), 'TITLE_GENERATE_ERROR');
  });

  registerChannel<TitleUniquenessReport[]>(
    IPC_CHANNELS.TITLE_CHECK_UNIQUENESS,
    async (_event, rawTitles, rawForceRefresh) => {
      if (!isStringArray(rawTitles) || rawTitles.length === 0 || rawTitles.length > 20) {
        return validationError('请提供 1–20 个待查重的书名');
      }
      if (rawForceRefresh !== undefined && typeof rawForceRefresh !== 'boolean') {
        return validationError('forceRefresh 参数必须为布尔值');
      }
      return toSafeResult(
        () => titleCheck.checkTitlesBatch(rawTitles, Boolean(rawForceRefresh)),
        'TITLE_CHECK_ERROR',
      );
    },
  );

  registerChannel<TitleReplaceResponse>(
    IPC_CHANNELS.TITLE_REPLACE_DUPLICATE,
    async (_event, rawReq) => {
      const req = parseTitleReplaceRequest(rawReq);
      if (!req) {
        return validationError('替换重名书名参数无效');
      }
      return toSafeResult(async () => {
        const allBooks = await storage.getDeconstructedBooks();
        const idSet = new Set(req.sourceIds ?? []);
        const matchedSources =
          idSet.size > 0
            ? allBooks.filter((b) => idSet.has(b.id) || idSet.has(b.bookId))
            : [];
        const replacement = await findVerifiedUniqueReplacement({
          conflictTitle: req.conflictTitle,
          premise: req.premise ?? '',
          styles: req.styles ?? [],
          sources: matchedSources,
          avoidTitles: req.avoidTitles ?? [],
        });
        if (!replacement) {
          throw new Error('未能生成全网唯一的替代书名，请调整题材关键词后重试');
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
      }, 'TITLE_REPLACE_ERROR');
    },
  );
}
