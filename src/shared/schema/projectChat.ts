// 作品设定 AI 流式立项对话、工具调用、结构化交互卡片与技能提炼契约。
import type { NovelProject, TargetPlatform } from './project';
import type { AppSettings } from './settings';
import type { TitleUniquenessReport } from './title';
import type { CustomWriterSkill, WriterSkillStage } from './writerSkill';

/** 创作主路径：全新原创 vs 二次创作 */
export type ProjectCreationMode = 'original' | 'derivative';

/** 二次创作细分模式：爆款拆融二创 / 穿书与经典衍生 / 旧书换壳翻新 */
export type DerivativeSubMode = 'fusion-remix' | 'transmigration-fanfic' | 'remake-polish';

/** AI 立项助手可调用的工坊内部工具名 */
export type ProjectAgentToolName =
  | 'search_fanqie_trends'
  | 'inspect_reference_books'
  | 'check_titles_uniqueness'
  | 'load_writer_skills'
  | 'apply_project_skills'
  | 'save_custom_skill'
  | 'propose_project_settings';

export interface SkillBadgeSummary {
  readonly id: string;
  readonly title: string;
  readonly isCustom?: boolean;
  readonly isPreset?: boolean;
}

export interface ProjectChatToolTrace {
  readonly callId: string;
  readonly toolName: ProjectAgentToolName;
  readonly status: 'running' | 'success' | 'error';
  readonly summary: string;
  readonly detail?: string;
}

export interface TitleCandidateCardItem {
  readonly title: string;
  readonly angle: string;
  readonly report?: TitleUniquenessReport;
  readonly sourceLeakWarning?: string;
}

export interface ReferenceBookCardItem {
  readonly id: string;
  readonly title: string;
  readonly author?: string;
  readonly category: string;
  readonly highlight: string;
  readonly isDeconstructed: boolean;
  readonly fanqieBookId?: string;
}

export interface StarterCharacterDraft {
  readonly name: string;
  readonly role: 'protagonist' | 'antagonist' | 'ally' | 'mentor' | 'other';
  readonly persona: string;
  readonly traits?: readonly string[];
  readonly catchphrase?: string;
  readonly secretGoal?: string;
  readonly weakness?: string;
  readonly relation?: string;
}

export interface StarterChapterDraft {
  readonly chapterNo: number;
  readonly title: string;
  readonly outline: string;
  readonly hook?: string;
}

export interface ProjectSettingProposal {
  readonly creationMode: ProjectCreationMode;
  readonly derivativeSubMode?: DerivativeSubMode;
  readonly title: string;
  readonly subtitle: string;
  readonly targetPlatform: TargetPlatform;
  readonly styles: readonly string[];
  readonly premise: string;
  readonly goldenFinger: string;
  /** 一句话差异化微创新卖点（对照同类爆款多出的 20% 新鲜感） */
  readonly innovationHook?: string;
  /** 自动检测出的同质化/低质风险提示 */
  readonly homogenizationWarnings?: readonly string[];
  readonly recommendedSkillIds?: readonly string[];
  readonly sourceBookIds?: readonly string[];
  readonly sourceBookTitles?: readonly string[];
  readonly starterCharacters?: readonly StarterCharacterDraft[];
  readonly starterChapters?: readonly StarterChapterDraft[];
}

export type ProjectChatCard =
  | {
      readonly kind: 'title-candidates';
      readonly items: readonly TitleCandidateCardItem[];
    }
  | {
      readonly kind: 'project-proposal';
      readonly proposal: ProjectSettingProposal;
    }
  | {
      readonly kind: 'reference-books';
      readonly items: readonly ReferenceBookCardItem[];
    }
  | {
      readonly kind: 'custom-skill-saved';
      readonly skill: CustomWriterSkill;
    };

export interface ProjectChatMessage {
  readonly id: string;
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly createdAt: string;
  readonly creationMode?: ProjectCreationMode;
  readonly loadedSkills?: readonly SkillBadgeSummary[];
  readonly toolTraces?: readonly ProjectChatToolTrace[];
  readonly cards?: readonly ProjectChatCard[];
  readonly suggestions?: readonly string[];
  readonly isFallback?: boolean;
}

export interface ProjectChatSession {
  readonly projectId: string;
  readonly creationMode: ProjectCreationMode;
  readonly derivativeSubMode: DerivativeSubMode;
  readonly referenceBookIds: readonly string[];
  readonly referenceSnippet: string;
  readonly pinnedSkillIds: readonly string[];
  readonly autoSyncDraft: boolean;
  readonly messages: readonly ProjectChatMessage[];
  readonly updatedAt: string;
}

export type ProjectChatPrefsPatch = Partial<
  Pick<
    ProjectChatSession,
    | 'creationMode'
    | 'derivativeSubMode'
    | 'referenceBookIds'
    | 'referenceSnippet'
    | 'pinnedSkillIds'
    | 'autoSyncDraft'
  >
>;

export interface ProjectChatSendRequest {
  readonly requestId: string;
  readonly projectId: string;
  readonly userMessage: string;
  readonly creationMode: ProjectCreationMode;
  readonly derivativeSubMode?: DerivativeSubMode;
  readonly referenceBookIds?: readonly string[];
  readonly referenceSnippet?: string;
  readonly pinnedSkillIds?: readonly string[];
  readonly autoSyncDraft?: boolean;
}

export interface ProjectChatSendResponse {
  readonly session: ProjectChatSession;
  readonly assistantMessage: ProjectChatMessage;
  readonly updatedProject?: NovelProject;
  readonly updatedSettings?: AppSettings;
}

export interface ApplyProjectProposalRequest {
  readonly projectId: string;
  readonly action: 'apply-current' | 'create-new';
  readonly proposal: ProjectSettingProposal;
}

export interface ExtractCustomSkillRequest {
  readonly rawNotes: string;
  readonly preferredTitle?: string;
  readonly preferredStages?: readonly WriterSkillStage[];
}

export type ProjectChatStreamEvent =
  | { readonly requestId: string; readonly type: 'status'; readonly label: string }
  | {
      readonly requestId: string;
      readonly type: 'skill_loaded';
      readonly skills: readonly SkillBadgeSummary[];
    }
  | { readonly requestId: string; readonly type: 'delta'; readonly text: string }
  | {
      readonly requestId: string;
      readonly type: 'tool_start';
      readonly callId: string;
      readonly toolName: ProjectAgentToolName;
      readonly summary: string;
    }
  | {
      readonly requestId: string;
      readonly type: 'tool_result';
      readonly callId: string;
      readonly toolName: ProjectAgentToolName;
      readonly ok: boolean;
      readonly summary: string;
      readonly detail?: string;
      readonly card?: ProjectChatCard;
    }
  | { readonly requestId: string; readonly type: 'card'; readonly card: ProjectChatCard }
  | {
      readonly requestId: string;
      readonly type: 'suggestions';
      readonly items: readonly string[];
    }
  | {
      readonly requestId: string;
      readonly type: 'done';
      readonly message: ProjectChatMessage;
    }
  | { readonly requestId: string; readonly type: 'error'; readonly message: string };
