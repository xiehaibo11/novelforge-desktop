// IPC 通道：写作生成、场景规划、审阅、修订与账本抽取。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { ChapterAiSummary, ChapterGenerateResponse, ChapterReviewReport, ChapterReviseResponse, ExtractLedgerResponse, NextChapterOutlineResponse, PlanSceneBeatsResponse, WorkspaceState, WriterProgressEvent } from '../../../shared/types';
import type { IpcHandlerDeps } from '../deps';
import { isStringArray } from '../guards';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { parseChapterGenerateRequest } from '../validators/writerGenerate';
import { parseExtractLedgerRequest, parseLaunchFromBlueprintRequest, parseNextChapterOutlineRequest } from '../validators/writerPipeline';
import { parseChapterReviewRequest, parseChapterReviseRequest, parsePlanSceneBeatsRequest } from '../validators/writerReview';

export function registerWriterChannels(deps: IpcHandlerDeps): void {
  const { storage, writer } = deps;
  registerChannel<ChapterGenerateResponse>(IPC_CHANNELS.WRITER_GENERATE, async (event, rawReq) => {
    const req = parseChapterGenerateRequest(rawReq);
    if (!req) {
      return validationError('写作扩写/续写请求参数无效');
    }
    return toSafeResult(async () => {
      const originProjectId = req.projectId ?? (await storage.getActiveProjectId());
      const result = await writer.generateChapterText(req, (progress: WriterProgressEvent) => {
        if (!event.sender.isDestroyed()) {
          event.sender.send(IPC_CHANNELS.WRITER_PROGRESS, {
            ...progress,
            projectId: originProjectId,
          });
        }
      });
      // 主进程兜底自动落盘：严格按发起任务时的 originProjectId 写入，避免中途切换项目导致串写
      try {
        await storage.updateChapter(originProjectId, req.chapter.id, (prevCh) => {
          const nextContent =
            req.mode === 'continue' && req.chapter.content.trim().length > 0
              ? `${req.chapter.content.trimEnd()}\n\n${result.text}`
              : result.text;
          const nextBeats =
            result.generatedSceneBeats && result.generatedSceneBeats.length > 0
              ? result.generatedSceneBeats
              : req.sceneBeats && req.sceneBeats.length > 0
                ? req.sceneBeats
                : prevCh.sceneBeats;
          return {
            title: req.chapter.title.trim() || prevCh.title,
            outlineHook: req.chapter.outlineHook,
            outlineConflict: req.chapter.outlineConflict,
            outlinePayoff: req.chapter.outlinePayoff,
            memeLine: req.chapter.memeLine,
            content: nextContent,
            status: prevCh.status === 'outline' ? ('draft' as const) : prevCh.status,
            ...(nextBeats && nextBeats.length > 0 ? { sceneBeats: nextBeats } : {}),
            updatedAt: new Date().toISOString(),
          };
        });
      } catch {
        // Best-effort main-process durability net
      }
      return result;
    }, 'WRITER_GENERATE_ERROR');
  });

  registerChannel<PlanSceneBeatsResponse>(
    IPC_CHANNELS.WRITER_PLAN_SCENE_BEATS,
    async (_event, rawReq) => {
      const req = parsePlanSceneBeatsRequest(rawReq);
      if (!req) {
        return validationError('拆解本章分场剧本的请求参数无效');
      }
      return toSafeResult(() => writer.planChapterSceneBeats(req), 'WRITER_SCENE_BEATS_ERROR');
    },
  );

  registerChannel<ChapterReviewReport>(
    IPC_CHANNELS.WRITER_REVIEW_CHAPTER,
    async (_event, rawReq) => {
      const req = parseChapterReviewRequest(rawReq);
      if (!req) {
        return validationError('主编审稿质检的请求参数无效');
      }
      return toSafeResult(() => writer.reviewChapter(req), 'WRITER_REVIEW_ERROR');
    },
  );

  registerChannel<ChapterReviseResponse>(
    IPC_CHANNELS.WRITER_REVISE_CHAPTER,
    async (_event, rawReq) => {
      const req = parseChapterReviseRequest(rawReq);
      if (!req) {
        return validationError('按审稿意见精修正文的请求参数无效');
      }
      return toSafeResult(() => writer.reviseChapterByReview(req), 'WRITER_REVISE_ERROR');
    },
  );

  registerChannel<ExtractLedgerResponse>(
    IPC_CHANNELS.WRITER_EXTRACT_LEDGER,
    async (_event, rawReq) => {
      const req = parseExtractLedgerRequest(rawReq);
      if (!req) {
        return validationError('同步抽取章节记忆账本的请求参数无效');
      }
      return toSafeResult(() => writer.extractChapterLedger(req), 'WRITER_EXTRACT_LEDGER_ERROR');
    },
  );

  registerChannel<WorkspaceState>(
    IPC_CHANNELS.WRITER_LAUNCH_FROM_BLUEPRINT,
    async (_event, rawReq) => {
      const req = parseLaunchFromBlueprintRequest(rawReq);
      if (!req) {
        return validationError('从融书蓝图立项开写的参数无效');
      }
      return toSafeResult(
        () => storage.launchFromBlueprint(req),
        'WRITER_LAUNCH_BLUEPRINT_ERROR',
      );
    },
  );

  registerChannel<WorkspaceState>(
    IPC_CHANNELS.WRITER_RESET_PROJECT_MEMORY,
    async (_event, rawProjectId) => {
      if (rawProjectId !== undefined && typeof rawProjectId !== 'string') {
        return validationError('项目 ID 格式无效');
      }
      const targetProjectId =
        typeof rawProjectId === 'string' && rawProjectId.trim().length > 0
          ? rawProjectId.trim()
          : undefined;
      return toSafeResult(
        () => storage.resetProjectMemory(targetProjectId),
        'WRITER_RESET_MEMORY_ERROR',
      );
    },
  );

  registerChannel<NextChapterOutlineResponse>(
    IPC_CHANNELS.WRITER_GENERATE_NEXT_OUTLINE,
    async (_event, rawReq) => {
      const req = parseNextChapterOutlineRequest(rawReq);
      if (!req) {
        return validationError('生成下一章细纲的请求参数无效');
      }
      return toSafeResult(
        () => writer.generateNextChapterOutline(req),
        'WRITER_NEXT_OUTLINE_ERROR',
      );
    },
  );

  registerChannel<ChapterAiSummary[]>(
    IPC_CHANNELS.WRITER_SCAN_BOOK_AI,
    async (_event, rawCustomCliches) => {
      if (rawCustomCliches !== undefined && !isStringArray(rawCustomCliches)) {
        return validationError('自定义违禁词列表格式无效');
      }
      return toSafeResult(async () => {
        const chapters = await storage.getActiveChapters();
        return writer.scanBookAiHealth(chapters, rawCustomCliches);
      }, 'WRITER_SCAN_ERROR');
    },
  );
}
