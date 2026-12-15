import {
  DEFAULT_FANQIE_CATEGORY_URL,
  DEFAULT_FANQIE_DIRECTORY_URL,
  DEFAULT_FANQIE_RANKING_URL,
  DEFAULT_FANQIE_SEARCH_URL,
  FANQIE_CATEGORIES,
  FANQIE_CHANNEL_META,
  FANQIE_RANK_META,
  LEGACY_FANQIE_RANKING_URL,
  PREVIOUS_FANQIE_RANKING_URL,
} from '../../shared/constants';
import type {
  FanqieApiConfig,
  FanqieApiMode,
  FanqieBatchRequest,
  FanqieBatchResponse,
  FanqieBatchSourceReport,
  FanqieBook,
  FanqieBookDirectoryResponse,
  FanqieChannel,
  FanqieChapterMeta,
  FanqieFetchRequest,
  FanqieFetchResponse,
  FanqieRankType,
  FanqieTrendStat,
  FusionMatchKind,
  FusionRecommendRequest,
  FusionRecommendResponse,
  FusionRecommendationItem,
} from '../../shared/types';

const CACHE_TTL_MS = 3 * 60 * 1000;
const DIRECTORY_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 120;
const MAX_DIRECTORY_CACHE_ENTRIES = 80;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_RETRY_BASE_DELAY_MS = 600;
const MAX_BATCH_CONCURRENCY = 2;
const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export interface FanqieServiceOptions {
  maxRetries?: number;
  retryBaseDelayMs?: number;
  /** 可选：使用 Electron 官方登录分区会话拉取公开目录，以便已开通 SVIP 的账号同步真实解锁状态 */
  directoryFetcher?: (url: string, init: RequestInit) => Promise<Response>;
}

interface CacheEntry {
  books: FanqieBook[];
  fetchedAt: string;
  expiresAt: number;
  hasMore: boolean;
  nextOffset: number;
}

interface DirectoryCacheEntry {
  response: FanqieBookDirectoryResponse;
  expiresAt: number;
}

/**
 * 常见番茄自定义字库 PUA（Private Use Area）码位映射表。
 * 映射区间外残留的 U+E000-U+F8FF 私用区字符会在清洗阶段被剔除，避免出现乱码方框。
 */
const FANQIE_PUA_MAP: Readonly<Record<number, string>> = {
  0xe3e8: '0',
  0xe3e9: '1',
  0xe3ea: '2',
  0xe3eb: '3',
  0xe3ec: '4',
  0xe3ed: '5',
  0xe3ee: '6',
  0xe3ef: '7',
  0xe3f0: '8',
  0xe3f1: '9',
  0xe3f2: '的',
  0xe3f3: '一',
  0xe3f4: '是',
  0xe3f5: '了',
  0xe3f6: '不',
  0xe3f7: '在',
  0xe3f8: '人',
  0xe3f9: '有',
  0xe3fa: '我',
  0xe3fb: '他',
  0xe3fc: '这',
  0xe3fd: '中',
  0xe3fe: '大',
  0xe3ff: '来',
  0xe400: '上',
  0xe401: '个',
  0xe402: '到',
  0xe403: '说',
  0xe404: '们',
  0xe405: '为',
  0xe406: '子',
  0xe407: '和',
  0xe408: '你',
  0xe409: '地',
  0xe40a: '出',
  0xe40b: '道',
  0xe40c: '也',
  0xe40d: '时',
  0xe40e: '年',
  0xe40f: '得',
  0xe410: '就',
  0xe411: '，',
  0xe412: '。',
  0xe413: '！',
  0xe414: '？',
  0xe415: '“',
  0xe416: '”',
};

// 实测 api-lf.fanqiesdk.com rank_list/v2 参数映射：
// type=1 男频 / type=0 女频 / type=3 精选综合；
// side_type=10 阅读榜 / 15 新书榜 / 17 巅峰热榜 / 11 完结榜 / 12 飙升热推 / 13 口碑精选
const CHANNEL_TYPE_MAP: Readonly<Record<FanqieChannel, string>> = {
  male: '1',
  female: '0',
  featured: '3',
};

const RANK_TYPE_MAP: Readonly<Record<FanqieRankType, string>> = {
  read: '10',
  new: '15',
  hot: '17',
  complete: '11',
  rising: '12',
  curated: '13',
};

const CHANNEL_LABEL_MAP: Readonly<Record<FanqieChannel, string>> = Object.fromEntries(
  FANQIE_CHANNEL_META.map((item) => [item.value, item.label]),
) as Record<FanqieChannel, string>;

const RANK_LABEL_MAP: Readonly<Record<FanqieRankType, string>> = Object.fromEntries(
  FANQIE_RANK_META.map((item) => [item.value, item.label]),
) as Record<FanqieRankType, string>;

