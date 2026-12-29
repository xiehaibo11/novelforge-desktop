import type { DerivativeSubMode, TargetPlatform } from '@shared/types';

export const PLATFORM_OPTIONS: ReadonlyArray<{ readonly value: TargetPlatform; readonly label: string }> = [
  { value: 'fanqie', label: '番茄小说' },
  { value: 'qidian', label: '起点中文网' },
  { value: 'feilu', label: '飞卢小说' },
  { value: 'custom', label: '自定义' },
];

export const DERIVATIVE_SUB_MODES: ReadonlyArray<{
  readonly id: DerivativeSubMode;
  readonly label: string;
}> = [
  { id: 'fusion-remix', label: '爆款拆融二创' },
  { id: 'transmigration-fanfic', label: '穿书与经典衍生' },
  { id: 'remake-polish', label: '旧书换壳翻新' },
];

export const QUICK_TOOL_PILLS: ReadonlyArray<{ readonly label: string; readonly prompt: string }> = [
  { label: '🔍 起 5 个书名并全网查重', prompt: '请结合当前方向帮我裂变 5 个高点击书名，并调用全网深度查重工具检验唯一性。' },
  { label: '📈 查番茄热门风口', prompt: '请调用番茄热榜工具看看近期最火的对标书，帮我提炼可借鉴的开局卖点。' },
  { label: '🧬 调取拆书库做二创换壳', prompt: '请调取拆书库里的对标书结构骨架，按二创换壳防撞车法则帮我设计新书设定。' },
  { label: '📋 生成完整作品立项卡', prompt: '请把我们讨论的方案整合成完整作品设定提案卡（含首批角色与黄金三章细纲）。' },
];

export const ORIGINAL_STARTERS: ReadonlyArray<{ readonly label: string; readonly prompt: string }> = [
  {
    label: '🔥 零基础看番茄风口推荐 3 个脑洞',
    prompt: '我是新手还没想好写什么，请先帮我检索一下番茄热榜风口，推荐 3 个最容易签约的高爽脑洞方向供我挑选。',
  },
  {
    label: '⚔️ 底层逆袭 + 挑错补丁外挂 + 查重起名',
    prompt: '我想写一本玄幻反套路爽文：底层小人物觉醒一个能看穿万物破绽并打补丁的金手指，请帮我设计核心梗概，并起 5 个吸量书名做全网查重。',
  },
  {
    label: '🕯️ 规则怪谈 / 悬疑智斗开局 300 字死局',
    prompt: '我想写节奏超快的规则怪谈或悬疑智斗文，请加载悬疑相关技能，帮我设计开局 300 字的迫切死局、带代价的金手指闭环与 5 个不撞名的书名。',
  },
  {
    label: '👑 女频反套路双强拉扯 / 先知破局',
    prompt: '我想写女频反套路爽文（古言或现言皆可），请帮我检索女频热榜趋势，设计极致人设反差、高点击书名查重与黄金三章大纲。',
  },
];

export const DERIVATIVE_STARTERS: ReadonlyArray<{ readonly label: string; readonly prompt: string }> = [
  {
    label: '🧬 提取拆书库爆款骨架，换壳二创开新书',
    prompt: '请调取我们拆书库里的对标书结构，保留它的开局压迫节奏与爽点兑现循环，彻底置换世界观与专有名词，帮我生成一套不撞名的二创新书提案和查重书名。',
  },
  {
    label: '📖 穿书成三章必死反派/炮灰，靠先知剧本破局',
    prompt: '我想写穿书衍生二创：主角开局穿成剧本里三章必死的背锅反派/炮灰，请加载穿书反转技能，帮我设计倒计时死局、剧本信息差金手指，并起 5 个书名做全网查重与防泄漏校验。',
  },
  {
    label: '♻️ 诊断并翻新当前左侧作品设定，重起爆款书名',
    prompt: '请帮我诊断当前左侧作品设定卡的卖点与金手指，做一次更贴合番茄高点击节奏的换壳翻新升级，并给出 5 个全网唯一的新书名候选。',
  },
  {
    label: '✂️ 按我粘贴的参考素材提炼爽点并脱敏换壳',
    prompt: '请结合我在上方二创素材框粘贴的参考简介/片段（若为空请先引导我口述喜欢的小说桥段），提炼核心情绪钩子并做彻底脱敏换壳，生成原创设定提案卡。',
  },
];
