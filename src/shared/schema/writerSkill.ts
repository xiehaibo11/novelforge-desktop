// 写作技能包与自定义技能契约：从番茄作家课堂提炼的写作规则 + 立项预设 + 用户自定义技能。

/** 技能注入的阶段：立项孵化 / 细纲规划 / 正文写作与修订 / 章节审稿 / 润色 / 账本 */
export type WriterSkillStage = 'ideation' | 'outline' | 'chapter' | 'review' | 'polish' | 'ledger';

/** 作家课堂的五个栏目 + 自定义技能栏目 */
export type WriterSkillTab =
  | '新手专区'
  | '写作技巧'
  | '品类指南'
  | '平台宝典'
  | '大神专访'
  | '自定义技能';

export interface WriterSkillSource {
  readonly title: string;
  readonly link: string;
  readonly material?: '图文' | '视频配文' | '视频简介' | '图解索引' | '历史参考' | '立项预设' | '自定义规则';
}

export interface WriterSkillModule {
  readonly id: string;
  readonly title: string;
  readonly tab: WriterSkillTab;
  /** 适用品类；空数组表示通用 */
  readonly genres: readonly string[];
  /** 注入的阶段；空数组表示仅供作者查阅、不进提示词 */
  readonly stages: readonly WriterSkillStage[];
  /** 新书未手动选择时是否默认启用 */
  readonly defaultOn: boolean;
  /** 开篇类技能：只在前 3 章注入，避免中后段章节重写开篇 */
  readonly openingOnly?: boolean;
  /** 应用必选项：不论本书怎么勾选都强制启用，作者不能关闭 */
  readonly mandatory?: boolean;
  /** 是否为用户自定义技能 */
  readonly isCustom?: boolean;
  /** 是否为内置立项与二创专属预设技能 */
  readonly isPreset?: boolean;
  /** 在 AI 立项对话中触发自动按需加载的关键词 */
  readonly triggerKeywords?: readonly string[];
  readonly summary: string;
  /** 可直接放进提示词的祈使句规则 */
  readonly rules: readonly string[];
  /** 审稿或立项自检阶段使用的自检问题 */
  readonly checklist: readonly string[];
  readonly sources: readonly WriterSkillSource[];
}

export interface CustomWriterSkill extends WriterSkillModule {
  readonly isCustom: true;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SkillSettingsConfig {
  /** 用户在「设置」中添加或 AI 提炼的自定义技能列表 */
  readonly customSkills: readonly CustomWriterSkill[];
  /** 全局默认停用的内置/预设技能 ID（新书自动匹配时跳过，必选项除外） */
  readonly disabledBuiltinIds: readonly string[];
  /** 在作品设定 AI 对话中是否根据聊天意图与题材自动检索并加载技能 */
  readonly autoLoadInChat: boolean;
}
