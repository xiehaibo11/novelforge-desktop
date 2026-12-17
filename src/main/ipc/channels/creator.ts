// IPC 通道：创作者门户嵌入视图与登录态。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { CreatorPortalAuthStatus } from '../../../shared/types';
import { CREATOR_PLATFORM_IDS } from '../allowlists';
import type { IpcHandlerDeps } from '../deps';
import { isOneOf } from '../guards';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { parseOpenCreatorPortalRequest } from '../validators/creator';
import { parseReaderBounds } from '../validators/reader';

export function registerCreatorChannels(deps: IpcHandlerDeps): void {
  const { creatorPortal, getMainWindow } = deps;
  registerChannel<string>(IPC_CHANNELS.CREATOR_PORTAL_OPEN, async (_event, rawReq) => {
    const req = parseOpenCreatorPortalRequest(rawReq);
    if (!req) {
      return validationError('创作者后台参数无效');
    }
    const win = getMainWindow();
    if (!win || win.isDestroyed()) {
      return validationError('主窗口尚未就绪，无法打开创作者后台');
    }
    return toSafeResult(
      () => creatorPortal.open(win, req.platform, req.bounds, req.url),
      'CREATOR_PORTAL_OPEN_ERROR',
    );
  });

  registerChannel<void>(IPC_CHANNELS.CREATOR_PORTAL_RESIZE, async (_event, rawBounds) => {
    const bounds = parseReaderBounds(rawBounds);
    if (!bounds) {
      return validationError('创作者后台视图尺寸无效');
    }
    const win = getMainWindow();
    if (!win || win.isDestroyed()) {
      return { ok: true, data: undefined };
    }
    return toSafeResult(() => creatorPortal.resize(win, bounds), 'CREATOR_PORTAL_RESIZE_ERROR');
  });

  registerChannel<void>(IPC_CHANNELS.CREATOR_PORTAL_RELOAD, async () =>
    toSafeResult(() => creatorPortal.reload(), 'CREATOR_PORTAL_RELOAD_ERROR'),
  );

  registerChannel<void>(IPC_CHANNELS.CREATOR_PORTAL_CLOSE, async () =>
    toSafeResult(() => creatorPortal.close(), 'CREATOR_PORTAL_CLOSE_ERROR'),
  );

  registerChannel<CreatorPortalAuthStatus>(
    IPC_CHANNELS.CREATOR_PORTAL_AUTH_STATUS,
    async (_event, rawPlatform) => {
      if (!isOneOf(rawPlatform, CREATOR_PLATFORM_IDS)) {
        return validationError('不支持的创作者平台');
      }
      return toSafeResult(
        () => creatorPortal.getAuthStatus(rawPlatform),
        'CREATOR_PORTAL_AUTH_ERROR',
      );
    },
  );

  registerChannel<CreatorPortalAuthStatus[]>(
    IPC_CHANNELS.CREATOR_PORTAL_ALL_AUTH_STATUS,
    async () =>
      toSafeResult(() => creatorPortal.getAllAuthStatuses(), 'CREATOR_PORTAL_ALL_AUTH_ERROR'),
  );

  registerChannel<CreatorPortalAuthStatus>(
    IPC_CHANNELS.CREATOR_PORTAL_LOGOUT,
    async (_event, rawPlatform) => {
      if (!isOneOf(rawPlatform, CREATOR_PLATFORM_IDS)) {
        return validationError('不支持的创作者平台');
      }
      return toSafeResult(
        () => creatorPortal.logout(rawPlatform),
        'CREATOR_PORTAL_LOGOUT_ERROR',
      );
    },
  );
}
