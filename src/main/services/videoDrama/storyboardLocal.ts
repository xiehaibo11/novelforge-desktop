import { DRAMA_VISUAL_STYLES } from '../../../shared/comfyuiPresets';
import type {
  DramaCameraMotion,
  DramaEpisode,
  DramaShot,
  DramaStoryboardRequest,
} from '../../../shared/types';
import type { StoryboardContext } from './storyboardHelpers';
import { CAMERA_SEQUENCE, buildDefaultCharacterBible, clamp, inferLocationEn, inferSceneLocationZh, estimateNarrationDurationSec, randomSeed, splitScriptIntoBeats } from './storyboardHelpers';

export function buildLocalDramaEpisode(
  req: DramaStoryboardRequest,
  ctx: StoryboardContext,
): DramaEpisode {
  const styleMeta = DRAMA_VISUAL_STYLES[req.visualStyle];
  const shotCount = clamp(req.shotCount ?? 6, 4, 12);
  const now = new Date().toISOString();
  const episodeId = `drama-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const characterBible = buildDefaultCharacterBible(ctx.characters, req.visualStyle);

  const sourceTitle =
    req.customTitle?.trim() ||
    ctx.chapter?.title ||
    `${ctx.project.title.replace(/^《|》$/g, '')} · 第1集短剧`;

  const sourceText =
    req.customScript?.trim() ||
    ctx.chapter?.content?.trim() ||
    [
      ctx.chapter?.outlineHook,
      ctx.chapter?.outlineConflict,
      ctx.chapter?.outlinePayoff,
      ctx.chapter?.memeLine,
      ctx.project.premise,
    ]
      .filter((s): s is string => Boolean(s && s.trim().length > 0))
      .join('\n');

  const rawBeats = splitScriptIntoBeats(sourceText, shotCount);
  const beatLabels = [
    '黄金3秒开篇钩子',
    '矛盾压迫升级',
    '金手指/底牌触发',
    '核心交锋反转',
    '高燃打脸爽点',
    '结尾悬念卡点',
  ];

  const protagonistName = characterBible[0]?.name || '主角';
  const rivalName =
    characterBible.find((c) => c.role === 'antagonist')?.name ||
    characterBible[1]?.name ||
    '对手';

  const shots: DramaShot[] = Array.from({ length: shotCount }, (_, idx) => {
    const shotNo = idx + 1;
    const rawLine =
      rawBeats[idx] ||
      (idx === 0
        ? `${protagonistName}身陷绝境，反派步步紧逼，危急时刻底牌悄然觉醒！`
        : idx === shotCount - 1
          ? `全场死寂，${protagonistName}冷笑一声，真正的大局才刚刚开始！`
          : `局势骤然反转，${protagonistName}当场破局，${rivalName}脸色铁青。`);

    const narration = rawLine.length > 68 ? `${rawLine.slice(0, 66)}…` : rawLine;
    const mentionedChars = characterBible.filter((c) => rawLine.includes(c.name));
    const activeChars =
      mentionedChars.length > 0
        ? mentionedChars
        : [characterBible[idx % characterBible.length]];
    const hasDialogue = /[“"「]/.test(narration);
    const speaker = hasDialogue ? activeChars[0]?.name || protagonistName : '旁白';

    const locZh = inferSceneLocationZh(
      rawLine,
      ctx.chapter?.sceneBeats?.[Math.min(idx, (ctx.chapter?.sceneBeats?.length ?? 1) - 1)]?.location ||
        '核心冲突场景',
    );
    const locEn = inferLocationEn(`${locZh} ${rawLine}`, req.visualStyle);
    const charAppearanceEn = activeChars.map((c) => c.appearanceEn).join(', ');
    const framingEn =
      idx === 0
        ? 'extreme dramatic close-up shot, intense eye contact, tension in the air'
        : idx === shotCount - 1
          ? 'heroic low-angle medium shot, dramatic cliffhanger lighting, glowing aura'
          : idx % 2 === 1
            ? 'over-the-shoulder confrontation medium shot, sharp depth of field'
            : 'dynamic cinematic wide shot, action motion blur, sparks and atmosphere';

    const labelSuffix = beatLabels[Math.min(idx, beatLabels.length - 1)];
    const cameraMotion = CAMERA_SEQUENCE[idx % CAMERA_SEQUENCE.length];

    return {
      id: `shot-${episodeId}-${shotNo}`,
      shotNo,
      title: `第${shotNo}镜 · ${labelSuffix}`,
      sceneLocation: locZh,
      characters: activeChars.map((c) => c.name),
      cameraMotion,
      durationSec: estimateNarrationDurationSec(narration),
      speaker,
      narration,
      visualPromptZh: `${styleMeta.label}，场景：${locZh}，角色：${activeChars
        .map((c) => c.name)
        .join('、')}，画面呈现：${narration.slice(0, 48)}`,
      visualPromptEn: `${styleMeta.promptPrefixEn}, ${framingEn}, ${charAppearanceEn}, setting: ${locEn}, high drama short-form vertical cinema frame`,
      negativePrompt: styleMeta.negativePrompt,
      seed: randomSeed(shotNo),
      status: 'pending',
    };
  });

  const totalDurationSec = Number(
    shots.reduce((sum, s) => sum + s.durationSec, 0).toFixed(1),
  );

  return {
    id: episodeId,
    projectId: ctx.project.id,
    ...(ctx.chapter ? { sourceChapterId: ctx.chapter.id } : {}),
    title: sourceTitle,
    hookLine: shots[0]?.narration || sourceTitle,
    aspectRatio: req.aspectRatio,
    visualStyle: req.visualStyle,
    renderEngine: 'comfyui',
    characterBible,
    shots,
    totalDurationSec,
    createdAt: now,
    updatedAt: now,
  };
}

export function parseCameraMotion(raw: unknown, fallback: DramaCameraMotion): DramaCameraMotion {
  if (
    raw === 'zoom-in' ||
    raw === 'zoom-out' ||
    raw === 'pan-left' ||
    raw === 'pan-right' ||
    raw === 'static'
  ) {
    return raw;
  }
  return fallback;
}

