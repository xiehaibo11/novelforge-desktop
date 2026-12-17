// 项目默认值：应用名称、风格标签、示例草稿、默认项目与预设选题。
import type { NovelProject, TitleIdea } from '../types';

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
