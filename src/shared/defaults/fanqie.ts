// 番茄默认值：榜单与分类 URL、频道、榜单与分类目录。
import type { FanqieCategoryItem, FanqieChannel, FanqieRankType } from '../types';

export const LEGACY_FANQIE_RANKING_URL =
  'https://api-lf.fanqiesdk.com/api/novel/channel/homepage/rank/rank_list/v2/?aid=13&limit={limit}&offset=0&side_type={sideType}&type={rankType}';

export const PREVIOUS_FANQIE_RANKING_URL =
  'https://api-lf.fanqiesdk.com/api/novel/channel/homepage/rank/rank_list/v2/?aid=13&limit={limit}&offset=0&side_type={rankType}&type={channelType}';

export const DEFAULT_FANQIE_RANKING_URL =
  'https://api-lf.fanqiesdk.com/api/novel/channel/homepage/rank/rank_list/v2/?aid=13&limit={limit}&offset={offset}&side_type={rankType}&type={channelType}';

export const DEFAULT_FANQIE_CATEGORY_URL =
  'https://api-lf.fanqiesdk.com/api/novel/channel/homepage/new_category/book_list/v1/?aid=13&gender={gender}&category_id={categoryId}&offset={offset}&limit={limit}';

export const DEFAULT_FANQIE_SEARCH_URL =
  'https://api-lf.fanqiesdk.com/api/novel/channel/homepage/search/search/v1/?aid=13&q={query}&offset={offset}&limit={limit}';

export const DEFAULT_FANQIE_DIRECTORY_URL =
  'https://fanqienovel.com/api/reader/directory/detail?bookId={bookId}';

export const FANQIE_CHANNEL_META: ReadonlyArray<{
  readonly value: FanqieChannel;
  readonly label: string;
  readonly apiCode: string;
}> = [
  { value: 'male', label: '男频', apiCode: '1' },
  { value: 'female', label: '女频', apiCode: '0' },
  { value: 'featured', label: '精选综合', apiCode: '3' },
];

export const FANQIE_RANK_META: ReadonlyArray<{
  readonly value: FanqieRankType;
  readonly label: string;
  readonly apiCode: string;
}> = [
  { value: 'read', label: '阅读榜', apiCode: '10' },
  { value: 'new', label: '新书榜', apiCode: '15' },
  { value: 'hot', label: '巅峰热榜', apiCode: '17' },
  { value: 'complete', label: '完结榜', apiCode: '11' },
  { value: 'rising', label: '飙升热推', apiCode: '12' },
  { value: 'curated', label: '口碑精选', apiCode: '13' },
];

/** 实测验证的番茄公开分类子榜 ID 清单（仅限公开书目元数据） */
export const FANQIE_CATEGORIES: readonly FanqieCategoryItem[] = [
  // 男频核心分类
  { id: '257', name: '玄幻脑洞', channel: 'male', desc: '脑洞玄幻、系统流与高概念设定' },
  { id: '258', name: '传统玄幻', channel: 'male', desc: '经典升级流与宏大玄幻体系' },
  { id: '262', name: '都市脑洞', channel: 'male', desc: '脑洞大开的都市离奇与反套路爽文' },
  { id: '1014', name: '都市高武', channel: 'male', desc: '灵气复苏、御兽、异能与高武都市' },
  { id: '261', name: '都市日常', channel: 'male', desc: '轻松都市日常与职场逆袭' },
  { id: '263', name: '都市种田', channel: 'male', desc: '神豪基建、年代发家与商业致富' },
  { id: '26', name: '都市修真', channel: 'male', desc: '都市修仙、医武鉴宝与隐世高手' },
  { id: '27', name: '战神赘婿', channel: 'male', desc: '强情绪打脸、战神回归与逆袭' },
  { id: '539', name: '悬疑脑洞', channel: 'male', desc: '规则怪谈、无限流与高智商副本' },
  { id: '751', name: '悬疑灵异', channel: 'male', desc: '民俗诡事、探案推理与灵异惊悚' },
  { id: '272', name: '历史脑洞', channel: 'male', desc: '穿越历史带金手指、权谋种田' },
  { id: '273', name: '历史古代', channel: 'male', desc: '正统历史架空、朝堂争霸' },
  { id: '8', name: '科幻末世', channel: 'male', desc: '末世囤货、废土求生与星际科幻' },
  { id: '746', name: '游戏体育', channel: 'male', desc: '网游入侵、电竞与游戏异界' },
  { id: '1140', name: '东方仙侠', channel: 'male', desc: '凡人流、古典修真与仙侠奇缘' },
  { id: '1141', name: '西方奇幻', channel: 'male', desc: '奇幻魔法、领主种田与第四天灾' },
  { id: '1016', name: '男频衍生', channel: 'male', desc: '热门同人二创与跨世界融合' },
  // 女频核心分类
  { id: '267', name: '现言脑洞', channel: 'female', desc: '读心弹幕、穿书发疯与现代脑洞言情' },
  { id: '253', name: '古言脑洞', channel: 'female', desc: '古言穿书、金手指反套路甜爽文' },
  { id: '246', name: '宫斗宅斗', channel: 'female', desc: '古代权谋宅斗、大女主逆袭' },
  { id: '748', name: '豪门总裁', channel: 'female', desc: '先婚后爱、强拉扯豪门甜虐' },
  { id: '749', name: '青春甜宠', channel: 'female', desc: '校园暗恋、双向奔赴轻甜文' },
  { id: '268', name: '现言复仇', channel: 'female', desc: '真假千金、打脸复仇爽文' },
  { id: '750', name: '职场婚恋', channel: 'female', desc: '都市熟龄情感与职场拉扯' },
  { id: '24', name: '快穿', channel: 'female', desc: '多世界攻略、宿主反套路做任务' },
  { id: '23', name: '种田', channel: 'female', desc: '古代经商致富、逃荒基建种田' },
  { id: '79', name: '年代', channel: 'female', desc: '七零八零年代文、赶海军婚致富' },
  { id: '248', name: '玄幻言情', channel: 'female', desc: '仙侠修真、异界团宠与女强' },
  { id: '1139', name: '古风世情', channel: 'female', desc: '古典世情、谋略与家国风华' },
  { id: '1015', name: '女频衍生', channel: 'female', desc: '影视与经典作品女频衍生同人' },
  { id: '1017', name: '民国言情', channel: 'female', desc: '民国谍战、豪门风月与传奇' },
];
