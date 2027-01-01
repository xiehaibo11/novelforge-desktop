// IPC 入参校验：作品设定 AI 流式对话、提案落盘与自定义技能配置（仅依赖 shared 与同层 guards，零跨层依赖）。
import type {
  ApplyProjectProposalRequest,
  DerivativeSubMode,
  ExtractCustomSkillRequest,
  ProjectChatPrefsPatch,
  ProjectChatSendRequest,
  ProjectCreationMode,
  ProjectSettingProposal,
  SkillSettingsConfig,
  StarterChapterDraft,
  StarterCharacterDraft,
  TargetPlatform,
  WriterSkillStage,
} from '../../../shared/types';
import {
  WRITER_SKILL_STAGES_SET,
  normalizeSkillSettingsPure,
} from '../../../shared/writerSkills';
import { isOneOf, isRecord, isStringArray } from '../guards';

const CREATION_MODES: ReadonlySet<ProjectCreationMode> = new Set(['original', 'derivative']);
const DERIVATIVE_SUB_MODES: ReadonlySet<DerivativeSubMode> = new Set([
  'fusion-remix',
  'transmigration-fanfic',
  'remake-polish',
]);
const PLATFORMS: ReadonlySet<TargetPlatform> = new Set(['fanqie', 'qidian', 'feilu', 'custom']);

export function parseSkillSettingsConfig(raw: unknown): SkillSettingsConfig | null {
  if (!isRecord(raw)) return null;
  if (
    !Array.isArray(raw.customSkills) ||
    !isStringArray(raw.disabledBuiltinIds) ||
    typeof raw.autoLoadInChat !== 'boolean'
  ) {
    return null;
  }
  return normalizeSkillSettingsPure(raw);
}

export function parseProjectChatSendRequest(raw: unknown): ProjectChatSendRequest | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.requestId !== 'string' ||
    raw.requestId.trim().length === 0 ||
    typeof raw.projectId !== 'string' ||
    raw.projectId.trim().length === 0 ||
    typeof raw.userMessage !== 'string' ||
    raw.userMessage.trim().length === 0 ||
    !isOneOf(raw.creationMode, CREATION_MODES)
  ) {
    return null;
  }
  if (raw.derivativeSubMode !== undefined && !isOneOf(raw.derivativeSubMode, DERIVATIVE_SUB_MODES)) {
    return null;
  }
  if (raw.referenceBookIds !== undefined && !isStringArray(raw.referenceBookIds)) return null;
  if (raw.pinnedSkillIds !== undefined && !isStringArray(raw.pinnedSkillIds)) return null;
  if (raw.referenceSnippet !== undefined && typeof raw.referenceSnippet !== 'string') return null;

  return {
    requestId: raw.requestId.trim().slice(0, 80),
    projectId: raw.projectId.trim().slice(0, 80),
    userMessage: raw.userMessage.trim().slice(0, 6000),
    creationMode: raw.creationMode,
    ...(raw.derivativeSubMode ? { derivativeSubMode: raw.derivativeSubMode } : {}),
    ...(raw.referenceBookIds ? { referenceBookIds: raw.referenceBookIds.slice(0, 12) } : {}),
    ...(typeof raw.referenceSnippet === 'string'
      ? { referenceSnippet: raw.referenceSnippet.slice(0, 4000) }
      : {}),
    ...(raw.pinnedSkillIds ? { pinnedSkillIds: raw.pinnedSkillIds.slice(0, 24) } : {}),
    ...(typeof raw.autoSyncDraft === 'boolean' ? { autoSyncDraft: raw.autoSyncDraft } : {}),
  };
}

export function parseProjectChatPrefsPatch(raw: unknown): ProjectChatPrefsPatch | null {
  if (!isRecord(raw)) return null;
  let creationMode: ProjectCreationMode | undefined;
  if (raw.creationMode !== undefined) {
    if (!isOneOf(raw.creationMode, CREATION_MODES)) return null;
    creationMode = raw.creationMode;
  }
  let derivativeSubMode: DerivativeSubMode | undefined;
  if (raw.derivativeSubMode !== undefined) {
    if (!isOneOf(raw.derivativeSubMode, DERIVATIVE_SUB_MODES)) return null;
    derivativeSubMode = raw.derivativeSubMode;
  }
  if (raw.referenceBookIds !== undefined && !isStringArray(raw.referenceBookIds)) return null;
  if (raw.referenceSnippet !== undefined && typeof raw.referenceSnippet !== 'string') return null;
  if (raw.pinnedSkillIds !== undefined && !isStringArray(raw.pinnedSkillIds)) return null;
  if (raw.autoSyncDraft !== undefined && typeof raw.autoSyncDraft !== 'boolean') return null;

  return {
    ...(creationMode !== undefined ? { creationMode } : {}),
    ...(derivativeSubMode !== undefined ? { derivativeSubMode } : {}),
    ...(raw.referenceBookIds !== undefined ? { referenceBookIds: raw.referenceBookIds.slice(0, 12) } : {}),
    ...(typeof raw.referenceSnippet === 'string' ? { referenceSnippet: raw.referenceSnippet.slice(0, 4000) } : {}),
    ...(raw.pinnedSkillIds !== undefined ? { pinnedSkillIds: raw.pinnedSkillIds.slice(0, 24) } : {}),
    ...(typeof raw.autoSyncDraft === 'boolean' ? { autoSyncDraft: raw.autoSyncDraft } : {}),
  };
}

