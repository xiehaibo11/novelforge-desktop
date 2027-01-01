// AI 立项对话写操作与技能/设定提案工具实现（单向依赖 toolTypes，无循环引用）。
import { DEFAULT_SKILL_SETTINGS } from '../../../shared/constants';
import type {
  ProjectSettingProposal,
  StarterChapterDraft,
  StarterCharacterDraft,
  TargetPlatform,
  WriterSkillModule,
} from '../../../shared/types';
import { IDEATION_PRESET_SKILLS, WRITER_SKILL_MODULES } from '../../../shared/writerSkills';
import { isRecord } from '../llm/utils';
import { syncMainSkillSettings } from '../writer/skillBlock';
import { inspectProposalQuality } from './qualityGuard';
import { buildNormalizedCustomSkill } from './skillExtractor';
import type { AgentToolContext, ToolExecutionOutcome } from './toolTypes';

export function formatBookBrackets(raw: string): string {
  const clean = raw.replace(/^《+|》+$/g, '').trim();
  return clean ? `《${clean}》` : '《未命名新书》';
}

export async function runLoadSkills(
  ctx: AgentToolContext,
  args: Readonly<Record<string, unknown>>,
): Promise<ToolExecutionOutcome> {
  const settings = await ctx.storage.getSettings();
  const allSkills: readonly WriterSkillModule[] = [
    ...IDEATION_PRESET_SKILLS,
    ...(settings.skills?.customSkills ?? []),
    ...WRITER_SKILL_MODULES,
  ];
  const reqIds = Array.isArray(args.skillIds)
    ? new Set(args.skillIds.filter((x): x is string => typeof x === 'string'))
    : new Set<string>();
  const kw = typeof args.keyword === 'string' ? args.keyword.trim().toLowerCase() : '';
  const matched = allSkills
    .filter(
      (s) =>
        reqIds.has(s.id) ||
        (kw.length > 0 && `${s.title} ${s.summary} ${s.genres.join(' ')}`.toLowerCase().includes(kw)),
    )
    .slice(0, 5);
  ctx.onSkillsAdded(matched);
  return {
    ok: true,
    summary:
      matched.length > 0
        ? `已动态加载技能：${matched.map((m) => m.title).join('、')}`
        : '未检索到对应技能模块',
    llmResultJson: JSON.stringify(
      matched.map((m) => ({ id: m.id, title: m.title, rules: m.rules, checklist: m.checklist })),
    ),
  };
}

export async function runApplyProjectSkills(
  ctx: AgentToolContext,
  args: Readonly<Record<string, unknown>>,
): Promise<ToolExecutionOutcome> {
  const ids = Array.isArray(args.skillIds)
    ? args.skillIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const mergedIds = Array.from(new Set([...(ctx.project.writerSkillIds ?? []), ...ids]));
  const updated = await ctx.storage.updateProject({ writerSkillIds: mergedIds }, ctx.project.id);
  ctx.onProjectMutated(updated);
  return {
    ok: true,
    summary: `已为本书挂载 ${mergedIds.length} 项创作技能`,
    llmResultJson: JSON.stringify({ writerSkillIds: mergedIds }),
  };
}

export async function runSaveCustomSkill(
  ctx: AgentToolContext,
  args: Readonly<Record<string, unknown>>,
): Promise<ToolExecutionOutcome> {
  const currentSettings = await ctx.storage.getSettings();
  const prevSkills = currentSettings.skills ?? DEFAULT_SKILL_SETTINGS;
  const newSkill = buildNormalizedCustomSkill(
    args,
    typeof args.summary === 'string' ? args.summary : '自定义技能',
  );
  const nextSettings = await ctx.storage.saveSettings({
    ...currentSettings,
    skills: {
      ...prevSkills,
      customSkills: [newSkill, ...prevSkills.customSkills.filter((s) => s.id !== newSkill.id)],
    },
  });
  syncMainSkillSettings(nextSettings.skills);
  ctx.onSettingsMutated(nextSettings);
  ctx.onSkillsAdded([newSkill]);
  return {
    ok: true,
    summary: `已将自定义技能「${newSkill.title}」添加至全局设置技能库`,
    llmResultJson: JSON.stringify({ savedSkillId: newSkill.id, title: newSkill.title }),
    card: { kind: 'custom-skill-saved', skill: newSkill },
  };
}

