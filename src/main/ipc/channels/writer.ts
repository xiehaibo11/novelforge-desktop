// IPC 通道：写作生成、场景规划、审阅、修订与账本抽取。

import { priorHold } from '../../../shared/chapterIntegrity';
import { IPC_CHANNELS } from '../../../shared/ipc';
import type { ChapterGenerateResponse, ChapterReviewReport, ChapterReviseResponse, ExtractLedgerResponse, NextChapterOutlineResponse, PlanSceneBeatsResponse, WorkspaceState, WriterProgressEvent } from '../../../shared/types';
import { withChapterLock } from '../../services/writer/chapterLock';
import { buildGeneratedChapterPatch } from '../../services/writer/generatedChapterPatch';
import type { IpcHandlerDeps } from '../deps';
import { registerChannel } from '../registerChannel';
import { emitUiEvent } from '../uiEvents';
import { toSafeResult, validationError } from '../safeResult';
import { parseChapterGenerateRequest } from '../validators/writerGenerate';
import { parseExtractLedgerRequest, parseLaunchFromBlueprintRequest, parseNextChapterOutlineRequest } from '../validators/writerPipeline';
import { parseChapterReviewRequest, parseChapterReviseRequest, parsePlanSceneBeatsRequest } from '../validators/writerReview';

export function registerWriterChannels(deps: IpcHandlerDeps): void {
  const { storage, writer } = deps;
  registerChannel<ChapterGenerateResponse>(IPC_CHANNELS.WRITER_GENERATE, async (_event, rawReq) => {
    const req = parseChapterGenerateRequest(rawReq);
    if (!req) {
      return validationError('写作扩写/续写请求参数无效');
    }
    return toSafeResult(() => withChapterLock(req.chapter.id, '写作', async () => {
      const originProjectId = req.projectId ?? (await storage.getActiveProjectId());
      const chapters = await storage.getActiveChapters(originProjectId);
      const original = chapters.find((ch) => ch.id === req.chapter.id);
      if (!original) throw new Error('当前书找不到待写章节，请刷新书库');
      const blocked = priorHold(chapters, original.chapterNo);
      if (blocked) throw new Error(blocked);
      const result = await writer.generateChapterText(req, (progress: WriterProgressEvent) => {
        emitUiEvent(IPC_CHANNELS.WRITER_PROGRESS, { ...progress, projectId: originProjectId });
      }, chapters);
      // 章节可能在生成期间被修改或删除。拒绝冲掉新稿，也不能把保存失败报告为成功。
      const saved = await storage.updateChapter(originProjectId, req.chapter.id, (prevCh) => {
        if (prevCh.content !== original.content) throw new Error('生成期间正文已改变，本次没有覆盖新稿');
        return buildGeneratedChapterPatch(req, result, prevCh);
      });
      if (!saved) throw new Error('生成期间章节已被移除，未写入书库');
      return result;
    }), 'WRITER_GENERATE_ERROR');
  });

  registerChannel<void>(IPC_CHANNELS.WRITER_STOP, async () =>
    toSafeResult(() => writer.stopWriting(), 'WRITER_STOP_ERROR'),
  );

  registerChannel<PlanSceneBeatsResponse>(
    IPC_CHANNELS.WRITER_PLAN_SCENE_BEATS,
    async (_event, rawReq) => {
      const req = parsePlanSceneBeatsRequest(rawReq);
      if (!req) {
        return validationError('拆解本章分场剧本的请求参数无效');
      }
      return toSafeResult(async () => writer.planChapterSceneBeats(req, await storage.getActiveChapters()), 'WRITER_SCENE_BEATS_ERROR');
    },
  );

  registerChannel<ChapterReviewReport>(
    IPC_CHANNELS.WRITER_REVIEW_CHAPTER,
    async (_event, rawReq) => {
      const req = parseChapterReviewRequest(rawReq);
      if (!req) {
        return validationError('主编审稿质检的请求参数无效');
      }
      return toSafeResult(
        async () => writer.reviewChapter(req, await storage.getActiveChapters()),
        'WRITER_REVIEW_ERROR',
      );
    },
  );

  registerChannel<ChapterReviseResponse>(
    IPC_CHANNELS.WRITER_REVISE_CHAPTER,
    async (_event, rawReq) => {
      const req = parseChapterReviseRequest(rawReq);
      if (!req) {
        return validationError('按审稿意见精修正文的请求参数无效');
      }
      return toSafeResult(() => withChapterLock(req.chapter.id, '精修', () => writer.reviseChapterByReview(req)), 'WRITER_REVISE_ERROR');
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
      if (rawProjectId !== undefined && (typeof rawProjectId !== 'string' || !rawProjectId.trim())) {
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
        async () => {
          const chapters = await storage.getActiveChapters();
          const blocked = priorHold(chapters, req.nextChapterNo);
          if (blocked) throw new Error(blocked);
          return writer.generateNextChapterOutline(req, chapters);
        },
        'WRITER_NEXT_OUTLINE_ERROR',
      );
    },
  );
}
