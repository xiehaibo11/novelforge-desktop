import type {
  AccentColorId,
  AppSettings,
  AppThemeId,
  DeAiGenreProfile,
  FanqieCategoryItem,
  FanqieChannel,
  FanqieRankType,
  FusionGenreFocus,
  FusionWeights,
  LlmProviderPreset,
  NovelProject,
  TitleIdea,
} from './types';

export const APP_DISPLAY_NAME = '穿书热更工坊';
export const APP_ENGLISH_NAME = 'NovelForge Desktop';

export const DEFAULT_STYLE_TAGS = ['搞笑', '爽文', '硬核', '对话玩梗'];

export const AVAILABLE_STYLE_TAGS = [
  '搞笑',
  '爽文',
  '悬疑暗黑',
  '热血燃向',
  '轻松日常',
  '智斗反转',
  '群像',
  '系统流',
  '穿书',
  '迪化流',
  '幕后黑手',
  '反套路',
  '治愈种田',
  '权谋正剧',
  '商战神豪',
  '无限流',
  '甜宠拉扯',
  '对话玩梗',
];

export const DEFAULT_SAMPLE_DRAFT = `林默缓缓睁开眼睛，眼神中闪过一丝难以置信的神色。他环顾四周，只见金碧辉煌的大殿中站满了身穿道袍的修士，空气中弥漫着庄严而神秘的气息。
“大胆狂徒，竟敢私自篡改天道法则！”掌门玄霄子目光如电，沉声喝道。
林默心中不由得一沉，然而他很快就冷静了下来。值得一提的是，眼前这个号称毁天灭地的“诛仙阵”，本质上不过是他上周加班写网文时随手糊弄出来的嵌套循环。
他微微一笑，从容不迫地说道：“掌门，你这阵法的底层逻辑存在严重的内存泄漏，而且没有做空指针校验。总而言之，只要我输入一个非法灵力参数，整个护山大阵就会直接崩溃。”
玄霄子闻言脸色大变，宛如五雷轰顶一般呆立当场。林默见状，深知自己已经彻底掌握了主动权，这让他明白了技术在任何世界都是第一生产力，从此他踏上了用代码重构修仙界的逆袭之路。`;

export const DEFAULT_PROJECT: NovelProject = {
  id: 'proj-default-coder-isekai',
  title: '《穿进自己写的屎山网文，我反手给天道提了PR》',
  subtitle: '程序员写网文穿书 · 搞笑硬核爽文创作台',
  premise:
    '全栈程序员林默熬夜赶稿写了一本逻辑稀碎的玄幻爽文，一觉醒来竟穿进了自己的草稿里。天道把他的烂尾大纲当成宇宙源码强行上线，满世界都在抛异常；好在他绑定了“源码热更新终端”，靠给修仙界修Bug、提PR、做代码重构一路碾压反派、疯狂玩梗。',
  styles: [...DEFAULT_STYLE_TAGS],
  targetPlatform: 'fanqie',
  goldenFinger: '天道源码热更新终端（可查看万物的注释、堆栈报错、权限等级，支持在线Hotfix与Git回滚）',
  draftText: DEFAULT_SAMPLE_DRAFT,
  updatedAt: '2026-12-15T00:00:00.000Z',
};