function parseToolStarterCharacters(raw: unknown): StarterCharacterDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .filter((c) => typeof c.name === 'string' && c.name.trim().length > 0)
    .slice(0, 6)
    .map((c) => {
      const traits = Array.isArray(c.traits)
        ? c.traits
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((t) => t.trim().slice(0, 18))
            .slice(0, 4)
        : [];
      return {
        name: String(c.name).trim().slice(0, 24),
        role:
          c.role === 'antagonist' || c.role === 'ally' || c.role === 'mentor' || c.role === 'other'
            ? c.role
            : 'protagonist',
        persona: typeof c.persona === 'string' ? c.persona.trim().slice(0, 160) : '',
        ...(traits.length > 0 ? { traits } : {}),
        ...(typeof c.catchphrase === 'string' && c.catchphrase.trim()
          ? { catchphrase: c.catchphrase.trim().slice(0, 80) }
          : {}),
        ...(typeof c.secretGoal === 'string' && c.secretGoal.trim()
          ? { secretGoal: c.secretGoal.trim().slice(0, 120) }
          : {}),
        ...(typeof c.weakness === 'string' && c.weakness.trim()
          ? { weakness: c.weakness.trim().slice(0, 80) }
          : {}),
        ...(typeof c.relation === 'string' && c.relation.trim()
          ? { relation: c.relation.trim().slice(0, 48) }
          : {}),
      };
    });
}

function parseToolStarterChapters(raw: unknown): StarterChapterDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .slice(0, 6)
    .map((ch, idx) => ({
      chapterNo: typeof ch.chapterNo === 'number' && ch.chapterNo > 0 ? Math.floor(ch.chapterNo) : idx + 1,
      title:
        typeof ch.title === 'string' && ch.title.trim()
          ? ch.title.trim().slice(0, 36)
          : `第${idx + 1}章 开局破局`,
      outline: typeof ch.outline === 'string' ? ch.outline.trim().slice(0, 240) : '',
      ...(typeof ch.hook === 'string' && ch.hook.trim()
        ? { hook: ch.hook.trim().slice(0, 120) }
        : {}),
    }));
}

export async function runProposeSettings(
  ctx: AgentToolContext,
  args: Readonly<Record<string, unknown>>,
): Promise<ToolExecutionOutcome> {
  const rawTitle =
    typeof args.title === 'string' && args.title.trim()
      ? formatBookBrackets(args.title)
      : ctx.project.title;
  const platform: TargetPlatform =
    args.targetPlatform === 'qidian' ||
    args.targetPlatform === 'feilu' ||
    args.targetPlatform === 'custom'
      ? args.targetPlatform
      : 'fanqie';
  const styles = Array.isArray(args.styles)
    ? args.styles
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(0, 10)
    : ctx.project.styles;
  const starterCharacters = parseToolStarterCharacters(args.starterCharacters);
  const starterChapters = parseToolStarterChapters(args.starterChapters);

  const innovationHook =
    typeof args.innovationHook === 'string' && args.innovationHook.trim()
      ? args.innovationHook.trim().slice(0, 140)
      : '';
  const draftProposal: ProjectSettingProposal = {
    creationMode: ctx.creationMode,
    ...(ctx.creationMode === 'derivative' ? { derivativeSubMode: ctx.derivativeSubMode } : {}),
    title: rawTitle,
    subtitle:
      typeof args.subtitle === 'string' && args.subtitle.trim()
        ? args.subtitle.trim().slice(0, 64)
        : ctx.project.subtitle,
    targetPlatform: platform,
    styles: styles.length > 0 ? styles : ['爽文', '反套路'],
    premise:
      typeof args.premise === 'string' && args.premise.trim()
        ? args.premise.trim()
        : ctx.project.premise,
    goldenFinger:
      typeof args.goldenFinger === 'string' && args.goldenFinger.trim()
        ? args.goldenFinger.trim()
        : ctx.project.goldenFinger,
    ...(innovationHook ? { innovationHook } : {}),
    recommendedSkillIds: ctx.loadedSkills.map((s) => s.id),
    ...(ctx.referenceBookIds.length > 0 ? { sourceBookIds: [...ctx.referenceBookIds] } : {}),
    ...(starterCharacters.length > 0 ? { starterCharacters } : {}),
    ...(starterChapters.length > 0 ? { starterChapters } : {}),
  };
  const homogenizationWarnings = inspectProposalQuality(draftProposal);
  const proposal: ProjectSettingProposal = {
    ...draftProposal,
    ...(homogenizationWarnings.length > 0 ? { homogenizationWarnings } : {}),
  };

  return {
    ok: true,
    summary:
      homogenizationWarnings.length > 0
        ? `已生成《${proposal.title.replace(/^《|》$/g, '')}》立项提案卡（发现 ${homogenizationWarnings.length} 项同质化/代价预警，可先补强再开写）`
        : `已生成《${proposal.title.replace(/^《|》$/g, '')}》完整立项提案卡（已通过防同质化与微创新体检）`,
    llmResultJson: JSON.stringify({
      proposedTitle: proposal.title,
      styles: proposal.styles,
      homogenizationWarnings,
    }),
    card: { kind: 'project-proposal', proposal },
  };
}
