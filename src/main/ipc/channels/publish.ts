// IPC 通道：发布连通性测试、章节发布与打包导出。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { ChapterQualityGateResult, PublishBatchResponse } from '../../../shared/types';
import type { IpcHandlerDeps } from '../deps';
import { handleExportTextFile } from '../fileDialogs';
import { isRecord, isStringArray } from '../guards';
import { registerChannel } from '../registerChannel';
import { redactSensitiveText, toSafeResult, validationError } from '../safeResult';
import { MAX_PUBLISH_BATCH, parsePublishApiConfig, parsePublishBundleExportRequest, parsePublishChapterRequest } from '../validators/publish';

export function registerPublishChannels(deps: IpcHandlerDeps): void {
  const { storage, publish } = deps;
  registerChannel<{ latencyMs: number; target: string; detail: string }>(
    IPC_CHANNELS.PUBLISH_TEST_CONNECTOR,
    async (_event, rawConfig) => {
      const config = parsePublishApiConfig(rawConfig);
      if (!config) {
        return validationError('发布接口配置格式无效');
      }
      return toSafeResult(
        () => publish.testConnector(config),
        'PUBLISH_TEST_ERROR',
        [config.webhookToken, config.wpAppPassword, config.githubToken],
      );
    },
  );

  registerChannel<PublishBatchResponse>(
    IPC_CHANNELS.PUBLISH_CHAPTERS,
    async (_event, rawReq) => {
      const req = parsePublishChapterRequest(rawReq);
      if (!req) {
        const count =
          isRecord(rawReq) && Array.isArray(rawReq.chapterIds) ? rawReq.chapterIds.length : 0;
        if (count > MAX_PUBLISH_BATCH) {
          return validationError(`单次最多批量发布 ${MAX_PUBLISH_BATCH} 章（当前勾选 ${count} 章），请分批勾选`);
        }
        return validationError('一键发布章节请求参数无效');
      }
      let secrets: string[] = [];
      try {
        const settings = await storage.getSettings();
        secrets = [
          settings.publishing?.webhookToken ?? '',
          settings.publishing?.wpAppPassword ?? '',
          settings.publishing?.githubToken ?? '',
        ];
      } catch {
        // 读取脱敏辅助失败不抛出裸异常，交由 toSafeResult 内部收敛
      }
      return toSafeResult(
        () => publish.publishChapters(req),
        'PUBLISH_CHAPTERS_ERROR',
        secrets,
      );
    },
  );

  registerChannel<ChapterQualityGateResult[]>(
    IPC_CHANNELS.PUBLISH_CHECK_QUALITY,
    async (_event, rawIds) => {
      if (!isStringArray(rawIds)) {
        return validationError('待质检章节 ID 列表无效');
      }
      return toSafeResult(
        () => publish.checkChaptersQuality(rawIds),
        'PUBLISH_QUALITY_ERROR',
      );
    },
  );

  registerChannel<{ savedPath: string; exportedCount: number } | null>(
    IPC_CHANNELS.PUBLISH_EXPORT_BUNDLE,
    async (_event, rawReq) => {
      const req = parsePublishBundleExportRequest(rawReq);
      if (!req) {
        return validationError('导出连载发布包参数无效');
      }
      try {
        const bundle = await publish.buildPublishBundle(req);
        const exportRes = await handleExportTextFile({
          defaultFileName: bundle.defaultFileName,
          content: bundle.content,
          extension: bundle.extension,
        });
        if (!exportRes.ok) {
          return exportRes;
        }
        if (!exportRes.data) {
          return { ok: true, data: null };
        }
        return {
          ok: true,
          data: {
            savedPath: exportRes.data.savedPath,
            exportedCount: bundle.count,
          },
        };
      } catch (err: unknown) {
        const rawMessage = err instanceof Error ? err.message : '导出连载发布包失败';
        return {
          ok: false,
          error: { code: 'PUBLISH_EXPORT_ERROR', message: redactSensitiveText(rawMessage) },
        };
      }
    },
  );
}