export const PRESET_TITLE_IDEAS: TitleIdea[] = [
  {
    id: 'preset-1',
    title: '《穿进自己写的屎山网文，我反手给天道提了PR》',
    angle: '硬核程序员梗 + 番茄反差爆款',
    hookScore: 96,
    reason: '“屎山网文”+“给天道提PR”自带强视觉笑点，精准戳中程序员与爽文双受众。',
  },
  {
    id: 'preset-2',
    title: '《让你写网文，没让你拿代码重构修仙界！》',
    angle: '番茄高点击经典句式',
    hookScore: 94,
    reason: '“让你XX，没让你XX”句式在番茄男频脑洞榜点击率极高，幽默感与爽点一眼可见。',
  },
  {
    id: 'preset-3',
    title: '《什么？我写的草稿没加注释，现在满世界都是Bug？》',
    angle: '强吐槽对话流',
    hookScore: 92,
    reason: '自问自答式吐槽标题，强对话玩梗气质，天然筛选爱看轻喜剧的读者。',
  },
  {
    id: 'preset-4',
    title: '《天道报错404？别慌，我连源码都穿进来了》',
    angle: '极客爽文 + 降维打击',
    hookScore: 91,
    reason: '404报错梗大众都懂，后半句“源码在手”直接给足主角无敌爽感预期。',
  },
  {
    id: 'preset-5',
    title: '《穿书后，我靠给魔尊修Bug成了幕后大佬》',
    angle: '迪化反差 + 幕后流',
    hookScore: 89,
    reason: '反派魔尊遇上程序员主角，极易制造高频搞笑对话和跨频道脑补爽点。',
  },
];

export const DEFAULT_FUSION_WEIGHTS: FusionWeights = {
  worldBuilding: 70,
  goldenFinger: 90,
  pacingAndCoolPoints: 85,
  comedyAndMemes: 95,
};

export interface LlmProviderPresetMeta {
  readonly label: string;
  readonly shortLabel: string;
  readonly authMode: 'cli-oauth' | 'api-key' | 'local';
  readonly protocol:
    | 'codex-cli'
    | 'claude-cli'
    | 'gemini-native'
    | 'anthropic-native'
    | 'openai-compat';
  readonly baseUrl: string;
  readonly defaultModel: string;
  readonly suggestedModels: readonly string[];
  readonly keyPlaceholder: string;
  readonly hint: string;
}