const CURATED_FANQIE_SNAPSHOT: readonly FanqieBook[] = [
  {
    bookId: 'fq-snap-1001',
    title: '《让你写网文，没让你拿代码重构修仙界》',
    author: '键盘敲碎天道',
    category: '玄幻脑洞',
    tags: ['程序员', '穿书', '搞笑', '系统', '硬核爽文'],
    abstract:
      '全栈架构师陈屿熬夜赶稿猝死，穿进自己写的逻辑稀碎玄幻文。护山大阵是死循环、功法心魔是内存泄漏、飞升雷劫竟是高并发压测！陈屿掏出天道调试面板，反手给修仙界热更新打补丁。',
    score: 9.6,
    readCountText: '186.4万人在读',
    wordCountText: '112.8万字',
    status: '连载中',
    rankPosition: 1,
    channel: 'male',
    rankType: 'read',
    source: 'offline-snapshot',
    sampleText:
      '“长老，你这九霄雷阵别再催动了，再跑两秒灵脉就OOM了。”陈屿翘着二郎腿指了指头顶冒黑烟的阵眼，“谁写的代码不加退出条件？递归套了三千层，真不怕天道把你们宗门进程直接Kill掉？”大长老胡子发抖，刚想骂他妖言惑众，头顶阵盘“啪”一声弹出红字警告。',
  },
  {
    bookId: 'fq-snap-1002',
    title: '《我都成幕后大反派了，魔尊还在帮我写单元测试》',
    author: '递归不栈溢出',
    category: '搞笑迪化',
    tags: ['迪化流', '幕后黑手', '穿书', '对话玩梗', '反套路'],
    abstract:
      '社畜周衍穿成活不过三章的炮灰外门弟子，为了保命随口把互联网黑话当成无上道经糊弄魔尊。结果魔尊不仅信了，还连夜要求魔教十万弟子实行敏捷迭代与每日站会。',
    score: 9.5,
    readCountText: '154.2万人在读',
    wordCountText: '96.4万字',
    status: '连载中',
    rankPosition: 2,
    channel: 'male',
    rankType: 'read',
    source: 'offline-snapshot',
    sampleText:
      '魔尊负手立于血海之上，沉痛反思：“先生昨日所言‘解耦与降级’，本座悟了一整夜——莫非是要本座斩断七情六欲，自降修为以诱正道入局？”周衍端着枸杞茶手一抖：“大佬，我就让你把炼丹炉和引雷塔分开接电，别动不动就自废修为行不行！”',
  },
  {
    bookId: 'fq-snap-1003',
    title: '《赛博飞升：我的金丹其实是块液冷显卡》',
    author: '液冷道君',
    category: '科幻修仙',
    tags: ['科幻修仙', '硬核', '脑洞', '搞笑', '算力流'],
    abstract:
      '别人结丹靠吞吐天地灵气，许燃结丹靠拉满算力集群超频运算。当上界仙帝降下灭世剑阵时，许燃默默打开了分布式并行计算：“剑气轨迹我都给你算成开源文档了，还装呢？”',
    score: 9.4,
    readCountText: '129.7万人在读',
    wordCountText: '148.0万字',
    status: '连载中',
    rankPosition: 3,
    channel: 'male',
    rankType: 'read',
    source: 'offline-snapshot',
    sampleText:
      '丹田里风扇嗡嗡直转，散热片透着幽蓝冷光。剑宗天骄一剑劈出三百道虚影，许燃戴上护目镜扫了一眼：“光追开太高了，帧率掉到十五了哥们，左下角那道才是本体。”说完反手一板砖把天骄拍进了草丛。',
  },
  {
    bookId: 'fq-snap-1004',
    title: '《天道报错404，我带着注释文档穿进来了》',
    author: '注释写满十万字',
    category: '玄幻脑洞',
    tags: ['穿书', '程序员', '热更新', '吐槽役', '爽文'],
    abstract:
      '林知穿进自己停更三年的大纲草稿，发现因为当时没写配角结局，全世界 NPC 都卡在门口疯狂鬼畜。好在他手里握着一份带隐藏后门的架构文档，修一个 Bug 就能领一份天道分红。',
    score: 9.5,
    readCountText: '92.3万人在读',
    wordCountText: '41.2万字',
    status: '连载中',
    rankPosition: 1,
    channel: 'male',
    rankType: 'new',
    source: 'offline-snapshot',
    sampleText:
      '城门守卫原地鬼畜转了八十圈，嘴里循环播放：“来者止步、来者止步、NullPointerException！”林知捂着额头叹了口气，顺手从怀里掏出玉简敲了两行补丁：“怪不得当年读者骂我烂尾，我这状态机压根没写默认分支啊。”',
  },
  {
    bookId: 'fq-snap-1005',
    title: '《系统劝我当舔狗，我反手把系统源码开源了》',
    author: '反手一个PR',
    category: '都市脑洞',
    tags: ['反套路', '系统流', '搞笑', '程序员', '沙雕'],
    abstract:
      '绑定坑爹舔狗系统第一天，陆沉直接逆向反编译了系统安装包，不仅把任务奖励改成了十倍，还顺手把系统接口开放给全校学生免费领羊毛，把主神干得连夜发公告求饶。',
    score: 9.3,
    readCountText: '78.6万人在读',
    wordCountText: '36.5万字',
    status: '连载中',
    rankPosition: 2,
    channel: 'male',
    rankType: 'new',
    source: 'offline-snapshot',
    sampleText:
      '【警告！宿主正在尝试越权访问系统核心配置，即将执行电击惩罚！】陆沉敲下回车键，淡定喝了口冰美式：“别叫了，你那电击模块走的是明文传输，我刚把目标地址改成你主神机房了，现在麻的是谁？”',
  },
  {
    bookId: 'fq-snap-1006',
    title: '《规则怪谈：别人靠命试错，我靠抓包看日志》',
    author: '日志救我狗命',
    category: '悬疑脑洞',
    tags: ['规则怪谈', '硬核', '搞笑', '吐槽役', '智斗'],
    abstract:
      '诡异副本降临全球，每条纸条规则真假难辨。社畜测试工程师沈舟觉醒“异常日志视界”，别人看见的是索命鬼怪，他看见的是满屏飘红的报错堆栈和可卡死怪物的边界条件。',
    score: 9.4,
    readCountText: '85.1万人在读',
    wordCountText: '52.9万字',
    status: '连载中',
    rankPosition: 3,
    channel: 'male',
    rankType: 'new',
    source: 'offline-snapshot',
    sampleText:
      '规则第四条写着：半夜听见敲门声绝不能回答“是谁”。沈舟盯着门缝飘出来的红色报错日志乐了，直接冲门外喊了句：“你好，外卖放门口就行！”门外诡异当场触发未定义分支，原地卡死三分钟。',
  },
  {
    bookId: 'fq-snap-1007',
    title: '《全宗门都是卧底，只有我真在认真修Bug》',
    author: '满门忠烈全是演',
    category: '玄幻脑洞',
    tags: ['群像', '搞笑', '迪化流', '对话玩梗', '爽文'],
    abstract:
      '清风宗上下三百人，掌门是魔教奸细，师姐是皇室暗桩，大师兄是妖族少主。唯独穿越过来的齐言一无所知，每天兢兢业业帮宗门重构灵石财务系统和护山大阵，硬生生把草台班子干成了天下第一宗。',
    score: 9.6,
    readCountText: '167.8万人在读',
    wordCountText: '88.3万字',
    status: '连载中',
    rankPosition: 1,
    channel: 'male',
    rankType: 'hot',
    source: 'offline-snapshot',
    sampleText:
      '掌门擦着冷汗递上密报：“圣教主，大事不好！那个齐言把宗门账本全改成区块链留痕了，咱们往外挪灵石的暗道全被标红预警了！”魔教教主沉默良久：“要不……咱们干脆入股清风宗算了？”',
  },
  {
    bookId: 'fq-snap-1008',
    title: '《让你开发仙侠游戏，你把修真界接入了内测服？》',
    author: '策划祭天法力无边',
    category: '都市脑洞',
    tags: ['幕后黑手', '第四天灾', '搞笑', '程序员', '爽文'],
    abstract:
      '独立游戏开发者顾言意外把修真界连通成了自家服务器的测试服。于是百万沙雕玩家扛着锄头杀进魔域，一边给魔头打分写差评，一边把上古遗迹拆得只剩地基。',
    score: 9.4,
    readCountText: '141.5万人在读',
    wordCountText: '104.2万字',
    status: '连载中',
    rankPosition: 2,
    channel: 'male',
    rankType: 'hot',
    source: 'offline-snapshot',
    sampleText:
      '“家人们谁懂啊，这Boss二阶段前摇整整两秒，居然还带语音播报，策划是不是实习生？”屏幕里五百名光膀子玩家举着铁锅一拥而上，把活了三千年的血魔尊摁在地上刷成就。',
  },
  {
    bookId: 'fq-snap-1009',
    title: '《修仙界架构师：从给功法做代码重构开始》',
    author: '不写注释不配飞升',
    category: '玄幻脑洞',
    tags: ['程序员', '硬核', '搞笑', '无敌流', '高口碑'],
    abstract:
      '一部把软件工程思想贯彻到修仙体系的爆笑爽文：功法冗余度高达80%？重构！炼丹炸炉率居高不下？加灰度回滚！从练气杂役一路干成天道首席架构师，全程高能玩梗无尿点。',
    score: 9.7,
    readCountText: '118.9万人在读',
    wordCountText: '198.6万字',
    status: '已完结',
    rankPosition: 1,
    channel: 'male',
    rankType: 'complete',
    source: 'offline-snapshot',
    sampleText:
      '大乘老祖捧着被删掉八千字废话的新版心法老泪纵横：“老夫苦修千年不得寸进，竟是因为原版心法里塞了三百段互相打架的祖传废代码？”主角摆摆手：“别谢我，记得把技术债结一下，五万极品灵石。”',
  },
  {
    bookId: 'fq-snap-1010',
    title: '《我用沙雕弹幕剧透，把悲情反派全整破防了》',
    author: '剧透侠本侠',
    category: '玄幻脑洞',
    tags: ['穿书', '弹幕', '搞笑', '吐槽役', '反套路'],
    abstract:
      '穿进虐文当路人甲，主角脑海里的吐槽弹幕竟意外同步投屏到了所有大佬视野里。每当反派深情款款准备黑化，头顶就飘过一行彩色大字：“别信她，三章后她拿你内丹换男主买房了！”',
    score: 9.5,
    readCountText: '105.4万人在读',
    wordCountText: '164.3万字',
    status: '已完结',
    rankPosition: 2,
    channel: 'male',
    rankType: 'complete',
    source: 'offline-snapshot',
    sampleText:
      '冷面剑尊正要拔剑斩断情丝，半空突然滑过一行金色加粗弹幕：【前方高能！剑尊这一剑砍歪了，直接把自家宗门食堂劈塌，欠债八十万灵石！】剑尊握剑的手僵在半空，默默把剑插回了鞘里。',
  },
  {
    bookId: 'fq-snap-2001',
    title: '《穿书后我把虐文剧本改成了全员发疯喜剧》',
    author: '拒当恋爱脑',
    category: '现言脑洞',
    tags: ['穿书', '搞笑', '反套路', '发疯文学', '爽文'],
    abstract:
      '产品经理苏眠穿成古早虐文里被挖肾的冤种女配。面对霸总“女人你在玩火”的经典台词，苏眠当场掏出灭火器与劳动仲裁申请书：“玩火违法，另外你这台词版权过期了，换一版需求再来评审。”',
    score: 9.6,
    readCountText: '162.1万人在读',
    wordCountText: '89.7万字',
    status: '连载中',
    rankPosition: 1,
    channel: 'female',
    rankType: 'read',
    source: 'offline-snapshot',
    sampleText:
      '霸总掐着下巴冷笑：“给你五百万，离开我儿子。”苏眠双眼放光，火速掏出POS机：“刷卡还是对公转账？先说好，签完离职协议我就走，别回头拿竞业协议卡我尾款。”霸总整个人都傻了。',
  },
  {
    bookId: 'fq-snap-2002',
    title: '《全宗门都能听见我吐槽，高冷师尊先笑崩了》',
    author: '心里戏太多',
    category: '仙侠言情',
    tags: ['读心术', '搞笑', '穿书', '对话玩梗', '沙雕'],
    abstract:
      '林晚晚穿成修仙文恶毒女配，嘴上乖巧演着柔弱白莲花，心里疯狂用职场黑话吐槽全宗门。偏偏从师尊到反派魔头都能听见她的心声，原本严肃的仙门画风彻底跑偏。',
    score: 9.5,
    readCountText: '149.3万人在读',
    wordCountText: '74.5万字',
    status: '连载中',
    rankPosition: 2,
    channel: 'female',
    rankType: 'read',
    source: 'offline-snapshot',
    sampleText:
      '林晚晚低眉顺眼递上灵茶，心里却在狂刷弹幕：【这宗门绩效考核太离谱了，筑基期干元婴期的活，五险一金还不给交！】高冷师尊端茶的手一顿，咳嗽两声：“从今日起，外门弟子月俸翻倍，另发灵石补贴。”',
  },
  {
    bookId: 'fq-snap-2003',
    title: '《程序员女主穿进宫斗文，靠做排班表卷死后宫》',
    author: '敏捷开发太后',
    category: '古言脑洞',
    tags: ['穿书', '程序员', '搞笑', '硬核', '反套路'],
    abstract:
      '测试架构师姜宁穿成冷宫小答应，懒得跟妃嫔玩下毒栽赃，直接拉出甘特图和值班排期表，把后宫内务改造成标准化流水线，连皇帝都被她拉去每天早会同步KPI。',
    score: 9.4,
    readCountText: '81.2万人在读',
    wordCountText: '43.8万字',
    status: '连载中',
    rankPosition: 1,
    channel: 'female',
    rankType: 'new',
    source: 'offline-snapshot',
    sampleText:
      '贵妃冷哼：“本宫偏不按你的册子走！”姜宁淡定翻开看板：“行啊娘娘，您这属于需求临时变更，导致御膳房阻塞，这周燕窝额度自动顺延到下个迭代，请在这儿签字确认风险。”',
  },
  {
    bookId: 'fq-snap-2004',
    title: '《绑定改Bug系统后，我在星际靠修代码成团宠》',
    author: '星舰不要蓝屏',
    category: '科幻言情',
    tags: ['星际', '系统流', '硬核', '搞笑', '爽文'],
    abstract:
      '机甲发疯、星舰导航原地转圈、帝国元帅精神海频繁报错？温柠带着“万物热更新系统”空降星际，一杯奶茶钱修好顶级机甲死循环，硬生生把全帝国大佬处成了催更甲方。',
    score: 9.3,
    readCountText: '69.8万人在读',
    wordCountText: '38.1万字',
    status: '连载中',
    rankPosition: 2,
    channel: 'female',
    rankType: 'new',
    source: 'offline-snapshot',
    sampleText:
      '帝国首席机甲师红着眼眶：“我的SSS级机甲昨晚开始只肯跳广场舞！”温柠插上调试线扫了两秒：“别慌，上次更新有人把战斗姿态枚举值写偏了一位，我给你热更回来，记得五星好评。”',
  },
  {
    bookId: 'fq-snap-2005',
    title: '《弹幕求我别摆烂，可反派已经跪着喊姐了》',
    author: '摸鱼达人本鱼',
    category: '穿书甜宠',
    tags: ['穿书', '弹幕', '迪化流', '搞笑', '轻松'],
    abstract:
      '摆烂少女穿进末世黑化反派身边，只想囤好零食安稳过日子。谁知她的每一次躺平操作都被反派和弹幕过度解读成高深莫测的布局，反派甚至主动把基地钥匙双手奉上。',
    score: 9.5,
    readCountText: '133.6万人在读',
    wordCountText: '68.9万字',
    status: '连载中',
    rankPosition: 1,
    channel: 'female',
    rankType: 'hot',
    source: 'offline-snapshot',
    sampleText:
      '她只是懒得出门才随手在门口挂了块“今日休业”的木牌，结果路过的丧尸王愣是停在三米外沉思半小时，回头把整个异能小队吓退：“高人闭关，速撤！”',
  },
  {
    bookId: 'fq-snap-2006',
    title: '《穿进烂尾文当作者亲闺女，我现场手撕剧情线》',
    author: '绝不烂尾喵',
    category: '幻想言情',
    tags: ['穿书', '反套路', '搞笑', '对话玩梗', '完结高分'],
    abstract:
      '一觉醒来穿进自己随手画大饼的烂尾奇幻文，满世界角色举着火把找作者讨说法。女主亮出后台编辑权限，一边疯狂吐槽自己当年的中二设定，一边带全员把悲剧结局改成爆笑大团圆。',
    score: 9.6,
    readCountText: '112.4万人在读',
    wordCountText: '132.5万字',
    status: '已完结',
    rankPosition: 1,
    channel: 'female',
    rankType: 'complete',
    source: 'offline-snapshot',
    sampleText:
      '原男主咬牙切齿：“你当初为什么写我三步一咳血？”她尴尬挠头：“那不是显得你脆弱又深情嘛……行行行别拔剑，我现在就给你把肺结核属性删了，顺便送你个免疫感冒的Buff行不行？”',
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function pickString(obj: Record<string, unknown>, keys: readonly string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      return String(val);
    }
  }
  return '';
}

