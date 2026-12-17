import type { DramaCharacterVisual, DramaEpisode, DramaShot } from '../../../shared/types';
import { isRecord } from './guards';

export function normalizeDramaCharacterVisual(raw: unknown): DramaCharacterVisual | null {
  if (!isRecord(raw) || typeof raw.name !== 'string' || !raw.name.trim()) {
    return null;
  }
  return {
    name: raw.name.trim().slice(0, 32),
    role: typeof raw.role === 'string' ? raw.role.trim().slice(0, 24) : 'other',
    appearanceZh: typeof raw.appearanceZh === 'string' ? raw.appearanceZh.trim().slice(0, 200) : '',
    appearanceEn: typeof raw.appearanceEn === 'string' ? raw.appearanceEn.trim().slice(0, 360) : '',
  };
}

export function normalizeDramaShot(raw: unknown, fallbackNo: number): DramaShot | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id.trim()) {
    return null;
  }
  const cameraMotion =
    raw.cameraMotion === 'zoom-in' ||
    raw.cameraMotion === 'zoom-out' ||
    raw.cameraMotion === 'pan-left' ||
    raw.cameraMotion === 'pan-right' ||
    raw.cameraMotion === 'static'
      ? raw.cameraMotion
      : 'zoom-in';
  const status =
    raw.status === 'pending' ||
    raw.status === 'queued' ||
    raw.status === 'rendering' ||
    raw.status === 'done' ||
    raw.status === 'error'
      ? raw.status
      : 'pending';
  return {
    id: raw.id.trim(),
    shotNo:
      typeof raw.shotNo === 'number' && Number.isFinite(raw.shotNo) && raw.shotNo >= 1
        ? Math.floor(raw.shotNo)
        : fallbackNo,
    title: typeof raw.title === 'string' ? raw.title.trim().slice(0, 80) : `第${fallbackNo}镜`,
    sceneLocation: typeof raw.sceneLocation === 'string' ? raw.sceneLocation.trim().slice(0, 64) : '',
    characters: Array.isArray(raw.characters)
      ? raw.characters.filter((c: unknown): c is string => typeof c === 'string' && c.trim().length > 0).slice(0, 8)
      : [],
    cameraMotion,
    durationSec:
      typeof raw.durationSec === 'number' && Number.isFinite(raw.durationSec)
        ? Math.min(30, Math.max(1.5, Number(raw.durationSec.toFixed(2))))
        : 4.5,
    speaker: typeof raw.speaker === 'string' ? raw.speaker.trim().slice(0, 32) : '旁白',
    narration: typeof raw.narration === 'string' ? raw.narration.trim().slice(0, 260) : '',
    visualPromptZh: typeof raw.visualPromptZh === 'string' ? raw.visualPromptZh.trim().slice(0, 400) : '',
    visualPromptEn: typeof raw.visualPromptEn === 'string' ? raw.visualPromptEn.trim().slice(0, 1200) : '',
    negativePrompt: typeof raw.negativePrompt === 'string' ? raw.negativePrompt.trim().slice(0, 600) : '',
    seed:
      typeof raw.seed === 'number' && Number.isFinite(raw.seed)
        ? Math.max(0, Math.floor(raw.seed))
        : 100000 + fallbackNo,
    status,
    ...(raw.mediaKind === 'image' || raw.mediaKind === 'video' ? { mediaKind: raw.mediaKind } : {}),
    ...(typeof raw.mediaPath === 'string' && raw.mediaPath.trim() ? { mediaPath: raw.mediaPath } : {}),
    ...(typeof raw.audioPath === 'string' && raw.audioPath.trim() ? { audioPath: raw.audioPath } : {}),
    ...(typeof raw.comfyPromptId === 'string' && raw.comfyPromptId.trim()
      ? { comfyPromptId: raw.comfyPromptId }
      : {}),
    ...(typeof raw.errorMessage === 'string' && raw.errorMessage.trim()
      ? { errorMessage: raw.errorMessage.slice(0, 300) }
      : {}),
  };
}

export function normalizeDramaEpisode(raw: unknown, fallbackProjectId: string): DramaEpisode | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id.trim()) {
    return null;
  }
  const aspectRatio =
    raw.aspectRatio === '9:16' || raw.aspectRatio === '16:9' || raw.aspectRatio === '3:4'
      ? raw.aspectRatio
      : '9:16';
  const visualStyle =
    raw.visualStyle === 'cinematic-live' ||
    raw.visualStyle === 'guofeng-anime' ||
    raw.visualStyle === 'cyberpunk-3d' ||
    raw.visualStyle === 'dark-suspense' ||
    raw.visualStyle === 'urban-romance'
      ? raw.visualStyle
      : 'cinematic-live';
  const renderEngine =
    raw.renderEngine === 'comfyui' || raw.renderEngine === 'local-storyboard'
      ? raw.renderEngine
      : 'comfyui';
  const shots = Array.isArray(raw.shots)
    ? raw.shots
        .map((item, idx) => normalizeDramaShot(item, idx + 1))
        .filter((s): s is DramaShot => s !== null)
        .slice(0, 24)
    : [];
  const characterBible = Array.isArray(raw.characterBible)
    ? raw.characterBible
        .map((item) => normalizeDramaCharacterVisual(item))
        .filter((c): c is DramaCharacterVisual => c !== null)
        .slice(0, 10)
    : [];
  const totalDurationSec = Number(
    shots.reduce((sum, s) => sum + s.durationSec, 0).toFixed(1),
  );
  const now = new Date().toISOString();
  return {
    id: raw.id.trim(),
    projectId:
      typeof raw.projectId === 'string' && raw.projectId.trim()
        ? raw.projectId.trim()
        : fallbackProjectId,
    ...(typeof raw.sourceChapterId === 'string' && raw.sourceChapterId.trim()
      ? { sourceChapterId: raw.sourceChapterId.trim() }
      : {}),
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 100) : '未命名短剧分集',
    hookLine: typeof raw.hookLine === 'string' ? raw.hookLine.trim().slice(0, 160) : '',
    aspectRatio,
    visualStyle,
    renderEngine,
    characterBible,
    shots,
    ...(typeof raw.finalVideoPath === 'string' && raw.finalVideoPath.trim()
      ? { finalVideoPath: raw.finalVideoPath }
      : {}),
    ...(typeof raw.srtPath === 'string' && raw.srtPath.trim() ? { srtPath: raw.srtPath } : {}),
    ...(typeof raw.bundleDir === 'string' && raw.bundleDir.trim()
      ? { bundleDir: raw.bundleDir }
      : {}),
    totalDurationSec,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
  };
}
