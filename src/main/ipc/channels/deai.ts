// IPC 通道：去 AI 味检测与改写。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { AiDetectionReport, DeAiResult } from '../../../shared/types';
import type { IpcHandlerDeps } from '../deps';
import { isStringArray } from '../guards';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { parseDeAiOptions } from '../validators/deai';

export function registerDeAiChannels(deps: IpcHandlerDeps): void {
  const { deAi } = deps;
  registerChannel<AiDetectionReport>(
    IPC_CHANNELS.DEAI_DETECT,
    async (_event, rawText, rawCustomCliches) => {
      if (typeof rawText !== 'string' || rawText.trim().length === 0) {
        return validationError('请输入待检测的小说正文');
      }
      if (rawCustomCliches !== undefined && !isStringArray(rawCustomCliches)) {
        return validationError('自定义违禁词列表格式无效');
      }
      return toSafeResult(
        () => deAi.detectAiFlavor(rawText, rawCustomCliches),
        'DEAI_DETECT_ERROR',
      );
    },
  );

  registerChannel<DeAiResult>(
    IPC_CHANNELS.DEAI_REWRITE,
    async (_event, rawText, rawOptions) => {
      if (typeof rawText !== 'string' || rawText.trim().length === 0) {
        return validationError('请输入待去 AI 味改写的小说正文');
      }
      const options = parseDeAiOptions(rawOptions);
      if (!options) {
        return validationError('去 AI 味改写配置无效');
      }
      return toSafeResult(() => deAi.rewriteDeAi(rawText, options), 'DEAI_REWRITE_ERROR');
    },
  );
}