export const LLM_PROVIDER_PRESETS: Record<LlmProviderPreset, LlmProviderPresetMeta> = {
  'openai-oauth': {
    label: 'OpenAI 会员登录（Codex CLI · ChatGPT Plus/Pro）',
    shortLabel: 'OpenAI 会员',
    authMode: 'cli-oauth',
    protocol: 'codex-cli',
    baseUrl: 'https://chatgpt.com',
    defaultModel: 'auto',
    suggestedModels: ['auto', 'gpt-5.4', 'gpt-5.3-codex', 'o3'],
    keyPlaceholder: '使用 ChatGPT 会员登录，无需填写 API Key',
    hint: '通过本机官方 Codex CLI 复用 ChatGPT Plus/Pro 会员账号登录，免 API Key 直接调用。',
  },
  'claude-code': {
    label: 'Claude Code 会员登录（Anthropic Pro/Max）',
    shortLabel: 'Claude Code 会员',
    authMode: 'cli-oauth',
    protocol: 'claude-cli',
    baseUrl: 'https://claude.ai',
    defaultModel: 'sonnet',
    suggestedModels: ['sonnet', 'opus', 'haiku', 'default'],
    keyPlaceholder: '使用 Claude Pro/Max 会员登录，无需填写 API Key',
    hint: '通过本机官方 Claude Code CLI 复用 claude.ai Pro/Max 会员订阅，免 API Key 直接调用。',
  },
  gemini: {
    label: 'Google Gemini 官方 API（已配好接口 · 只需填密钥）',
    shortLabel: 'Gemini API',
    authMode: 'api-key',
    protocol: 'gemini-native',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    keyPlaceholder: 'AIzaSyxxxxxxxxxxxxxxxxxxxxxxxx（粘贴 Gemini API Key）',
    hint: '官方原生 Gemini 接口已预配置完成，仅需填写 Google AI Studio 密钥即可使用。',
  },
  anthropic: {
    label: 'Claude 官方 API（Anthropic · 已配好接口 · 只需填密钥）',
    shortLabel: 'Claude API',
    authMode: 'api-key',
    protocol: 'anthropic-native',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-4-5',
    suggestedModels: ['claude-sonnet-4-5', 'claude-opus-4-1', 'claude-3-7-sonnet-latest'],
    keyPlaceholder: 'sk-ant-xxxxxxxxxxxxxxxx（粘贴 Anthropic API Key）',
    hint: '官方 Anthropic Messages 接口已预配置完成，仅需填写 Claude API Key 即可使用。',
  },
  openai: {
    label: 'OpenAI 官方 API（已配好接口 · 只需填密钥）',
    shortLabel: 'OpenAI API',
    authMode: 'api-key',
    protocol: 'openai-compat',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1', 'gpt-4o', 'o4-mini'],
    keyPlaceholder: 'sk-proj-xxxxxxxxxxxxxxxx（粘贴 OpenAI API Key）',
    hint: '官方 OpenAI 接口已预配置完成，仅需填写 API Key 即可使用。',
  },
  deepseek: {
    label: 'DeepSeek 官方 API（推荐中文网文 · 只需填密钥）',
    shortLabel: 'DeepSeek API',
    authMode: 'api-key',
    protocol: 'openai-compat',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx（粘贴 DeepSeek API Key）',
    hint: 'DeepSeek 中文网文性价比极高，官方接口已预配置完成，仅需填写 API Key。',
  },
  siliconflow: {
    label: '硅基流动 SiliconFlow（已配好接口 · 只需填密钥）',
    shortLabel: '硅基流动',
    authMode: 'api-key',
    protocol: 'openai-compat',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'deepseek-ai/DeepSeek-V3',
    suggestedModels: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-72B-Instruct'],
    keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx（粘贴 SiliconFlow API Key）',
    hint: '国内高速聚合接口已预配置完成，仅需填写 API Key。',
  },
  ollama: {
    label: 'Ollama 本地大模型（免密钥）',
    shortLabel: 'Ollama 本地',
    authMode: 'local',
    protocol: 'openai-compat',
    baseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: 'qwen2.5:14b',
    suggestedModels: ['qwen2.5:14b', 'deepseek-r1:14b', 'llama3.1:8b'],
    keyPlaceholder: 'Ollama 本地模型无需填写 API Key',
    hint: '本机离线推理，默认连接 http://127.0.0.1:11434/v1。',
  },
  custom: {
    label: '自定义 OpenAI 兼容端点 / 中转代理',
    shortLabel: '自定义兼容',
    authMode: 'api-key',
    protocol: 'openai-compat',
    baseUrl: '',
    defaultModel: '',
    suggestedModels: [],
    keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx',
    hint: '可接入任意第三方中转站或自建 OpenAI 兼容网关。',
  },
};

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

export const DEAI_GENRE_PROFILES: ReadonlyArray<{
  readonly value: DeAiGenreProfile;
  readonly label: string;
  readonly hint: string;
}> = [
  { value: 'general', label: '通用网文', hint: '平衡节奏、自然口语与动作画面' },
  { value: 'comedy', label: '搞笑玩梗', hint: '强化短促吐槽、反差包袱与高网感' },
  { value: 'xuanhuan', label: '玄幻修仙', hint: '去书面八股，保留凌厉出招与气场张力' },
  { value: 'urban', label: '都市爽文', hint: '贴合现代生活口吻与明快打脸节奏' },
  { value: 'suspense', label: '悬疑惊悚', hint: '克制铺垫、强化感官冷意与短句窒息感' },
  { value: 'romance', label: '言情甜虐', hint: '去油腻霸总套话，细腻拉扯与微表情落地' },
];

