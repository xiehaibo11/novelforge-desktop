import type { ChapterSceneBeat } from '../../../shared/types';
import { cleanStringArray, countChars, isRecord } from './textUtils';

export function formatSceneBeatsOverview(beats: readonly ChapterSceneBeat[]): string {
  if (beats.length === 0) {
    return '';
  }
  return beats
    .map((b) =>
      [
        `第 ${b.actNo} 幕 [@${b.location}] 出场：${b.charactersPresent.join('、') || '主角与对手'}`,
        b.startState ? `  起点：${b.startState}` : '',
        b.goal ? `  必写节拍：${b.goal}` : '',
        b.sensoryAnchors.length > 0 ? `  器物锚点：${b.sensoryAnchors.join('、')}` : '',
        b.endState ? `  终点边界（写到此即止）：${b.endState}` : '',
      ]
        .filter((line) => line.length > 0)
        .join('\n'),
    )
    .join('\n');
}

export const TEMPLATE_ANCHOR = '至少 4 轮短促锋利、带潜台词的人物对白交锋';

/** 识别旧版存盘里的固定模板分场：拿它给大模型写正文，每章都会写成同一个套路，开写前自动作废重拆 */
export function isTemplateSceneBeats(beats: readonly ChapterSceneBeat[]): boolean {
  return beats.some((b) => b.sensoryAnchors.includes(TEMPLATE_ANCHOR));
}

export function normalizeSceneBeats(
  raw: unknown,
  fallback: readonly ChapterSceneBeat[] = [],
): ChapterSceneBeat[] {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.sceneBeats)
      ? raw.sceneBeats
      : isRecord(raw) && Array.isArray(raw.beats)
        ? raw.beats
        : null;

  if (!list || list.length === 0) {
    return fallback.map((b) => ({ ...b, charactersPresent: [...b.charactersPresent], sensoryAnchors: [...b.sensoryAnchors] }));
  }

  const parsed: ChapterSceneBeat[] = [];
  for (let i = 0; i < Math.min(4, list.length); i += 1) {
    const item = list[i];
    const fb = fallback[i];
    if (!isRecord(item)) {
      if (fb) parsed.push({ ...fb });
      continue;
    }
    const location =
      typeof item.location === 'string' && item.location.trim().length > 0
        ? item.location.trim().slice(0, 48)
        : fb?.location ?? '本章核心场景';
    const charactersPresent = cleanStringArray(item.charactersPresent, 6, 20);
    const startState =
      typeof item.startState === 'string' && item.startState.trim().length > 0
        ? item.startState.trim().slice(0, 140)
        : fb?.startState ?? '';
    const endState =
      typeof item.endState === 'string' && item.endState.trim().length > 0
        ? item.endState.trim().slice(0, 140)
        : fb?.endState ?? '';
    const sensoryAnchors = cleanStringArray(item.sensoryAnchors, 4, 64);
    const goal =
      typeof item.goal === 'string' && item.goal.trim().length > 0
        ? item.goal.trim().slice(0, 180)
        : fb?.goal ?? '';

    parsed.push({
      actNo: parsed.length + 1,
      location,
      charactersPresent: charactersPresent.length > 0 ? charactersPresent : fb?.charactersPresent ?? [],
      startState,
      endState,
      sensoryAnchors: sensoryAnchors.length > 0 ? sensoryAnchors : fb?.sensoryAnchors ?? [],
      goal,
    });
  }

  return parsed;
}

export function buildPriorActsDigest(
  segments: readonly string[],
  beats?: readonly ChapterSceneBeat[],
): string {
  if (segments.length === 0) {
    return '';
  }
  const lines = segments.map((seg, i) => {
    const paras = seg
      .split(/\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    const first = (paras[0] ?? '').slice(0, 72);
    const last = (paras[paras.length - 1] ?? '').slice(-72);
    const loc = beats?.[i]?.location ? `[@${beats[i].location}]` : '';
    return `- 第${i + 1}幕已写（${countChars(seg)}字）${loc}：起于「${first}」→ 止于「${last}」`;
  });
  return `【前幕已落定事实（严禁推翻地点、人名或重复重写）】\n${lines.join('\n')}`;
}
