// 融书默认值：默认权重与题材选项。
import type { FusionGenreFocus, FusionWeights } from '../types';

/** 开篇默认融书权重（轻设定墙、高外挂与高钩子抓留存；立项后默认随章节推进自动演进） */
export const DEFAULT_FUSION_WEIGHTS: FusionWeights = {
  worldBuilding: 45,
  goldenFinger: 85,
  pacingAndCoolPoints: 85,
  comedyAndMemes: 80,
};

export const FUSION_GENRE_OPTIONS: ReadonlyArray<{
  readonly value: FusionGenreFocus;
  readonly label: string;
  readonly desc: string;
}> = [
  { value: 'auto', label: '随拆书自动识别', desc: '完全根据选中拆书内容自动适配，不锁死题材' },
  { value: 'free-mix', label: '自由混搭（不限风格）', desc: '打破题材边界，跨风格自由重组拆书元素' },
  { value: 'urban', label: '都市商战/高武', desc: '都市逆袭、商战暴富、高武异能与现代反转' },
  { value: 'xuanhuan', label: '玄幻仙侠', desc: '宗门试炼、境界跃迁与东方奇幻体系' },
  { value: 'suspense', label: '悬疑灵异/怪谈', desc: '诡异副本、规则破局、无限流与智斗求生' },
  { value: 'scifi', label: '科幻末世/游戏', desc: '游戏异界、末世囤货、星际机甲与数据化世界' },
  { value: 'history', label: '历史权谋/种田', desc: '穿越古代、朝堂争霸、经商基建与时代风云' },
  { value: 'romance', label: '现言/古言脑洞', desc: '先婚后爱、读心弹幕、反套路大女主与情感拉扯' },
  { value: 'coder-isekai', label: '程序员穿书（可选）', desc: '仅在需要极客代码梗时手动启用' },
];