export interface ThemePresetMeta {
  readonly id: AppThemeId;
  readonly label: string;
  readonly mode: 'light' | 'dark';
  readonly desc: string;
  readonly canvasHex: string;
  readonly surfaceHex: string;
  readonly panelHex: string;
  readonly accentHex: string;
  readonly cyberHex: string;
}

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: 'daylight',
    label: '晴空白昼',
    mode: 'light',
    desc: '清爽通透淡蓝灰底 + 纯白卡片（默认推荐）',
    canvasHex: '#f1f5f9',
    surfaceHex: '#ffffff',
    panelHex: '#f8fafc',
    accentHex: '#ea580c',
    cyberHex: '#0284c7',
  },
  {
    id: 'warm-paper',
    label: '暖纸阅读',
    mode: 'light',
    desc: '温润米白羊皮纸质感，长时间码字护眼不累',
    canvasHex: '#f4eee4',
    surfaceHex: '#fffdf8',
    panelHex: '#f8f2e7',
    accentHex: '#d97706',
    cyberHex: '#0f766e',
  },
  {
    id: 'mint-eye',
    label: '护眼豆沙绿',
    mode: 'light',
    desc: '经典网文码字护眼浅绿，柔和舒缓视疲劳',
    canvasHex: '#e7f2eb',
    surfaceHex: '#f6fbf8',
    panelHex: '#edf6f0',
    accentHex: '#059669',
    cyberHex: '#0284c7',
  },
  {
    id: 'sakura-rose',
    label: '樱雾柔粉',
    mode: 'light',
    desc: '轻盈樱粉浅雾 + 薰衣草紫，适合轻松/言情创作',
    canvasHex: '#fdf2f6',
    surfaceHex: '#ffffff',
    panelHex: '#fcf5f8',
    accentHex: '#e11d48',
    cyberHex: '#7c3aed',
  },
  {
    id: 'twilight',
    label: '暮光灰蓝',
    mode: 'dark',
    desc: '柔和中暗蓝灰层次，夜间码字通透不死黑',
    canvasHex: '#1f2636',
    surfaceHex: '#283146',
    panelHex: '#313c56',
    accentHex: '#f97316',
    cyberHex: '#38bdf8',
  },
  {
    id: 'obsidian',
    label: '暗夜曜石',
    mode: 'dark',
    desc: '经典极客深暗色高对比度方案',
    canvasHex: '#0b0e14',
    surfaceHex: '#131823',
    panelHex: '#1a2130',
    accentHex: '#f97316',
    cyberHex: '#38bdf8',
  },
];

export const ACCENT_PRESETS: ReadonlyArray<{
  readonly id: AccentColorId;
  readonly label: string;
  readonly hex: string;
  readonly rgb: string;
}> = [
  { id: 'theme-default', label: '跟随主题', hex: '#ea580c', rgb: '' },
  { id: 'orange', label: '番茄橙', hex: '#ea580c', rgb: '234 88 12' },
  { id: 'sky', label: '晴空蓝', hex: '#0284c7', rgb: '2 132 199' },
  { id: 'emerald', label: '翡翠绿', hex: '#059669', rgb: '5 150 105' },
  { id: 'rose', label: '绯红玫瑰', hex: '#e11d48', rgb: '225 29 72' },
  { id: 'violet', label: '紫罗兰', hex: '#7c3aed', rgb: '124 58 237' },
  { id: 'amber', label: '琥珀金', hex: '#d97706', rgb: '217 119 6' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  llm: {
    providerPreset: 'deepseek',
    baseUrl: LLM_PROVIDER_PRESETS.deepseek.baseUrl,
    apiKey: '',
    model: LLM_PROVIDER_PRESETS.deepseek.defaultModel,
    temperature: 0.8,
    timeoutMs: 90000,
  },
  fanqie: {
    rankingApiTemplate: DEFAULT_FANQIE_RANKING_URL,
    categoryApiTemplate: DEFAULT_FANQIE_CATEGORY_URL,
    searchApiTemplate: DEFAULT_FANQIE_SEARCH_URL,
    timeoutMs: 8000,
    minIntervalMs: 650,
    enableOfflineFallback: true,
  },
  appearance: {
    theme: 'daylight',
    accent: 'theme-default',
  },
};
