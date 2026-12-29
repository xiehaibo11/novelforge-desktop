// IPC 通道：书名查重与换名。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { TitleReplaceResponse, TitleUniquenessReport } from '../../../shared/types';
import {
  createFindVerifiedUniqueReplacement,
  replaceDuplicateTitleIdea,
} from '../../services/fusion/titleReplacement';
import type { IpcHandlerDeps } from '../deps';
import { isStringArray } from '../guards';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { parseTitleReplaceRequest } from '../validators/title';

export function registerTitleChannels(deps: IpcHandlerDeps): void {
  const { storage, titleCheck } = deps;
  const findVerifiedUniqueReplacement = createFindVerifiedUniqueReplacement(deps);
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
      return toSafeResult(
        () => replaceDuplicateTitleIdea({ storage, findVerifiedUniqueReplacement }, req),
        'TITLE_REPLACE_ERROR',
      );
    },
  );
}
