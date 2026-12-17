// 去 AI 味题材语感：按本书风格标签自动选，主进程与渲染层共用（纯函数）
import type { DeAiGenreProfile } from './types';

/** 题材类先于语气类：「玄幻 + 搞笑」的书按玄幻修，搞笑只在没有明确题材时才选 */
const GENRE_SIGNALS: ReadonlyArray<readonly [DeAiGenreProfile, RegExp]> = [
  ['xuanhuan', /玄幻|修仙|仙侠|修真|宗门|洪荒|武侠|神通/],
  ['suspense', /悬疑|惊悚|灵异|恐怖|诡异|怪谈|无限流|推理/],
  ['romance', /言情|甜宠|虐恋|现言|古言|豪门|总裁|追妻|宫斗|宅斗|恋爱/],
  ['urban', /都市|神豪|商战|职场|赘婿|校园/],
  ['comedy', /搞笑|沙雕|轻喜|喜剧|吐槽|整活/],
];

export function inferDeAiGenreProfile(styles: readonly string[]): DeAiGenreProfile {
  const text = styles.join(' ');
  return GENRE_SIGNALS.find(([, signal]) => signal.test(text))?.[0] ?? 'general';
}
