import { DRAMA_VISUAL_STYLES } from '../../../shared/comfyuiPresets';
import type {
  DramaCharacterVisual,
  DramaEpisode,
  DramaShot,
  DramaStoryboardRequest,
  LlmConfig,
} from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import type { StoryboardContext } from './storyboardHelpers';
import { buildLocalDramaEpisode, parseCameraMotion } from './storyboardLocal';
import { clamp, estimateNarrationDurationSec, isRecord, randomSeed } from './storyboardHelpers';

export async function generateDramaStoryboard(
  req: DramaStoryboardRequest,
  ctx: StoryboardContext,
  getLlmConfig: () => Promise<LlmConfig>,
): Promise<DramaEpisode> {
  // 只当骨架用（集号、画幅、镜头编号）；分镜内容由 AI 写，写不出就报错
  const baseline = buildLocalDramaEpisode(req, ctx);
  const llmConfig = await getLlmConfig();
  requireLlm(llmConfig);

  try {

    const styleMeta = DRAMA_VISUAL_STYLES[req.visualStyle];
    const shotCount = clamp(req.shotCount ?? 6, 4, 12);
    const sourceText = (
      req.customScript?.trim() ||
      ctx.chapter?.content?.trim() ||
      ctx.project.premise
    ).slice(0, 3200);

    const charText = ctx.characters
      .slice(0, 6)
      .map((c) => `- ${c.name}（${c.role}）：${c.archetype}${c.traits.length > 0 ? `｜特征：${c.traits.join('、')}` : ''}`)
      .join('\n');

    const response = await callLlmChat(
      llmConfig,
      [
        {
          role: 'system',
          content:
            '你是顶级中文爆款竖屏 AI 短剧导演兼 ComfyUI 分镜提示词专家，擅长把网文小说改编为前 3 秒强完播钩子、节奏极快、人物外观高度一致的 AI 短剧分镜脚本。请严格输出单个纯 JSON 对象，不要附加任何解释或 Markdown 包裹。',
        },
        {
          role: 'user',
          content: [
            `请将以下小说内容改编为 1 集包含 ${shotCount} 个分镜的爆款短剧脚本，视觉风格为「${styleMeta.label}」，画面比例 ${req.aspectRatio}：`,
            `作品名：${ctx.project.title}`,
            `本集标题参考：${baseline.title}`,
            charText ? `既有角色卡：\n${charText}` : '',
            `原著剧情/脚本：\n${sourceText}`,
            `必须返回 JSON 对象：`,
            `{`,
            `  "title": "极具完播吸引力的本集短剧标题",`,
            `  "hookLine": "前3秒黄金钩子字幕",`,
            `  "characterBible": [{ "name": "角色名", "role": "protagonist|antagonist|ally", "appearanceZh": "固定外貌服饰中文", "appearanceEn": "consistent English character visual tags (hair, face, outfit)" }],`,
            `  "shots": [`,
            `    {`,
            `      "shotNo": 1,`,
            `      "title": "镜头小标题",`,
            `      "sceneLocation": "具体场景地点",`,
            `      "characters": ["出场角色名"],`,
            `      "cameraMotion": "zoom-in|zoom-out|pan-left|pan-right|static",`,
            `      "speaker": "旁白或角色名",`,
            `      "narration": "15-42字极具情绪张力/反转感的中文配音台词或旁白（用于TTS朗读与字幕）",`,
            `      "visualPromptZh": "清晰中文画面分镜描述",`,
            `      "visualPromptEn": "detailed ComfyUI English visual prompt incorporating character appearanceEn, action, camera framing, lighting, NO Chinese text"`,
            `    }`,
            `  ]`,
            `}`,
          ]
            .filter(Boolean)
            .join('\n\n'),
        },
      ],
      2800,
    );

    const parsed = extractJsonFromLlmResponse(response);
    if (!isRecord(parsed) || !Array.isArray(parsed.shots) || parsed.shots.length === 0) {
      throw new Error('AI 没有返回分镜');
    }

    const parsedBible: DramaCharacterVisual[] = Array.isArray(parsed.characterBible)
      ? parsed.characterBible
          .filter(isRecord)
          .map((item) => ({
            name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : '角色',
            role: typeof item.role === 'string' ? item.role.trim() : 'other',
            appearanceZh:
              typeof item.appearanceZh === 'string' ? item.appearanceZh.trim() : '',
            appearanceEn:
              typeof item.appearanceEn === 'string' ? item.appearanceEn.trim() : '',
          }))
          .filter((c) => c.name.length > 0 && c.appearanceEn.length > 0)
      : [];

    const finalBible = parsedBible.length > 0 ? parsedBible : baseline.characterBible;
    const shots: DramaShot[] = parsed.shots
      .slice(0, 12)
      .filter(isRecord)
      .map((item, idx) => {
        const fb = baseline.shots[idx] ?? baseline.shots[baseline.shots.length - 1];
        const shotNo = idx + 1;
        const narration =
          typeof item.narration === 'string' && item.narration.trim().length > 0
            ? item.narration.trim()
            : fb.narration;
        const rawEn =
          typeof item.visualPromptEn === 'string' && item.visualPromptEn.trim().length > 10
            ? item.visualPromptEn.trim()
            : fb.visualPromptEn;
        const promptEn = rawEn.toLowerCase().includes(styleMeta.promptPrefixEn.slice(0, 18).toLowerCase())
          ? rawEn
          : `${styleMeta.promptPrefixEn}, ${rawEn}`;
        const characters = Array.isArray(item.characters)
          ? item.characters.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
          : fb.characters;

        return {
          id: `shot-${baseline.id}-${shotNo}`,
          shotNo,
          title:
            typeof item.title === 'string' && item.title.trim()
              ? item.title.trim()
              : fb.title,
          sceneLocation:
            typeof item.sceneLocation === 'string' && item.sceneLocation.trim()
              ? item.sceneLocation.trim()
              : fb.sceneLocation,
          characters: characters.length > 0 ? characters : fb.characters,
          cameraMotion: parseCameraMotion(item.cameraMotion, fb.cameraMotion),
          durationSec: estimateNarrationDurationSec(narration),
          speaker:
            typeof item.speaker === 'string' && item.speaker.trim()
              ? item.speaker.trim()
              : fb.speaker,
          narration,
          visualPromptZh:
            typeof item.visualPromptZh === 'string' && item.visualPromptZh.trim()
              ? item.visualPromptZh.trim()
              : fb.visualPromptZh,
          visualPromptEn: promptEn,
          negativePrompt: styleMeta.negativePrompt,
          seed: randomSeed(shotNo),
          status: 'pending',
        };
      });

    if (shots.length === 0) {
      throw new Error('AI 返回的分镜看不懂');
    }

    const totalDurationSec = Number(
      shots.reduce((sum, s) => sum + s.durationSec, 0).toFixed(1),
    );

    return {
      ...baseline,
      title:
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim()
          : baseline.title,
      hookLine:
        typeof parsed.hookLine === 'string' && parsed.hookLine.trim()
          ? parsed.hookLine.trim()
          : shots[0].narration,
      characterBible: finalBible,
      shots,
      totalDurationSec,
      updatedAt: new Date().toISOString(),
    };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '大模型请求失败';
    throw new Error(`${reason}。分镜没有生成，可以再点一次`);
  }
}
