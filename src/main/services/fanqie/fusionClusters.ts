import type { FusionRecommendRequest } from '../../../shared/types';

const clusters: ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly regex: RegExp;
  readonly categoryIds: readonly string[];
}> = [
  {
    id: 'xuanhuan',
    label: '东方玄幻/修仙',
    regex: /玄幻|仙侠|修仙|架空|神通|东方|宗门|剑|灵气|飞升|野神|香火|镇魔|妖|魔|道/g,
    categoryIds: ['258', '257', '1140'],
  },
  {
    id: 'suspense',
    label: '悬疑灵异/怪谈',
    regex: /悬疑|灵异|恐怖|怪谈|诡异|惊悚|鬼|无限流|凶宅|副本|骇夜|探案|推理/g,
    categoryIds: ['539', '751'],
  },
  {
    id: 'urban',
    label: '都市脑洞/高武商战',
    regex: /都市|高武|商战|神豪|暴富|福布斯|职场|神医|鉴宝|战神|赘婿|大学|异能|觉醒/g,
    categoryIds: ['262', '1014', '261'],
  },
  {
    id: 'history',
    label: '历史权谋/种田',
    regex: /历史|古代|朝堂|权谋|大宋|大明|大唐|三国|皇帝|科举|种田|年代|七零|八零/g,
    categoryIds: ['272', '273'],
  },
  {
    id: 'scifi',
    label: '科幻末世/游戏异界',
    regex: /科幻|末世|废土|星际|机甲|游戏|网游|挖矿|数据化|丧尸|赛博|电竞|玩家/g,
    categoryIds: ['8', '746', '257'],
  },
  {
    id: 'romance-modern',
    label: '现言脑洞/豪门甜宠',
    regex: /现言|豪门|总裁|青春|甜宠|职场婚恋|现言复仇|快穿|先婚后爱|离婚/g,
    categoryIds: ['267', '748', '268'],
  },
  {
    id: 'romance-ancient',
    label: '古言脑洞/宫斗仙侠',
    regex: /古言|宫斗|宅斗|古风|玄幻言情|王爷|嫡女|娘娘|仙侠言情|世情/g,
    categoryIds: ['253', '246', '248'],
  },
];

export function detectFusionCluster(
  seed: FusionRecommendRequest['seedBook'],
  text: string,
): { id: string; label: string; categoryIds: readonly string[] } {
  let best = clusters[0];
  let bestScore = 0;
  for (const c of clusters) {
    const count = (text.match(c.regex) ?? []).length;
    if (count > bestScore) {
      bestScore = count;
      best = c;
    }
  }
  return bestScore > 0 ? best : { id: 'general', label: seed.category || '综合热门', categoryIds: ['257', '262'] };
}
