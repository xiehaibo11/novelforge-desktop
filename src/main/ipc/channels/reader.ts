// IPC 通道：番茄阅读器嵌入视图。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { IpcHandlerDeps } from '../deps';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { parseOpenReaderRequest, parseReaderBounds } from '../validators/reader';

export function registerReaderChannels(deps: IpcHandlerDeps): void {
  const { readerView } = deps;
  registerChannel<string>(IPC_CHANNELS.READER_OPEN, async (_event, rawReq) => {
    const req = parseOpenReaderRequest(rawReq);
    if (!req) {
      return validationError('内嵌阅读器参数无效');
    }
    return toSafeResult(
      () => readerView.open(req.url, req.bounds),
      'READER_OPEN_ERROR',
    );
  });

  registerChannel<void>(IPC_CHANNELS.READER_RESIZE, async (_event, rawBounds) => {
    const bounds = parseReaderBounds(rawBounds);
    if (!bounds) {
      return validationError('阅读器视图尺寸无效');
    }
    return toSafeResult(() => readerView.resize(bounds), 'READER_RESIZE_ERROR');
  });

  registerChannel<void>(IPC_CHANNELS.READER_RELOAD, async () =>
    toSafeResult(() => readerView.reload(), 'READER_RELOAD_ERROR'),
  );

  registerChannel<void>(IPC_CHANNELS.READER_CLOSE, async () =>
    toSafeResult(() => readerView.close(), 'READER_CLOSE_ERROR'),
  );
}