function pickNumber(obj: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
    if (typeof val === 'string' && val.trim().length > 0) {
      const parsed = Number(val.trim());
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return null;
}

function pickPositiveNumber(obj: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      return val;
    }
    if (typeof val === 'string' && val.trim().length > 0) {
      const parsed = Number(val.trim());
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return null;
}

function formatReadCount(
  rawText: string,
  readCountValue: number | null,
  hotValue: number | null,
): string {
  if (rawText.length > 0 && /\d/.test(rawText)) {
    return rawText.includes('在读') || rawText.includes('人气') || rawText.includes('热度')
      ? rawText
      : `${rawText}人在读`;
  }
  if (readCountValue !== null && readCountValue > 0) {
    if (readCountValue >= 10000) {
      return `${(readCountValue / 10000).toFixed(1)}万人在读`;
    }
    return `${Math.round(readCountValue)}人在读`;
  }
  if (hotValue !== null && hotValue > 0) {
    if (hotValue >= 10000) {
      return `${(hotValue / 10000).toFixed(1)}万热度`;
    }
    return `${Math.round(hotValue)}热度`;
  }
  return '热门在读';
}

function formatWordCount(
  rawText: string,
  numericValue: number | null,
  status: '连载中' | '已完结',
): string {
  if (rawText.length > 0) {
    return rawText.includes('字') ? rawText : `${rawText}字`;
  }
  if (numericValue !== null && numericValue > 0) {
    if (numericValue >= 10000) {
      return `${(numericValue / 10000).toFixed(1)}万字`;
    }
    return `${Math.round(numericValue)}字`;
  }
  return status === '已完结' ? '全本已完结' : '连载更新中';
}

function extractRawBookArray(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (!isRecord(payload)) {
    return [];
  }
  const directKeys = [
    'result',
    'ret_data',
    'book_list',
    'rank_list',
    'result_data',
    'list',
    'data_list',
    'items',
  ];
  for (const key of directKeys) {
    if (Array.isArray(payload[key])) {
      return payload[key];
    }
  }
  const data = payload.data;
  if (Array.isArray(data)) {
    return data;
  }
  if (isRecord(data)) {
    for (const key of directKeys) {
      if (Array.isArray(data[key])) {
        return data[key];
      }
    }
    if (Array.isArray(data.data)) {
      return data.data;
    }
    if (isRecord(data.data)) {
      for (const key of directKeys) {
        if (Array.isArray(data.data[key])) {
          return data.data[key];
        }
      }
    }
  }
  return [];
}

function extractHasMoreFlag(payload: unknown): boolean | null {
  if (!isRecord(payload) || !isRecord(payload.data)) {
    return null;
  }
  const raw = payload.data.has_more;
  if (typeof raw === 'boolean') {
    return raw;
  }
  if (typeof raw === 'number') {
    return raw > 0;
  }
  return null;
}

function extractNextOffset(
  payload: unknown,
  currentOffset: number,
  rawCount: number,
  mode: FanqieApiMode,
  limit: number,
): number {
  if (isRecord(payload) && isRecord(payload.data)) {
    const serverOffset = payload.data.offset;
    if (
      typeof serverOffset === 'number' &&
      Number.isFinite(serverOffset) &&
      Math.floor(serverOffset) > currentOffset
    ) {
      return Math.floor(serverOffset);
    }
  }
  if (mode === 'ranking') {
    return currentOffset + (rawCount > 0 ? rawCount : limit);
  }
  return currentOffset + rawCount;
}

function stripInlineHtml(raw: string): string {
  return raw.replace(/<\/?(?:em|strong|b|span|i)[^>]*>/gi, '');
}

function extractSideInfoBar(item: Record<string, unknown>): {
  category?: string;
  status?: string;
  readCountText?: string;
  scoreText?: string;
} {
  if (!isRecord(item.side_info_bar)) {
    return {};
  }
  const bar = item.side_info_bar;
  const result: {
    category?: string;
    status?: string;
    readCountText?: string;
    scoreText?: string;
  } = {};

  if (Array.isArray(bar.side_info)) {
    for (const entry of bar.side_info) {
      if (!isRecord(entry)) {
        continue;
      }
      const type = typeof entry.type === 'string' ? entry.type : '';
      const value = typeof entry.value === 'string' ? entry.value.trim() : '';
      if (!value) {
        continue;
      }
      if (type === 'category' && !result.category) {
        result.category = value;
      } else if (type === 'creation_status' && !result.status) {
        result.status = value;
      } else if (type === 'read_count' && !result.readCountText) {
        result.readCountText = value;
      }
    }
  }
  if (Array.isArray(bar.corner_info)) {
    for (const entry of bar.corner_info) {
      if (!isRecord(entry)) {
        continue;
      }
      const value = typeof entry.value === 'string' ? entry.value.trim() : '';
      if (entry.type === 'score' && value) {
        result.scoreText = value.replace(/分$/, '');
      }
    }
  }
  return result;
}

function computeTrendStats(books: readonly FanqieBook[]): {
  categoryStats: FanqieTrendStat[];
  tagStats: FanqieTrendStat[];
} {
  const catMap = new Map<string, number>();
  const tagMap = new Map<string, number>();

  for (const book of books) {
    const cat = book.category.trim();
    if (cat.length > 0) {
      catMap.set(cat, (catMap.get(cat) ?? 0) + 1);
    }
    for (const rawTag of book.tags) {
      const tag = rawTag.trim();
      if (tag.length > 0) {
        tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
      }
    }
  }

  const toSorted = (source: Map<string, number>, maxItems: number): FanqieTrendStat[] =>
    Array.from(source.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))
      .slice(0, maxItems);

  return {
    categoryStats: toSorted(catMap, 12),
    tagStats: toSorted(tagMap, 16),
  };
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeChannel(raw: unknown): FanqieChannel {
  if (raw === 'female' || raw === 'featured') {
    return raw;
  }
  return 'male';
}

function normalizeRankType(raw: unknown): FanqieRankType {
  if (
    raw === 'new' ||
    raw === 'hot' ||
    raw === 'complete' ||
    raw === 'rising' ||
    raw === 'curated'
  ) {
    return raw;
  }
  return 'read';
}

export class FanqieService {
  private readonly getConfig: () => Promise<FanqieApiConfig>;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly directoryFetcher?: (url: string, init: RequestInit) => Promise<Response>;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly directoryCache = new Map<string, DirectoryCacheEntry>();

  public constructor(
    getConfig: () => Promise<FanqieApiConfig>,
    options?: FanqieServiceOptions,
  ) {
    this.getConfig = getConfig;
    this.maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.retryBaseDelayMs = options?.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS;
    this.directoryFetcher = options?.directoryFetcher;
  }

  public clearDirectoryCache(): void {
    this.directoryCache.clear();
  }

  public decodeFanqiePuaText(raw: string): string {
    if (raw.length === 0) {
      return '';
    }
    let output = '';
    for (const ch of raw) {
      const code = ch.codePointAt(0);
      if (code === undefined) {
        continue;
      }
      if (code >= 0xe000 && code <= 0xf8ff) {
        const mapped = FANQIE_PUA_MAP[code];
        if (mapped !== undefined) {
          output += mapped;
        }
        continue;
      }
      if (code === 0x200b || code === 0x200c || code === 0x200d || code === 0xfeff) {
        continue;
      }
      output += ch;
    }
    return output
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  private buildRankingEndpoint(
    template: string,
    channel: FanqieChannel,
    rankType: FanqieRankType,
    limit: number,
    offset: number,
  ): string {
    const trimmed = template.trim();
    const normalizedTemplate =
      trimmed === LEGACY_FANQIE_RANKING_URL || trimmed === PREVIOUS_FANQIE_RANKING_URL
        ? DEFAULT_FANQIE_RANKING_URL
        : trimmed;
    const withVars = normalizedTemplate
      .replace(/\{limit\}/g, String(limit))
      .replace(/\{offset\}/g, String(offset))
      .replace(/\{channelType\}/g, CHANNEL_TYPE_MAP[channel])
      .replace(/\{gender\}/g, CHANNEL_TYPE_MAP[channel])
      .replace(/\{sideType\}/g, RANK_TYPE_MAP[rankType])
      .replace(/\{rankType\}/g, RANK_TYPE_MAP[rankType]);
    if (offset > 0 && !normalizedTemplate.includes('{offset}')) {
      return withVars.replace(/([?&])offset=\d+/, `$1offset=${offset}`);
    }
    return withVars;
  }

  private buildCategoryEndpoint(
    template: string | undefined,
    channel: FanqieChannel,
    categoryId: string,
    limit: number,
    offset: number,
  ): string {
    const base =
      template && template.trim().length > 0 ? template.trim() : DEFAULT_FANQIE_CATEGORY_URL;
    const genderCode = channel === 'female' ? '0' : '1';
    return base
      .replace(/\{gender\}/g, genderCode)
      .replace(/\{channelType\}/g, genderCode)
      .replace(/\{categoryId\}/g, encodeURIComponent(categoryId))
      .replace(/\{limit\}/g, String(limit))
      .replace(/\{offset\}/g, String(offset));
  }

  private buildSearchEndpoint(
    template: string | undefined,
    query: string,
    limit: number,
    offset: number,
  ): string {
    const base =
      template && template.trim().length > 0 ? template.trim() : DEFAULT_FANQIE_SEARCH_URL;
    return base
      .replace(/\{query\}/g, encodeURIComponent(query))
      .replace(/\{keyword\}/g, encodeURIComponent(query))
      .replace(/\{limit\}/g, String(limit))
      .replace(/\{offset\}/g, String(offset));
  }

  private parseTags(item: Record<string, unknown>): string[] {
    const rawTags =
      item.tags ??
      item.tag_list ??
      item.label_list ??
      item.category_v2 ??
      item.category_schema ??
      item.category;
    const collected: string[] = [];

    if (Array.isArray(rawTags)) {
      for (const entry of rawTags) {
        if (typeof entry === 'string') {
          const decoded = this.decodeFanqiePuaText(entry);
          if (decoded.length > 0) {
            collected.push(decoded);
          }
        } else if (isRecord(entry)) {
          const label = pickString(entry, ['name', 'tag_name', 'label', 'title']);
          const decoded = this.decodeFanqiePuaText(label);
          if (decoded.length > 0) {
            collected.push(decoded);
          }
        }
      }
    } else if (typeof rawTags === 'string' && rawTags.trim().length > 0) {
      const trimmed = rawTags.trim();
      if (trimmed.startsWith('[')) {
        try {
          const parsed: unknown = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            for (const entry of parsed) {
              if (isRecord(entry)) {
                const label = pickString(entry, ['name', 'tag_name', 'label']);
                const decoded = this.decodeFanqiePuaText(label);
                if (decoded.length > 0) {
                  collected.push(decoded);
                }
              } else if (typeof entry === 'string') {
                const decoded = this.decodeFanqiePuaText(entry);
                if (decoded.length > 0) {
                  collected.push(decoded);
                }
              }
            }
          }
        } catch {
          // fall through to delimiter split
        }
      }
      if (collected.length === 0) {
        for (const piece of trimmed.split(/[,，、|/\s]+/)) {
          const decoded = this.decodeFanqiePuaText(piece);
          if (decoded.length > 0) {
            collected.push(decoded);
          }
        }
      }
    }

    return Array.from(new Set(collected)).slice(0, 6);
  }

  private parseBookItems(
    rawItems: unknown[],
    channel: FanqieChannel,
    rankType: FanqieRankType,
    sourceLabel?: string,
    rankOffset = 0,
  ): FanqieBook[] {
    const parsed: FanqieBook[] = [];
    for (const rawEntry of rawItems) {
      if (!isRecord(rawEntry)) {
        continue;
      }
      const item = isRecord(rawEntry.book_info)
        ? rawEntry.book_info
        : isRecord(rawEntry.book)
          ? rawEntry.book
          : rawEntry;

      const rawTitle = stripInlineHtml(
        pickString(item, ['book_name', 'bookName', 'title', 'name']),
      );
      const title = this.decodeFanqiePuaText(rawTitle);
      if (title.length === 0) {
        continue;
      }

      const sideInfo = extractSideInfoBar(item);
      const bookId =
        pickString(item, ['book_id', 'bookId', 'id']) ||
        `fq-live-${channel}-${rankType}-${rankOffset + parsed.length + 1}`;
      const author =
        this.decodeFanqiePuaText(
          stripInlineHtml(pickString(item, ['author', 'author_name', 'writer_name'])),
        ) || '番茄签约作者';
      const rawCategory = this.decodeFanqiePuaText(
        pickString(item, ['category', 'sub_category', 'genre']) || sideInfo.category || '',
      );
      const categoryParts = rawCategory
        .split(/[,，、|/]+/)
        .map((part) => part.trim())
        .filter((part) => part.length > 0 && !/^\d+$/.test(part));
      const category = categoryParts[0] ?? '脑洞热榜';
      const abstract =
        this.decodeFanqiePuaText(
          stripInlineHtml(pickString(item, ['abstract', 'intro', 'description', 'summary'])),
        ) || '暂无公开简介，可导入首章正文进行深度拆书分析。';
      const parsedTags = this.parseTags(item);
      const mergedTags = Array.from(
        new Set([...parsedTags, ...categoryParts].filter((tag) => !/^\d+$/.test(tag))),
      ).slice(0, 6);
      const rawScore =
        pickNumber(item, ['score', 'rating', 'book_score']) ??
        (sideInfo.scoreText ? Number(sideInfo.scoreText) : null);
      const score =
        rawScore !== null && Number.isFinite(rawScore) && rawScore > 0
          ? Math.min(10, Math.max(1, Number(rawScore.toFixed(1))))
          : 9.1;
      const creationStatus = pickString(item, ['creation_status', 'status']) || sideInfo.status || '';
      const status: '连载中' | '已完结' =
        rankType === 'complete' ||
        creationStatus === '0' ||
        creationStatus.includes('完结')
          ? '已完结'
          : '连载中';
      const hotValue = pickPositiveNumber(item, ['hot', 'hot_value']);
      const addBookshelfCount = pickPositiveNumber(item, ['add_bookshelf_count']);
      const readCountText = formatReadCount(
        this.decodeFanqiePuaText(
          pickString(item, ['read_count_text', 'sub_info']) || sideInfo.readCountText || '',
        ),
        pickPositiveNumber(item, ['read_count', 'toutiao_click_rate', 'read_cnt']) ??
          addBookshelfCount,
        hotValue,
      );
      const wordCountText = formatWordCount(
        this.decodeFanqiePuaText(pickString(item, ['word_count_text'])),
        pickPositiveNumber(item, ['word_number', 'word_count']),
        status,
      );

      const sampleRaw = pickString(item, ['sample_text', 'first_chapter_preview']);
      const sampleText = sampleRaw.length > 0 ? this.decodeFanqiePuaText(sampleRaw) : undefined;
      const coverUrlRaw = pickString(item, ['thumb_url', 'cover_url', 'book_cover']);
      const coverUrl = isValidHttpUrl(coverUrlRaw) ? coverUrlRaw : undefined;
      const rankPosition = rankOffset + parsed.length + 1;

      parsed.push({
        bookId,
        title,
        author,
        category,
        tags:
          mergedTags.length > 0
            ? mergedTags
            : [category, channel === 'female' ? '女频热门' : '男频热门'],
        abstract,
        score,
        readCountText,
        wordCountText,
        status,
        rankPosition,
        channel,
        rankType,
        source: 'live-api',
        ...(sampleText !== undefined ? { sampleText } : {}),
        ...(coverUrl !== undefined ? { coverUrl } : {}),
        ...(sourceLabel ? { sourceLabel, matchedSources: [`${sourceLabel} #${rankPosition}`] } : {}),
        ...(addBookshelfCount !== null ? { addBookshelfCount } : {}),
        ...(hotValue !== null ? { hotValue } : {}),
      });
    }
    return parsed;
  }

  private filterByKeyword(books: FanqieBook[], keyword: string): FanqieBook[] {
    const query = keyword.trim().toLowerCase();
    if (query.length === 0) {
      return books.map((book) => ({ ...book }));
    }
    const tokens = query.split(/\s+/).filter((token) => token.length > 0);
    const matched = books.filter((book) => {
      const haystack = [
        book.title,
        book.author,
        book.category,
        book.abstract,
        book.tags.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
    return matched.map((book, idx) => ({ ...book, rankPosition: idx + 1 }));
  }

  private getSnapshotBooks(
    channel: FanqieChannel,
    rankType: FanqieRankType,
    limit: number,
    keyword: string,
    categoryFilterName?: string,
  ): FanqieBook[] {
    const channelBooks =
      channel === 'featured'
        ? [...CURATED_FANQIE_SNAPSHOT]
        : CURATED_FANQIE_SNAPSHOT.filter((book) => book.channel === channel);
    const exactRank = channelBooks.filter((book) => book.rankType === rankType);
    const otherRanks = channelBooks.filter((book) => book.rankType !== rankType);
    const ordered = [...exactRank, ...otherRanks];
    const categoryMatched = categoryFilterName
      ? ordered.filter(
          (book) =>
            book.category.includes(categoryFilterName) ||
            book.tags.some((tag) => tag.includes(categoryFilterName)),
        )
      : ordered;
    const pool = categoryMatched.length > 0 ? categoryMatched : ordered;
    const label = categoryFilterName
      ? `离线快照·${categoryFilterName}`
      : `离线快照·${CHANNEL_LABEL_MAP[channel]}·${RANK_LABEL_MAP[rankType]}`;

    const combined = pool.map((book, idx) => ({
      ...book,
      tags: [...book.tags],
      rankType: book.rankType === rankType ? book.rankType : rankType,
      rankPosition: idx + 1,
      source: 'offline-snapshot' as const,
      sourceLabel: label,
      matchedSources: [`${label} #${idx + 1}`],
    }));

    const filtered = this.filterByKeyword(combined, keyword);
    return filtered.slice(0, limit);
  }

  private nextAllowedAt = 0;

  private async enforceRateLimit(minIntervalMs: number): Promise<void> {
    if (minIntervalMs <= 0) {
      this.nextAllowedAt = Date.now();
      return;
    }
    const now = Date.now();
    const scheduledAt = Math.max(now, this.nextAllowedAt);
    this.nextAllowedAt = scheduledAt + minIntervalMs;
    const waitMs = scheduledAt - now;
    if (waitMs > 0) {
      await sleep(waitMs);
    }
  }

  private async fetchWithRetry(
    endpoint: string,
    timeoutMs: number,
    customFetch?: (url: string, init: RequestInit) => Promise<Response>,
  ): Promise<unknown> {
    let lastError: Error = new Error('未知抓取错误');
    const doFetch = customFetch ?? ((url: string, init: RequestInit) => fetch(url, init));

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (attempt > 0) {
        const delay = this.retryBaseDelayMs * Math.pow(2, attempt - 1);
        await sleep(delay);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);

      try {
        const response = await doFetch(endpoint, {
          method: 'GET',
          headers: {
            'User-Agent': DEFAULT_USER_AGENT,
            Accept: 'application/json, text/plain, */*',
            'Accept-Language': 'zh-CN,zh;q=0.9',
          },
          signal: controller.signal,
        });

        if (response.status === 429 || response.status >= 500) {
          lastError = new Error(`远端服务返回 HTTP ${response.status}`);
          continue;
        }
        if (!response.ok) {
          throw new Error(`远端接口拒绝访问（HTTP ${response.status}）`);
        }

        const text = await response.text();
        try {
          return JSON.parse(text) as unknown;
        } catch {
          throw new Error('远端响应非有效 JSON（可能触发风控或接口格式已变更）');
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          lastError = new Error(`请求超时（>${timeoutMs}ms）`);
          continue;
        }
        const message = err instanceof Error ? err.message : '网络请求异常';
        const isNonRetryable =
          message.includes('拒绝访问') || message.includes('非有效 JSON');
        if (isNonRetryable) {
          throw new Error(message);
        }
        lastError = new Error(message);
      } finally {
        clearTimeout(timer);
      }
    }

    throw lastError;
  }

  private setCacheEntry(key: string, entry: CacheEntry): void {
    const now = Date.now();
    for (const [existingKey, existingValue] of this.cache.entries()) {
      if (existingValue.expiresAt <= now) {
        this.cache.delete(existingKey);
      }
    }
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }
    while (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      this.cache.delete(oldestKey);
    }
    this.cache.set(key, entry);
  }

  public async fetchRanking(req: FanqieFetchRequest): Promise<FanqieFetchResponse> {
    const config = await this.getConfig();
    const mode: FanqieApiMode =
      req.mode === 'category' || req.mode === 'search' ? req.mode : 'ranking';
    const channel = normalizeChannel(req.channel);
    const rankType = normalizeRankType(req.rankType);
    const limit = Math.min(50, Math.max(1, Math.round(req.limit ?? 20)));
    const offset = Math.max(0, Math.round(req.offset ?? 0));
    const pages = Math.min(5, Math.max(1, Math.round(req.pages ?? 1)));
    const keyword = (req.keyword ?? '').trim();
    const categoryId = (req.categoryId ?? '').trim() || (channel === 'female' ? '267' : '257');
    const forceRefresh = Boolean(req.forceRefresh);

    const categoryMeta = FANQIE_CATEGORIES.find((item) => item.id === categoryId);
    const effectiveChannel: FanqieChannel =
      mode === 'category' && categoryMeta ? categoryMeta.channel : channel;
    const sourceLabel =
      mode === 'category'
        ? `${effectiveChannel === 'female' ? '女频' : '男频'}分类·${categoryMeta?.name ?? categoryId}`
        : mode === 'search'
          ? `公开搜书·${keyword || '热门'}`
          : `${CHANNEL_LABEL_MAP[channel]}·${RANK_LABEL_MAP[rankType]}`;

    const buildPageUrl = (pageOffset: number): string => {
      if (mode === 'category') {
        return this.buildCategoryEndpoint(
          config.categoryApiTemplate,
          effectiveChannel,
          categoryId,
          limit,
          pageOffset,
        );
      }
      if (mode === 'search') {
        return this.buildSearchEndpoint(
          config.searchApiTemplate,
          keyword || '穿书',
          limit,
          pageOffset,
        );
      }
      return this.buildRankingEndpoint(
        config.rankingApiTemplate,
        channel,
        rankType,
        limit,
        pageOffset,
      );
    };

    const apiEndpoint = buildPageUrl(offset);
    const totalLimit = limit * pages;
    const cacheKey = `${mode}:${effectiveChannel}:${rankType}:${categoryId}:${mode === 'search' ? keyword : ''}:${limit}:${offset}:${pages}:${apiEndpoint}`;

    if (!forceRefresh) {
      const cached = this.cache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        const resultBooks =
          mode === 'search'
            ? cached.books.slice(0, totalLimit)
            : this.filterByKeyword(cached.books, keyword).slice(0, totalLimit);
        const stats = computeTrendStats(resultBooks);
        return {
          books: resultBooks,
          fetchedAt: cached.fetchedAt,
          source: 'cached',
          apiEndpoint,
          mode,
          hasMore: cached.hasMore,
          nextOffset: cached.nextOffset,
          categoryStats: stats.categoryStats,
          tagStats: stats.tagStats,
        };
      }
    }

    try {
      if (!isValidHttpUrl(apiEndpoint)) {
        throw new Error('接口地址不是有效的 HTTP/HTTPS URL');
      }

      const timeoutMs = Math.min(30000, Math.max(500, config.timeoutMs || 8000));
      const seenIds = new Set<string>();
      const aggregatedBooks: FanqieBook[] = [];
      let currentOffset = offset;
      let hasMore = false;
      let partialWarning: string | undefined;

      for (let page = 0; page < pages; page += 1) {
        const pageUrl = buildPageUrl(currentOffset);
        let payload: unknown;
        try {
          await this.enforceRateLimit(Math.max(0, config.minIntervalMs));
          payload = await this.fetchWithRetry(pageUrl, timeoutMs);
        } catch (pageErr: unknown) {
          if (page > 0 && aggregatedBooks.length > 0) {
            const pageReason = pageErr instanceof Error ? pageErr.message : '网络异常';
            partialWarning = `第 ${page + 1} 页翻页抓取受限（${pageReason}），已保留前 ${page} 页共 ${aggregatedBooks.length} 本实时书目。`;
            hasMore = false;
            break;
          }
          throw pageErr;
        }

        const rawItems = extractRawBookArray(payload);
        const parsedPage = this.parseBookItems(
          rawItems,
          effectiveChannel,
          rankType,
          sourceLabel,
          offset + aggregatedBooks.length,
        );

        let addedInPage = 0;
        for (const book of parsedPage) {
          if (!seenIds.has(book.bookId)) {
            seenIds.add(book.bookId);
            aggregatedBooks.push({
              ...book,
              rankPosition: offset + aggregatedBooks.length + 1,
            });
            addedInPage += 1;
          }
        }

        const apiHasMore = extractHasMoreFlag(payload);
        currentOffset = extractNextOffset(
          payload,
          currentOffset,
          rawItems.length,
          mode,
          limit,
        );
        hasMore =
          mode === 'ranking'
            ? addedInPage > 0 && rawItems.length >= Math.min(limit, 20)
            : apiHasMore === true || (apiHasMore === null && addedInPage >= limit);

        if (addedInPage === 0 || !hasMore) {
          break;
        }
      }

      if (aggregatedBooks.length === 0) {
        throw new Error('远端接口未返回可解析的书目数据');
      }

      const fetchedAt = new Date().toISOString();
      if (!partialWarning) {
        this.setCacheEntry(cacheKey, {
          books: aggregatedBooks,
          fetchedAt,
          expiresAt: Date.now() + CACHE_TTL_MS,
          hasMore,
          nextOffset: currentOffset,
        });
      }

      const finalBooks =
        mode === 'search'
          ? aggregatedBooks.slice(0, totalLimit)
          : this.filterByKeyword(aggregatedBooks, keyword).slice(0, totalLimit);
      const stats = computeTrendStats(finalBooks);

      return {
        books: finalBooks,
        fetchedAt,
        source: 'live-api',
        apiEndpoint,
        mode,
        hasMore,
        nextOffset: currentOffset,
        categoryStats: stats.categoryStats,
        tagStats: stats.tagStats,
        ...(partialWarning ? { warning: partialWarning } : {}),
      };
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : '远端连接异常';
      if (!config.enableOfflineFallback) {
        throw new Error(`番茄榜单抓取失败：${reason}`);
      }

      const snapshotBooks = this.getSnapshotBooks(
        effectiveChannel,
        rankType,
        totalLimit,
        keyword,
        mode === 'category' ? categoryMeta?.name : undefined,
      );
      const stats = computeTrendStats(snapshotBooks);

      return {
        books: snapshotBooks,
        fetchedAt: new Date().toISOString(),
        source: 'offline-snapshot',
        apiEndpoint,
        mode,
        hasMore: false,
        nextOffset: offset,
        categoryStats: stats.categoryStats,
        tagStats: stats.tagStats,
        warning: `实时接口抓取受限（${reason}），已自动切换至内置番茄热门趋势快照，离线同样可拆书与融书。`,
      };
    }
  }

  public async fetchAllPublicApis(req: FanqieBatchRequest): Promise<FanqieBatchResponse> {
    const startedAt = Date.now();
    const pagesPerSource = Math.min(3, Math.max(1, Math.round(req.pagesPerSource ?? 1)));
    const limitPerPage = Math.min(50, Math.max(5, Math.round(req.limitPerPage ?? 30)));
    const keyword = (req.keyword ?? '').trim();
    const forceRefresh = Boolean(req.forceRefresh);

    interface BatchTask {
      readonly id: string;
      readonly label: string;
      readonly apiType: 'ranking' | 'category';
      readonly fetchReq: FanqieFetchRequest;
    }

    const tasks: BatchTask[] = [];
    const seenTaskIds = new Set<string>();

    for (const rawChannel of req.channels) {
      const channel = normalizeChannel(rawChannel);
      for (const rawRank of req.rankTypes) {
        const rankType = normalizeRankType(rawRank);
        const taskId = `rank:${channel}:${rankType}`;
        if (seenTaskIds.has(taskId)) {
          continue;
        }
        seenTaskIds.add(taskId);
        tasks.push({
          id: taskId,
          label: `${CHANNEL_LABEL_MAP[channel]}·${RANK_LABEL_MAP[rankType]}`,
          apiType: 'ranking',
          fetchReq: {
            mode: 'ranking',
            channel,
            rankType,
            limit: limitPerPage,
            pages: pagesPerSource,
            offset: 0,
            forceRefresh,
          },
        });
      }
    }

    for (const rawCategoryId of req.categoryIds) {
      const categoryId = rawCategoryId.trim();
      if (categoryId.length === 0) {
        continue;
      }
      const taskId = `cat:${categoryId}`;
      if (seenTaskIds.has(taskId)) {
        continue;
      }
      seenTaskIds.add(taskId);
      const meta = FANQIE_CATEGORIES.find((item) => item.id === categoryId);
      const channel: FanqieChannel = meta?.channel ?? 'male';
      tasks.push({
        id: taskId,
        label: `${channel === 'female' ? '女频' : '男频'}分类·${meta?.name ?? categoryId}`,
        apiType: 'category',
        fetchReq: {
          mode: 'category',
          channel,
          rankType: 'read',
          categoryId,
          limit: limitPerPage,
          pages: pagesPerSource,
          offset: 0,
          forceRefresh,
        },
      });
    }

    if (tasks.length === 0) {
      throw new Error('请至少选择一个公开榜单或题材分类再执行批量聚合抓取');
    }

    const sourceReports: FanqieBatchSourceReport[] = new Array(tasks.length);
    const rawBooksByTask: FanqieBook[][] = new Array(tasks.length);
    let cursor = 0;

    const worker = async (): Promise<void> => {
      while (cursor < tasks.length) {
        const currentIndex = cursor;
        cursor += 1;
        const task = tasks[currentIndex];
        try {
          const response = await this.fetchRanking(task.fetchReq);
          rawBooksByTask[currentIndex] = response.books;
          sourceReports[currentIndex] = {
            id: task.id,
            label: task.label,
            apiType: task.apiType,
            endpoint: response.apiEndpoint,
            status: response.source,
            count: response.books.length,
            ...(response.warning ? { error: response.warning } : {}),
          };
        } catch (err: unknown) {
          rawBooksByTask[currentIndex] = [];
          sourceReports[currentIndex] = {
            id: task.id,
            label: task.label,
            apiType: task.apiType,
            endpoint: '',
            status: 'failed',
            count: 0,
            error: err instanceof Error ? err.message : '抓取失败',
          };
        }
      }
    };

    const workerCount = Math.min(MAX_BATCH_CONCURRENCY, tasks.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker()));

    let rawTotalCount = 0;
    const mergedMap = new Map<string, FanqieBook>();

    for (let i = 0; i < tasks.length; i += 1) {
      const taskBooks = rawBooksByTask[i] ?? [];
      const taskLabel = tasks[i].label;
      rawTotalCount += taskBooks.length;

      for (const book of taskBooks) {
        const sourceTag = `${taskLabel} #${book.rankPosition}`;
        const existing = mergedMap.get(book.bookId);
        if (!existing) {
          mergedMap.set(book.bookId, {
            ...book,
            tags: [...book.tags],
            sourceLabel: taskLabel,
            matchedSources: [sourceTag],
          });
          continue;
        }

        const matched = existing.matchedSources ? [...existing.matchedSources] : [];
        if (!matched.includes(sourceTag)) {
          matched.push(sourceTag);
        }
        const mergedTags = Array.from(new Set([...existing.tags, ...book.tags])).slice(0, 8);
        const betterAuthor =
          existing.author === '番茄签约作者' && book.author !== '番茄签约作者'
            ? book.author
            : existing.author;
        const betterAbstract =
          book.abstract.length > existing.abstract.length ? book.abstract : existing.abstract;
        const betterWordCount =
          existing.wordCountText.includes('万字') || !book.wordCountText.includes('万字')
            ? existing.wordCountText
            : book.wordCountText;

        mergedMap.set(book.bookId, {
          ...existing,
          author: betterAuthor,
          abstract: betterAbstract,
          wordCountText: betterWordCount,
          score: Math.max(existing.score, book.score),
          rankPosition: Math.min(existing.rankPosition, book.rankPosition),
          tags: mergedTags,
          coverUrl: existing.coverUrl ?? book.coverUrl,
          hotValue: Math.max(existing.hotValue ?? 0, book.hotValue ?? 0) || undefined,
          matchedSources: matched,
        });
      }
    }

    const sortedUnique = Array.from(mergedMap.values())
      .sort((a, b) => {
        const hitDiff = (b.matchedSources?.length ?? 1) - (a.matchedSources?.length ?? 1);
        if (hitDiff !== 0) {
          return hitDiff;
        }
        if (a.rankPosition !== b.rankPosition) {
          return a.rankPosition - b.rankPosition;
        }
        return b.score - a.score;
      })
      .map((book, idx) => ({
        ...book,
        rankPosition: idx + 1,
      }));

    const finalBooks = keyword.length > 0 ? this.filterByKeyword(sortedUnique, keyword) : sortedUnique;
    const stats = computeTrendStats(finalBooks);
    const liveCount = sourceReports.filter(
      (r) => r.status === 'live-api' || r.status === 'cached',
    ).length;
    const failedOrFallback = sourceReports.length - liveCount;
    const warning =
      failedOrFallback > 0
        ? `本次共调度 ${sourceReports.length} 个公开接口：${liveCount} 个实时/缓存命中，${failedOrFallback} 个已自动降级或失败。`
        : undefined;

    return {
      books: finalBooks,
      rawTotalCount,
      uniqueCount: finalBooks.length,
      sourceReports,
      categoryStats: stats.categoryStats,
      tagStats: stats.tagStats,
      fetchedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      ...(warning ? { warning } : {}),
    };
  }

  private setDirectoryCacheEntry(key: string, entry: DirectoryCacheEntry): void {
    const now = Date.now();
    for (const [existingKey, existingValue] of this.directoryCache.entries()) {
      if (existingValue.expiresAt <= now) {
        this.directoryCache.delete(existingKey);
      }
    }
    if (this.directoryCache.has(key)) {
      this.directoryCache.delete(key);
    }
    while (this.directoryCache.size >= MAX_DIRECTORY_CACHE_ENTRIES) {
      const oldestKey = this.directoryCache.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      this.directoryCache.delete(oldestKey);
    }
    this.directoryCache.set(key, entry);
  }

  private buildOfflineSnapshotDirectory(bookId: string): FanqieBookDirectoryResponse {
    const matched = CURATED_FANQIE_SNAPSHOT.find((b) => b.bookId === bookId);
    const cleanTitle = (matched?.title ?? '示例作品').replace(/^《|》$/g, '').trim();
    const volumeName = '第一卷：离线示例试读卷';
    const sampleTitles = [
      `第1章 开局异变：${cleanTitle.slice(0, 12)}`,
      '第2章 金手指初显，反派集体破防',
      '第3章 首次降维打脸与核心钩子引爆',
      '第4章 迪化脑补升级，全员开始怀疑人生',
      '第5章 更大副本开启，前十章高潮收束',
    ];
    const chapters: FanqieChapterMeta[] = sampleTitles.map((title, idx) => ({
      itemId: `${bookId}-ch-${idx + 1}`,
      order: idx + 1,
      title,
      volumeName,
      isFreeWebPreview: true,
      needPay: false,
      readerUrl: '',
    }));
    return {
      bookId,
      bookUrl: 'https://fanqienovel.com/',
      volumes: [volumeName],
      chapters,
      totalChapters: chapters.length,
      freePreviewCount: chapters.length,
      latestChapterTitle: chapters[chapters.length - 1]?.title,
      source: 'offline-snapshot',
      fetchedAt: new Date().toISOString(),
      warning: '当前为内置离线参考样例书目，以下展示结构化示例章纲与内置开篇节选。',
    };
  }

  private parseDirectoryPayload(
    bookId: string,
    payload: unknown,
  ): FanqieBookDirectoryResponse {
    const fetchedAt = new Date().toISOString();
    const bookUrl = `https://fanqienovel.com/page/${encodeURIComponent(bookId)}`;
    const data = isRecord(payload) && isRecord(payload.data) ? payload.data : payload;
    const volumeNames: string[] = [];
    if (isRecord(data) && Array.isArray(data.volumeNameList)) {
      for (const rawVol of data.volumeNameList) {
        if (typeof rawVol === 'string' && rawVol.trim().length > 0) {
          volumeNames.push(this.decodeFanqiePuaText(rawVol));
        }
      }
    }

    const chapters: FanqieChapterMeta[] = [];
    const seenVolumes = new Set<string>(volumeNames);

    const pushRawChapter = (rawCh: unknown, fallbackVolume: string): void => {
      if (!isRecord(rawCh)) {
        return;
      }
      const itemId = pickString(rawCh, ['itemId', 'item_id', 'chapter_id', 'id']);
      const rawTitle = pickString(rawCh, ['title', 'chapter_title', 'name']);
      const title = this.decodeFanqiePuaText(rawTitle);
      if (!itemId || title.length === 0) {
        return;
      }
      const volRaw = this.decodeFanqiePuaText(
        pickString(rawCh, ['volume_name', 'volumeName']),
      );
      const volumeName = volRaw || fallbackVolume || '第一卷：默认';
      if (!seenVolumes.has(volumeName)) {
        seenVolumes.add(volumeName);
        volumeNames.push(volumeName);
      }

      const parsedOrder = pickPositiveNumber(rawCh, [
        'realChapterOrder',
        'chapter_order',
        'order',
      ]);
      const order = parsedOrder !== null ? Math.floor(parsedOrder) : chapters.length + 1;

      const passTimeNum = pickPositiveNumber(rawCh, [
        'firstPassTime',
        'first_pass_time',
        'updateTime',
      ]);
      let publishedAt: string | undefined;
      if (passTimeNum !== null && passTimeNum > 1_000_000_000) {
        const ms = passTimeNum > 1_000_000_000_000 ? passTimeNum : passTimeNum * 1000;
        const dt = new Date(ms);
        if (!Number.isNaN(dt.getTime())) {
          publishedAt = dt.toISOString();
        }
      }

      const needPay =
        rawCh.needPay === 1 ||
        rawCh.needPay === true ||
        rawCh.isPaidPublication === true ||
        rawCh.isPaidStory === true;
      const isLocked =
        rawCh.isChapterLock === true || rawCh.isChapterLock === 1;
      const isFreeWebPreview = !isLocked && !needPay;

      chapters.push({
        itemId,
        order,
        title,
        volumeName,
        ...(publishedAt ? { publishedAt } : {}),
        isFreeWebPreview,
        needPay,
        readerUrl: `https://fanqienovel.com/reader/${encodeURIComponent(itemId)}`,
      });
    };

    if (isRecord(data) && Array.isArray(data.chapterListWithVolume)) {
      data.chapterListWithVolume.forEach((volGroup, volIndex) => {
        const fallbackVol = volumeNames[volIndex] ?? `第${volIndex + 1}卷`;
        if (Array.isArray(volGroup)) {
          for (const ch of volGroup) {
            pushRawChapter(ch, fallbackVol);
          }
        }
      });
    } else if (isRecord(data)) {
      const flatList = data.chapterList ?? data.item_data_list ?? data.chapters;
      if (Array.isArray(flatList)) {
        for (const ch of flatList) {
          pushRawChapter(ch, volumeNames[0] ?? '第一卷：默认');
        }
      }
    }

    const freePreviewCount = chapters.filter((ch) => ch.isFreeWebPreview).length;
    const latest = chapters[chapters.length - 1];

    return {
      bookId,
      bookUrl,
      volumes: volumeNames.length > 0 ? volumeNames : ['第一卷：默认'],
      chapters,
      totalChapters: chapters.length,
      freePreviewCount,
      ...(latest ? { latestChapterTitle: latest.title } : {}),
      ...(latest?.publishedAt ? { latestUpdatedAt: latest.publishedAt } : {}),
      source: 'live-api',
      fetchedAt,
      ...(chapters.length === 0
        ? { warning: '番茄公开目录接口暂未返回章节条目，可直接点击前往番茄官网查看。' }
        : {}),
    };
  }

  /**
   * 获取番茄小说公开章节目录元数据（严格仅读取公开目录，不绕过付费或抓取受保护正文）。
   */
  public async fetchBookDirectory(
    rawBookId: string,
    forceRefresh = false,
  ): Promise<FanqieBookDirectoryResponse> {
    const bookId = rawBookId.trim();
    if (bookId.length === 0) {
      throw new Error('缺少有效的书籍 ID');
    }

    if (
      bookId.startsWith('fq-snap-') ||
      CURATED_FANQIE_SNAPSHOT.some((item) => item.bookId === bookId)
    ) {
      return this.buildOfflineSnapshotDirectory(bookId);
    }

    if (!forceRefresh) {
      const cached = this.directoryCache.get(bookId);
      if (cached && cached.expiresAt > Date.now()) {
        return {
          ...cached.response,
          source: 'cached',
        };
      }
    }

    const config = await this.getConfig();
    const endpoint = DEFAULT_FANQIE_DIRECTORY_URL.replace(
      /\{bookId\}/g,
      encodeURIComponent(bookId),
    );
    await this.enforceRateLimit(config.minIntervalMs);
    const payload = await this.fetchWithRetry(
      endpoint,
      config.timeoutMs,
      this.directoryFetcher,
    );
    const parsed = this.parseDirectoryPayload(bookId, payload);

    if (parsed.chapters.length > 0) {
      this.setDirectoryCacheEntry(bookId, {
        response: parsed,
        expiresAt: Date.now() + DIRECTORY_CACHE_TTL_MS,
      });
    }

    return parsed;
  }

  /**
   * 依据用户选中的单本主书，自动分析题材/标签/核心意象，从本地书池 + 番茄公开分类与搜书接口
   * 智能推荐高契合度相近/互补融书搭档，供用户自由勾选进入融书台。
   */
  public async recommendFusionCompanions(
    req: FusionRecommendRequest,
    deconstructedBookIds: ReadonlySet<string> = new Set(),
  ): Promise<FusionRecommendResponse> {
    const seed = req.seedBook;
    const limit = Math.min(12, Math.max(4, Math.round(req.limit ?? 8)));
    const cleanSeedTitle = seed.title.replace(/^《|》$/g, '').trim() || seed.title;
    const seedNormTitle = cleanSeedTitle.replace(/[\s，。！？：；、,.!?:;《》]/g, '').toLowerCase();
    const seedCorpus = `${cleanSeedTitle} ${seed.category} ${seed.tags.join(' ')} ${seed.abstract}`;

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

    const detectCluster = (text: string): { id: string; label: string; categoryIds: readonly string[] } => {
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
    };

    const seedCluster = detectCluster(seedCorpus);

    // 匹配最贴合的 1-2 个番茄公开分类子榜 ID
    const matchedCatIds: string[] = [];
    for (const cat of FANQIE_CATEGORIES) {
      if (
        cat.name === seed.category ||
        seed.tags.some((t) => t === cat.name || cat.name.includes(t) || t.includes(cat.name))
      ) {
        if (!matchedCatIds.includes(cat.id)) {
          matchedCatIds.push(cat.id);
        }
      }
    }
    for (const cid of seedCluster.categoryIds) {
      if (matchedCatIds.length >= 2) {
        break;
      }
      if (!matchedCatIds.includes(cid)) {
        matchedCatIds.push(cid);
      }
    }
    const targetCategoryIds = matchedCatIds.slice(0, 2);
    const matchedCategoryNames = targetCategoryIds
      .map((id) => FANQIE_CATEGORIES.find((c) => c.id === id)?.name)
      .filter((n): n is string => Boolean(n));

    // 提取核心主题关键词（用于公开搜索补充 & 相似度打分）
    const motifRegex =
      /东方玄幻|传统玄幻|玄幻脑洞|东方仙侠|规则怪谈|无限流|恐怖游戏|都市高武|都市脑洞|都市商战|现言脑洞|古言脑洞|宫斗宅斗|科幻末世|游戏异界|历史脑洞|神通|异骨|血脉|修仙|宗门|剑道|炼丹|镇魔|野神|香火|灵异|诡异|惊悚|副本|神豪|暴富|商战|福布斯|挖矿|词条|面板|系统|穿越|穿书|重生|迪化|幕后|群像|无女主|种田|基建|权谋|甜宠|读心|弹幕|快穿|末世|废土|星际|机甲|架空/g;
    const rawMotifs = [
      seed.category.trim(),
      ...seed.tags.map((t) => t.trim()),
      ...(seedCorpus.match(motifRegex) ?? []),
    ].filter((k) => k.length >= 2 && k !== '脑洞热榜');
    const extractedKeywords = Array.from(new Set(rawMotifs)).slice(0, 6);

    // 收集候选池：本地已载入池 + 实时公开分类子榜 + 1 次关键词公开搜书
    const mergedCandidates = new Map<string, FanqieBook>();
    const addCandidate = (b: FanqieBook): void => {
      if (b.bookId === seed.bookId) {
        return;
      }
      const norm = b.title.replace(/[\s，。！？：；、,.!?:;《》]/g, '').toLowerCase();
      if (!norm || norm === seedNormTitle) {
        return;
      }
      if (!mergedCandidates.has(b.bookId)) {
        mergedCandidates.set(b.bookId, b);
      }
    };

    for (const poolBook of req.candidatePool ?? []) {
      addCandidate(poolBook);
    }

    let liveHitCount = 0;
    let cachedHitCount = 0;
    const warnings: string[] = [];

    for (const cid of targetCategoryIds) {
      const catMeta = FANQIE_CATEGORIES.find((c) => c.id === cid);
      try {
        const res = await this.fetchRanking({
          mode: 'category',
          channel: catMeta?.channel ?? seed.channel ?? 'male',
          rankType: 'read',
          categoryId: cid,
          limit: 20,
          pages: 1,
        });
        if (res.source === 'live-api') liveHitCount += 1;
        else if (res.source === 'cached') cachedHitCount += 1;
        for (const b of res.books) {
          addCandidate(b);
        }
      } catch (err: unknown) {
        warnings.push(err instanceof Error ? err.message : '分类推荐拉取失败');
      }
    }

    const searchKeyword =
      extractedKeywords.find((k) => k.length >= 2 && !matchedCategoryNames.includes(k)) ??
      extractedKeywords[0];
    if (searchKeyword) {
      try {
        const searchRes = await this.fetchRanking({
          mode: 'search',
          channel: seed.channel ?? 'male',
          rankType: 'read',
          keyword: searchKeyword,
          limit: 12,
          pages: 1,
        });
        if (searchRes.source === 'live-api') liveHitCount += 1;
        else if (searchRes.source === 'cached') cachedHitCount += 1;
        for (const b of searchRes.books) {
          addCandidate(b);
        }
      } catch {
        // 搜书补充失败不影响分类推荐结果
      }
    }

    // 如果离线且候选池仍偏少，补入内置快照书目保证离线也能正常推荐
    if (mergedCandidates.size < 4) {
      for (const snap of CURATED_FANQIE_SNAPSHOT) {
        addCandidate(snap);
      }
    }

    const seedTagSet = new Set(
      [seed.category, ...seed.tags]
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0),
    );
    const seedKeywordSet = new Set(extractedKeywords.map((k) => k.toLowerCase()));

    const scoredAll: FusionRecommendationItem[] = [];
    for (const cand of mergedCandidates.values()) {
      const candCorpus = `${cand.title} ${cand.category} ${cand.tags.join(' ')} ${cand.abstract}`;
      const candCluster = detectCluster(candCorpus);
      const sameCluster = candCluster.id === seedCluster.id && seedCluster.id !== 'general';
      const exactCategory =
        cand.category.trim().length > 0 &&
        seed.category.trim().length > 0 &&
        (cand.category.trim() === seed.category.trim() ||
          cand.tags.some((t) => t.trim() === seed.category.trim()) ||
          seed.tags.some((t) => t.trim() === cand.category.trim()));

      const sharedTraits: string[] = [];
      for (const tag of [cand.category, ...cand.tags]) {
        const clean = tag.trim();
        if (clean.length > 0 && seedTagSet.has(clean.toLowerCase()) && !sharedTraits.includes(clean)) {
          sharedTraits.push(clean);
        }
      }
      for (const kw of extractedKeywords) {
        if (
          candCorpus.toLowerCase().includes(kw.toLowerCase()) &&
          !sharedTraits.includes(kw) &&
          sharedTraits.length < 4
        ) {
          sharedTraits.push(kw);
        }
      }

      let rawScore = 54;
      if (sameCluster) rawScore += 22;
      if (exactCategory) rawScore += 12;
      rawScore += Math.min(20, sharedTraits.length * 7);
      if (cand.score >= 9.4) rawScore += 6;
      else if (cand.score >= 9.0) rawScore += 4;
      else if (cand.score >= 8.5) rawScore += 2;
      if (cand.source === 'live-api') rawScore += 2;

      const matchScore = Math.min(99, Math.max(62, Math.round(rawScore)));

      let matchKind: FusionMatchKind;
      let matchLabel: string;
      let reason: string;

      if (sameCluster && (exactCategory || sharedTraits.length >= 1)) {
        matchKind = 'same-genre';
        matchLabel = '同类强强';
        const traitText = sharedTraits.slice(0, 3).join('、') || seedCluster.label;
        reason = `与《${cleanSeedTitle}》同属「${seedCluster.label}」高热赛道，共享「${traitText}」核心基因（${cand.score.toFixed(1)}分），适合融合强化世界观厚度与成长爽感。`;
      } else if (sharedTraits.length >= 1 || sameCluster) {
        matchKind = 'tag-synergy';
        matchLabel = '卖点互补';
        const traitText = sharedTraits.slice(0, 3).join('、') || cand.category;
        reason = `围绕「${traitText}」形成爽点共振，可借鉴其${cand.category}节奏与金手指设计，与《${cleanSeedTitle}》互补提升开篇留存。`;
      } else {
        matchKind = 'cross-genre';
        matchLabel = '跨界破圈';
        reason = `「${cand.category}」高人气代表作（${cand.score.toFixed(1)}分），与《${cleanSeedTitle}》跨题材碰撞易产出强反差、低同质化的原创爆款设定。`;
      }

      // 过滤掉完全无关的低分项
      if (matchKind === 'cross-genre' && cand.score < 8.8 && !seedKeywordSet.size) {
        continue;
      }

      scoredAll.push({
        book: cand,
        matchScore,
        matchKind,
        matchLabel,
        reason,
        sharedTraits: sharedTraits.slice(0, 4),
        alreadyDeconstructed: deconstructedBookIds.has(cand.bookId),
      });
    }

    scoredAll.sort((a, b) => b.matchScore - a.matchScore || b.book.score - a.book.score);

    // 均衡精选：优先 5 本同类强强 + 2 本卖点互补 + 1 本跨界破圈，不足则按总分顺补
    const picked: FusionRecommendationItem[] = [];
    const pickedIds = new Set<string>();
    const takeKind = (kind: FusionMatchKind, maxTake: number): void => {
      let taken = 0;
      for (const item of scoredAll) {
        if (taken >= maxTake || picked.length >= limit) break;
        if (item.matchKind === kind && !pickedIds.has(item.book.bookId)) {
          picked.push(item);
          pickedIds.add(item.book.bookId);
          taken += 1;
        }
      }
    };

    takeKind('same-genre', Math.max(4, limit - 3));
    takeKind('tag-synergy', 2);
    takeKind('cross-genre', 2);
    for (const item of scoredAll) {
      if (picked.length >= limit) break;
      if (!pickedIds.has(item.book.bookId)) {
        picked.push(item);
        pickedIds.add(item.book.bookId);
      }
    }

    picked.sort((a, b) => b.matchScore - a.matchScore);

    const source: 'live-api' | 'cached' | 'offline-snapshot' =
      liveHitCount > 0 ? 'live-api' : cachedHitCount > 0 ? 'cached' : 'offline-snapshot';

    return {
      seedTitle: cleanSeedTitle,
      extractedKeywords,
      matchedCategoryNames,
      recommendations: picked,
      source,
      fetchedAt: new Date().toISOString(),
      ...(warnings.length > 0 && source === 'offline-snapshot'
        ? { warning: `当前离线或接口波动，已基于本地书池生成相近融书推荐。` }
        : {}),
    };
  }
}
