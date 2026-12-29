// 写作技能与 AI 立项工具跨进程常量集与纯规整函数（零 I/O，供 IPC 校验、存储与渲染层共用）。
import { DEFAULT_SKILL_SETTINGS } from '../defaults/skills';
import type { ProjectAgentToolName } from '../schema/projectChat';
import type {
  CustomWriterSkill,
  SkillSettingsConfig,
  WriterSkillStage,
  WriterSkillTab,
} from '../schema/writerSkill';

export const WRITER_SKILL_STAGE_SHORT_LABELS: Readonly<Record<WriterSkillStage, string>> = {
  ideation: '立项',
  outline: '细纲',
  chapter: '正文',
  review: '审稿',
  polish: '润色',
  ledger: '账本',
};

export const WRITER_SKILL_STAGE_FULL_LABELS: Readonly<Record<WriterSkillStage, string>> = {
  ideation: '立项孵化',
  outline: '细纲规划',
  chapter: '正文写作',
  review: '审稿自检',
  polish: '原文润色',
  ledger: '记忆账本',
};

export const WRITER_SKILL_TAB_ORDER: readonly WriterSkillTab[] = [
  '自定义技能',
  '新手专区',
  '写作技巧',
  '品类指南',
  '大神专访',
  '平台宝典',
];

export const WRITER_SKILL_STAGES_SET: ReadonlySet<WriterSkillStage> = new Set([
  'ideation',
  'outline',
  'chapter',
  'review',
  'polish',
  'ledger',
]);

export const WRITER_SKILL_TABS_SET: ReadonlySet<WriterSkillTab> = new Set(WRITER_SKILL_TAB_ORDER);

export const PROJECT_AGENT_TOOLS_SET: ReadonlySet<ProjectAgentToolName> = new Set([
  'search_fanqie_trends',
  'inspect_reference_books',
  'check_titles_uniqueness',
  'load_writer_skills',
  'apply_project_skills',
  'save_custom_skill',
  'propose_project_settings',
]);

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function isWriterSkillStage(val: unknown): val is WriterSkillStage {
  return typeof val === 'string' && WRITER_SKILL_STAGES_SET.has(val as WriterSkillStage);
}

export function isWriterSkillTab(val: unknown): val is WriterSkillTab {
  return typeof val === 'string' && WRITER_SKILL_TABS_SET.has(val as WriterSkillTab);
}

export function isProjectAgentToolName(val: unknown): val is ProjectAgentToolName {
  return typeof val === 'string' && PROJECT_AGENT_TOOLS_SET.has(val as ProjectAgentToolName);
}

function cleanStringList(raw: unknown, maxLen: number, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, maxLen))
    .slice(0, maxItems);
}

export function normalizeCustomWriterSkillPure(raw: unknown): CustomWriterSkill | null {
  if (!isPlainRecord(raw) || typeof raw.title !== 'string' || raw.title.trim().length === 0) {
    return null;
  }
  const now = new Date().toISOString();
  const title = raw.title.trim().slice(0, 40);
  const summary =
    typeof raw.summary === 'string' && raw.summary.trim().length > 0
      ? raw.summary.trim().slice(0, 120)
      : `${title}（自定义创作规则）`;
  const stages = Array.isArray(raw.stages) ? raw.stages.filter(isWriterSkillStage) : [];
  const triggerKeywords = cleanStringList(raw.triggerKeywords, 20, 12);
  const rules = cleanStringList(raw.rules, 220, 12);

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim().length > 0
        ? raw.id.trim().slice(0, 64)
        : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    tab: isWriterSkillTab(raw.tab) ? raw.tab : '自定义技能',
    genres: cleanStringList(raw.genres, 20, 12),
    stages: stages.length > 0 ? stages : ['ideation'],
    defaultOn: typeof raw.defaultOn === 'boolean' ? raw.defaultOn : true,
    ...(raw.openingOnly === true ? { openingOnly: true } : {}),
    isCustom: true,
    ...(triggerKeywords.length > 0 ? { triggerKeywords } : {}),
    summary,
    rules: rules.length > 0 ? rules : [summary],
    checklist: cleanStringList(raw.checklist, 200, 10),
    sources: [
      {
        title: '作者自定义创作技能',
        link: 'https://fanqienovel.com/writer/zone/',
        material: '自定义规则',
      },
    ],
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
  };
}

export function normalizeSkillSettingsPure(raw: unknown): SkillSettingsConfig {
  if (!isPlainRecord(raw)) {
    return {
      customSkills: [...DEFAULT_SKILL_SETTINGS.customSkills],
      disabledBuiltinIds: [...DEFAULT_SKILL_SETTINGS.disabledBuiltinIds],
      autoLoadInChat: DEFAULT_SKILL_SETTINGS.autoLoadInChat,
    };
  }
  const seen = new Set<string>();
  const customSkills: CustomWriterSkill[] = [];
  if (Array.isArray(raw.customSkills)) {
    for (const item of raw.customSkills.slice(0, 100)) {
      const parsed = normalizeCustomWriterSkillPure(item);
      if (parsed && !seen.has(parsed.id)) {
        seen.add(parsed.id);
        customSkills.push(parsed);
      }
    }
  }
  return {
    customSkills,
    disabledBuiltinIds: Array.from(new Set(cleanStringList(raw.disabledBuiltinIds, 64, 200))),
    autoLoadInChat:
      typeof raw.autoLoadInChat === 'boolean'
        ? raw.autoLoadInChat
        : DEFAULT_SKILL_SETTINGS.autoLoadInChat,
  };
}