function parseProposalCharacters(raw: unknown): StarterCharacterDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .filter((c) => typeof c.name === 'string' && c.name.trim().length > 0)
    .slice(0, 8)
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
        persona: typeof c.persona === 'string' ? c.persona.trim().slice(0, 200) : '',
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

function parseProposalChapters(raw: unknown): StarterChapterDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .slice(0, 8)
    .map((ch, idx) => ({
      chapterNo: typeof ch.chapterNo === 'number' && ch.chapterNo > 0 ? Math.floor(ch.chapterNo) : idx + 1,
      title: typeof ch.title === 'string' ? ch.title.trim().slice(0, 50) : `第${idx + 1}章`,
      outline: typeof ch.outline === 'string' ? ch.outline.trim().slice(0, 400) : '',
      ...(typeof ch.hook === 'string' && ch.hook.trim() ? { hook: ch.hook.trim().slice(0, 200) } : {}),
    }));
}

export function parseApplyProjectProposalRequest(raw: unknown): ApplyProjectProposalRequest | null {
  if (!isRecord(raw) || typeof raw.projectId !== 'string' || !raw.projectId.trim()) return null;
  if (raw.action !== 'apply-current' && raw.action !== 'create-new') return null;
  if (!isRecord(raw.proposal)) return null;
  const p = raw.proposal;
  if (
    typeof p.title !== 'string' ||
    !p.title.trim() ||
    typeof p.subtitle !== 'string' ||
    typeof p.premise !== 'string' ||
    typeof p.goldenFinger !== 'string' ||
    !isStringArray(p.styles)
  ) {
    return null;
  }

  const starterCharacters = parseProposalCharacters(p.starterCharacters);
  const starterChapters = parseProposalChapters(p.starterChapters);
  const proposal: ProjectSettingProposal = {
    creationMode: isOneOf(p.creationMode, CREATION_MODES) ? p.creationMode : 'original',
    ...(isOneOf(p.derivativeSubMode, DERIVATIVE_SUB_MODES)
      ? { derivativeSubMode: p.derivativeSubMode }
      : {}),
    title: p.title.trim().slice(0, 80),
    subtitle: p.subtitle.trim().slice(0, 120),
    targetPlatform: isOneOf(p.targetPlatform, PLATFORMS) ? p.targetPlatform : 'fanqie',
    styles: p.styles.map((s) => s.trim()).filter(Boolean).slice(0, 15),
    premise: p.premise.trim().slice(0, 4000),
    goldenFinger: p.goldenFinger.trim().slice(0, 2000),
    ...(typeof p.innovationHook === 'string' && p.innovationHook.trim()
      ? { innovationHook: p.innovationHook.trim().slice(0, 160) }
      : {}),
    ...(isStringArray(p.homogenizationWarnings)
      ? { homogenizationWarnings: p.homogenizationWarnings.slice(0, 6) }
      : {}),
    ...(isStringArray(p.recommendedSkillIds) ? { recommendedSkillIds: p.recommendedSkillIds } : {}),
    ...(isStringArray(p.sourceBookIds) ? { sourceBookIds: p.sourceBookIds } : {}),
    ...(isStringArray(p.sourceBookTitles) ? { sourceBookTitles: p.sourceBookTitles } : {}),
    ...(starterCharacters.length > 0 ? { starterCharacters } : {}),
    ...(starterChapters.length > 0 ? { starterChapters } : {}),
  };

  return { projectId: raw.projectId.trim(), action: raw.action, proposal };
}

export function parseExtractCustomSkillRequest(raw: unknown): ExtractCustomSkillRequest | null {
  if (!isRecord(raw) || typeof raw.rawNotes !== 'string' || raw.rawNotes.trim().length < 6) {
    return null;
  }
  const preferredStages = Array.isArray(raw.preferredStages)
    ? raw.preferredStages.filter((s): s is WriterSkillStage => isOneOf(s, WRITER_SKILL_STAGES_SET))
    : undefined;
  return {
    rawNotes: raw.rawNotes.trim().slice(0, 12000),
    ...(typeof raw.preferredTitle === 'string' && raw.preferredTitle.trim()
      ? { preferredTitle: raw.preferredTitle.trim().slice(0, 40) }
      : {}),
    ...(preferredStages && preferredStages.length > 0 ? { preferredStages } : {}),
  };
}
