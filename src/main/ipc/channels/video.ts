// IPC 通道：ComfyUI 探测、短剧分镜渲染与合成。

import type { OpenDialogOptions } from 'electron';
import { dialog, shell } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { IPC_CHANNELS } from '../../../shared/ipc';
import type { ComfyUiConfig, ComfyUiHealthStatus, DramaEpisode, VideoPipelineProgressEvent } from '../../../shared/types';
import type { IpcHandlerDeps } from '../deps';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { isDramaEpisodePayload, parseDramaComposeRequest, parseDramaOneClickRequest, parseDramaRenderShotRequest, parseDramaStoryboardRequest } from '../validators/drama';
import { parseComfyUiConfig } from '../validators/settings';

export function registerVideoChannels(deps: IpcHandlerDeps): void {
  const { storage, videoDrama, getMainWindow } = deps;
  // ============================================================================
  // AI Short-Drama Video & ComfyUI Workflow IPC Handlers
  // ============================================================================
  const emitVideoProgress = (payload: VideoPipelineProgressEvent): void => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.VIDEO_PROGRESS, payload);
    }
  };

  registerChannel<ComfyUiHealthStatus>(
    IPC_CHANNELS.VIDEO_COMFY_HEALTH,
    async (_event, rawConfig) => {
      let overrideConfig: ComfyUiConfig | undefined;
      if (rawConfig !== undefined) {
        const parsed = parseComfyUiConfig(rawConfig);
        if (!parsed) {
          return validationError('ComfyUI 配置参数无效');
        }
        overrideConfig = parsed;
      }
      return toSafeResult(
        () => videoDrama.checkHealth(overrideConfig),
        'VIDEO_COMFY_HEALTH_ERROR',
        overrideConfig?.authToken ? [overrideConfig.authToken] : undefined,
      );
    },
  );

  registerChannel<DramaEpisode>(
    IPC_CHANNELS.VIDEO_GENERATE_STORYBOARD,
    async (_event, rawReq) => {
      const req = parseDramaStoryboardRequest(rawReq);
      if (!req) {
        return validationError('短剧分镜生成参数无效');
      }
      return toSafeResult(
        () => videoDrama.createStoryboard(req),
        'VIDEO_STORYBOARD_ERROR',
      );
    },
  );

  registerChannel<DramaEpisode[]>(
    IPC_CHANNELS.VIDEO_SAVE_EPISODES,
    async (_event, rawEpisodes, rawProjectId) => {
      if (!Array.isArray(rawEpisodes)) {
        return validationError('短剧分集列表格式无效');
      }
      if (rawProjectId !== undefined && typeof rawProjectId !== 'string') {
        return validationError('项目 ID 格式无效');
      }
      if (!rawEpisodes.every(isDramaEpisodePayload)) {
        return validationError('短剧分集列表包含无效分集结构');
      }
      const targetProjectId =
        typeof rawProjectId === 'string' && rawProjectId.trim().length > 0
          ? rawProjectId.trim()
          : undefined;
      return toSafeResult(
        () => storage.saveDramaEpisodes(rawEpisodes, targetProjectId),
        'VIDEO_SAVE_EPISODES_ERROR',
      );
    },
  );

  registerChannel<DramaEpisode>(
    IPC_CHANNELS.VIDEO_RENDER_SHOT,
    async (_event, rawReq) => {
      const req = parseDramaRenderShotRequest(rawReq);
      if (!req) {
        return validationError('单镜渲染参数无效');
      }
      return toSafeResult(
        () => videoDrama.renderSingleShot(req, emitVideoProgress),
        'VIDEO_RENDER_SHOT_ERROR',
      );
    },
  );

  registerChannel<DramaEpisode>(
    IPC_CHANNELS.VIDEO_COMPOSE_EPISODE,
    async (_event, rawReq) => {
      const req = parseDramaComposeRequest(rawReq);
      if (!req) {
        return validationError('短剧成片合成参数无效');
      }
      return toSafeResult(
        () => videoDrama.composeEpisode(req, emitVideoProgress),
        'VIDEO_COMPOSE_ERROR',
      );
    },
  );

  registerChannel<DramaEpisode>(
    IPC_CHANNELS.VIDEO_RUN_ONE_CLICK,
    async (_event, rawReq) => {
      const req = parseDramaOneClickRequest(rawReq);
      if (!req) {
        return validationError('一键短剧工作流参数无效');
      }
      return toSafeResult(
        () => videoDrama.runOneClickWorkflow(req, emitVideoProgress),
        'VIDEO_ONE_CLICK_ERROR',
      );
    },
  );

  registerChannel<{ cancelled: boolean }>(IPC_CHANNELS.VIDEO_CANCEL_JOB, async () =>
    toSafeResult(() => videoDrama.cancelActiveJob(), 'VIDEO_CANCEL_ERROR'),
  );

  registerChannel<string>(
    IPC_CHANNELS.VIDEO_OPEN_OUTPUT_DIR,
    async (_event, rawDirPath) =>
      toSafeResult(async () => {
        const rootDir = path.resolve(videoDrama.getVideoStudioRootDir());
        await fs.mkdir(rootDir, { recursive: true });
        let targetDir = rootDir;
        if (typeof rawDirPath === 'string' && rawDirPath.trim().length > 0) {
          const resolved = path.resolve(rawDirPath.trim());
          if (resolved === rootDir || resolved.startsWith(`${rootDir}${path.sep}`)) {
            targetDir = resolved;
          }
        }
        const err = await shell.openPath(targetDir);
        if (err) {
          throw new Error(`无法打开短剧输出目录：${err}`);
        }
        return targetDir;
      }, 'VIDEO_OPEN_DIR_ERROR'),
  );

  registerChannel<{ fileName: string; content: string } | null>(
    IPC_CHANNELS.VIDEO_IMPORT_WORKFLOW_JSON,
    async () =>
      toSafeResult(async () => {
        const win = getMainWindow();
        const opts: OpenDialogOptions = {
          title: '导入 ComfyUI 工作流 JSON（Save API Format）',
          properties: ['openFile'],
          filters: [{ name: 'ComfyUI Workflow JSON', extensions: ['json'] }],
        };
        const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
        if (res.canceled || res.filePaths.length === 0) {
          return null;
        }
        const filePath = res.filePaths[0];
        const stat = await fs.stat(filePath);
        if (stat.size > 5 * 1024 * 1024) {
          throw new Error('工作流 JSON 文件过大（上限 5MB）');
        }
        const content = await fs.readFile(filePath, 'utf8');
        return { fileName: path.basename(filePath), content };
      }, 'VIDEO_IMPORT_WORKFLOW_ERROR'),
  );

  registerChannel<{ launched: boolean; path?: string; message: string }>(
    IPC_CHANNELS.VIDEO_LAUNCH_LOCAL_COMFY,
    async () =>
      toSafeResult(async () => {
        const found = await videoDrama.detectLocalComfyInstall();
        if (!found) {
          return {
            launched: false,
            message:
              '本机尚未检测到已安装的 ComfyUI（未在 /Applications/ComfyUI.app 或 ~/ComfyUI 找到），请先下载 Mac 官方桌面版或填写云端 ComfyUI 地址。',
          };
        }
        if (found.endsWith('.app')) {
          const err = await shell.openPath(found);
          if (err) {
            throw new Error(`启动 ComfyUI 失败：${err}`);
          }
          return {
            launched: true,
            path: found,
            message: `正在启动 ${found}，等待 5–10 秒服务就绪后点击「刷新探测」即可自动连接（默认端口 8000 / 8188）。`,
          };
        }
        const folder = path.dirname(found);
        await shell.openPath(folder);
        return {
          launched: false,
          path: folder,
          message: `已打开本地 ComfyUI 目录（${folder}），请在终端运行 python main.py 后点击「刷新探测」。`,
        };
      }, 'VIDEO_LAUNCH_LOCAL_COMFY_ERROR'),
  );
}
