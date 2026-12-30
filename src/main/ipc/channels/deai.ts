// IPC 通道：去 AI 味检测与改写。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { AiDetectionReport, ChapterItem, ChapterPolishResult, DeAiResult } from '../../../shared/types';
import { polishChapter, swapPolishedChapter } from '../../services/deAi/polishChapter';
import { withChapterLock } from '../../services/writer/chapterLock';
import type { IpcHandlerDeps } from '../deps';
import { isStringArray } from '../guards';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { parseDeAiOptions } from '../validators/deai';

export function registerDeAiChannels(deps: IpcHandlerDeps): void {
  const { deAi, storage } = deps;
  registerChannel<AiDetectionReport>(
    IPC_CHANNELS.DEAI_DETECT,
    async (_event, rawText, rawCustomCliches, rawChapterId) => {
      if (typeof rawText !== 'string' || rawText.trim().length === 0) {
        return validationError('请输入待检测的小说正文');
      }
      if (rawCustomCliches !== undefined && !isStringArray(rawCustomCliches)) {
        return validationError('自定义违禁词列表格式无效');
      }
      if (rawChapterId !== undefined && typeof rawChapterId !== 'string') {
        return validationError('章节 ID 格式无效');
      }
      return toSafeResult(async () => {
        // 检测要十几秒，期间可能换书，先记下是哪本书的章节
        const projectId = await storage.getActiveProjectId();
        const report = await deAi.detectAiFlavor(rawText, rawCustomCliches);
        if (rawChapterId) {
          await storage.updateChapter(projectId, rawChapterId, (prev) =>
            prev.content === rawText ? { aiScore: report.overallScore } : {},
          );
        }
        return report;
      }, 'DEAI_DETECT_ERROR');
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

  registerChannel<ChapterPolishResult>(IPC_CHANNELS.DEAI_POLISH_CHAPTER, async (_event, rawProjectId, rawChapterId) => {
    if (typeof rawProjectId !== 'string' || typeof rawChapterId !== 'string') {
      return validationError('精修章节的参数无效');
    }
    return toSafeResult(
      () => withChapterLock(rawChapterId, '精修', () => polishChapter(storage, deAi, rawProjectId, rawChapterId)),
      'DEAI_POLISH_ERROR',
    );
  });

  registerChannel<ChapterItem>(IPC_CHANNELS.DEAI_SWAP_POLISHED, async (_event, rawProjectId, rawChapterId) => {
    if (typeof rawProjectId !== 'string' || typeof rawChapterId !== 'string') {
      return validationError('切换章节版本的参数无效');
    }
    return toSafeResult(
      () => withChapterLock(rawChapterId, '换版本', () => swapPolishedChapter(storage, rawProjectId, rawChapterId)),
      'DEAI_SWAP_ERROR',
    );
  });
}
