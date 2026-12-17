import type {
  DramaEpisode,
  DramaOneClickRequest,
  DramaShot,
  VideoPipelineProgressEvent,
} from '../../../shared/types';
import type { VideoDramaContext } from './context';
import { composeEpisode } from './composeEpisode';
import { findExecutable } from './ffmpegTools';
import { renderSingleShotInternal } from './shotRender';
import { createStoryboard, getComfyConfig } from './studioOps';

/**
 * 端到端「一键生成短剧全流程」：
 * 1. AI/本地剧本拆镜 -> 2. 逐镜调用 ComfyUI 工作流（或本地预览引擎）出图/出视频 -> 3. 配音+字幕+FFmpeg 合成 MP4 成片。
 */
export async function runOneClickWorkflow(
  ctx: VideoDramaContext,
  req: DramaOneClickRequest,
  onProgress?: (event: VideoPipelineProgressEvent) => void,
): Promise<DramaEpisode> {
  const controller = new AbortController();
  ctx.activeJob.controller = controller;

  try {
    // 合成依赖 ffmpeg，缺失时在渲染任何镜头之前就报错，避免白跑全部镜头
    if (!(await findExecutable('ffmpeg'))) {
      throw new Error('未检测到本地 FFmpeg（请运行 brew install ffmpeg 后重试一键出片）');
    }
    const config = await getComfyConfig(ctx);
    let episode: DramaEpisode | undefined;

    if (req.episodeId) {
      const existing = await ctx.storage.getDramaEpisodes();
      episode = existing.find((ep) => ep.id === req.episodeId);
    }

    if (!episode) {
      onProgress?.({
        episodeId: 'pending',
        stage: 'storyboard',
        totalShots: req.shotCount ?? 6,
        percent: 6,
        message: req.useLlm
          ? '步骤 1/3：大模型正在将小说章节改编为爆款短剧分镜与角色视觉圣经…'
          : '步骤 1/3：正在将小说章节拆解为高完播短剧分镜脚本…',
      });
      episode = await createStoryboard(ctx, {
        chapterId: req.chapterId,
        customTitle: req.customTitle,
        customScript: req.customScript,
        shotCount: req.shotCount,
        aspectRatio: req.aspectRatio,
        visualStyle: req.visualStyle,
        useLlm: req.useLlm,
      });
    }

    const workingEpisode: DramaEpisode = {
      ...episode,
      renderEngine: req.engine,
    };
    const totalShots = workingEpisode.shots.length;
    const renderedShots: DramaShot[] = [...workingEpisode.shots];

    // Step 2: Render all shots (skip shots already rendered unless error/pending)
    for (let i = 0; i < totalShots; i += 1) {
      if (controller.signal.aborted) {
        throw new Error('任务已取消');
      }
      const shot = renderedShots[i];
      // 失败重跑时跳过已成功渲染且素材仍在的镜头
      if (shot.status === 'done' && shot.mediaPath) {
        continue;
      }
      const basePercent = 12 + Math.round((i / totalShots) * 58);

      onProgress?.({
        episodeId: workingEpisode.id,
        stage: 'render',
        shotNo: shot.shotNo,
        totalShots,
        percent: basePercent,
        message:
          req.engine === 'comfyui'
            ? `步骤 2/3：正在通过 ComfyUI 渲染第 ${shot.shotNo}/${totalShots} 镜（${shot.title}）…`
            : `步骤 2/3：正在生成第 ${shot.shotNo}/${totalShots} 镜电影故事板画面…`,
      });

      try {
        const updatedShot = await renderSingleShotInternal(ctx, {
          episode: workingEpisode,
          shot,
          engine: req.engine,
          config,
          signal: controller.signal,
          onStatus: (text) => {
            onProgress?.({
              episodeId: workingEpisode.id,
              stage: 'render',
              shotNo: shot.shotNo,
              totalShots,
              percent: basePercent + 3,
              message: `第 ${shot.shotNo}/${totalShots} 镜：${text}`,
            });
          },
        });
        renderedShots[i] = updatedShot;
        const midEpisode: DramaEpisode = {
          ...workingEpisode,
          shots: [...renderedShots],
          updatedAt: new Date().toISOString(),
        };
        await ctx.storage.upsertDramaEpisode(midEpisode);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '镜头渲染失败';
        renderedShots[i] = { ...shot, status: 'error', errorMessage: msg };
        await ctx.storage.upsertDramaEpisode({
          ...workingEpisode,
          shots: [...renderedShots],
          updatedAt: new Date().toISOString(),
        });
        throw new Error(`第 ${shot.shotNo} 镜渲染失败：${msg}`);
      }
    }

    // Step 3: Compose final MP4 + TTS + SRT + Jianying pack
    onProgress?.({
      episodeId: workingEpisode.id,
      stage: 'compose',
      totalShots,
      percent: 74,
      message: '步骤 3/3：所有镜头已就绪，正在配音、压制字幕并合成最终短剧 MP4 成片…',
    });

    const finalEpisode = await composeEpisode(ctx, 
      {
        episodeId: workingEpisode.id,
        enableTts: req.enableTts,
        enableSubtitleBurn: req.enableSubtitleBurn,
      },
      (evt) => {
        onProgress?.({
          ...evt,
          percent: Math.min(99, 74 + Math.round(evt.percent * 0.25)),
        });
      },
      controller.signal,
      workingEpisode.projectId,
    );

    return finalEpisode;
  } catch (err: unknown) {
    const cancelled = controller.signal.aborted;
    const message = err instanceof Error ? err.message : '一键短剧工作流失败';
    onProgress?.({
      episodeId: req.episodeId || 'pending',
      stage: cancelled ? 'cancelled' : 'error',
      totalShots: req.shotCount ?? 6,
      percent: 0,
      message: cancelled ? '已取消短剧生成任务' : message,
    });
    throw err;
  } finally {
    if (ctx.activeJob.controller === controller) {
      ctx.activeJob.controller = null;
    }
  }
}
