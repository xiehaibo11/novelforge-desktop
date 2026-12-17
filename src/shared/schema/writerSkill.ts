// 写作技能包：从番茄作家课堂提炼的写作规则，按阶段注入写作工坊的大模型提示词。

/** 技能注入的写作阶段：细纲规划 / 正文写作与修订 / 章节审稿 */
export type WriterSkillStage = 'outline' | 'chapter' | 'review';

/** 作家课堂的五个栏目 */
export type WriterSkillTab = '新手专区' | '写作技巧' | '品类指南' | '平台宝典' | '大神专访';

export interface WriterSkillSource {
  readonly title: string;
  readonly link: string;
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
  /** 平台规范必选项：不论本书怎么勾选都强制启用，作者不能关闭 */
  readonly mandatory?: boolean;
  readonly summary: string;
  /** 可直接放进提示词的祈使句规则 */
  readonly rules: readonly string[];
  /** 审稿阶段使用的自检问题 */
  readonly checklist: readonly string[];
  readonly sources: readonly WriterSkillSource[];
}
