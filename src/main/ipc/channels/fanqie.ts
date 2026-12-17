// IPC 通道：番茄抓取、批量、目录与登录态。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { FanqieAuthSessionStatus, FanqieBatchResponse, FanqieBookDirectoryResponse, FanqieFetchResponse } from '../../../shared/types';
import type { IpcHandlerDeps } from '../deps';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { parseFanqieBatchRequest, parseFanqieFetchRequest } from '../validators/fanqie';

export function registerFanqieChannels(deps: IpcHandlerDeps): void {
  const { fanqie, readerView } = deps;
  registerChannel<FanqieFetchResponse>(
    IPC_CHANNELS.FANQIE_FETCH_RANKING,
    async (_event, rawReq) => {
      const req = parseFanqieFetchRequest(rawReq);
      if (!req) {
        return validationError('番茄榜单请求参数无效');
      }
      return toSafeResult(() => fanqie.fetchRanking(req), 'FANQIE_FETCH_ERROR');
    },
  );

  registerChannel<FanqieBatchResponse>(
    IPC_CHANNELS.FANQIE_BATCH_FETCH,
    async (_event, rawReq) => {
      const req = parseFanqieBatchRequest(rawReq);
      if (!req) {
        return validationError('番茄批量聚合请求参数无效，请至少选择一个榜单或题材分类');
      }
      return toSafeResult(() => fanqie.fetchAllPublicApis(req), 'FANQIE_BATCH_FETCH_ERROR');
    },
  );

  registerChannel<FanqieBookDirectoryResponse>(
    IPC_CHANNELS.FANQIE_FETCH_DIRECTORY,
    async (_event, rawBookId, rawForceRefresh) => {
      if (typeof rawBookId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(rawBookId.trim())) {
        return validationError('无效的书籍 ID，无法查询公开章节目录');
      }
      if (rawForceRefresh !== undefined && typeof rawForceRefresh !== 'boolean') {
        return validationError('forceRefresh 参数必须为布尔值');
      }
      const bookId = rawBookId.trim();
      return toSafeResult(
        () => fanqie.fetchBookDirectory(bookId, Boolean(rawForceRefresh)),
        'FANQIE_DIRECTORY_ERROR',
      );
    },
  );

  registerChannel<FanqieAuthSessionStatus>(IPC_CHANNELS.FANQIE_AUTH_STATUS, async () =>
    toSafeResult(() => readerView.getAuthStatus(), 'FANQIE_AUTH_STATUS_ERROR'),
  );

  registerChannel<FanqieAuthSessionStatus>(IPC_CHANNELS.FANQIE_AUTH_LOGOUT, async () =>
    toSafeResult(async () => {
      fanqie.clearDirectoryCache();
      return readerView.clearAuthSession();
    }, 'FANQIE_AUTH_LOGOUT_ERROR'),
  );
}
