// 作品设定 AI 立项对话会话按项目隔离原子持久化（切书自动切换专属对话历史，删书同步清理）。
import type {
  DerivativeSubMode,
  ProjectChatCard,
  ProjectChatMessage,
  ProjectChatPrefsPatch,
  ProjectChatSession,
  ProjectChatToolTrace,
  ProjectCreationMode,
} from '../../../shared/types';
import { isProjectAgentToolName } from '../../../shared/writerSkills';
import { readEnvelope, writeEnvelope } from './envelope';
import { isRecord } from './guards';
import type { StorageContext } from './types';

export type { ProjectChatPrefsPatch } from '../../../shared/types';

export function projectChatFileName(projectId: string): string {
  const safeId = projectId.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
  return `project-chat-${safeId}.json`;
}

function createDefaultChatSession(
  projectId: string,
  creationMode: ProjectCreationMode = 'original',
): ProjectChatSession {
  return {
    projectId,
    creationMode,
    derivativeSubMode: 'fusion-remix',
    referenceBookIds: [],
    referenceSnippet: '',
    pinnedSkillIds: [],
    autoSyncDraft: false,
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

function isProjectChatCard(c: unknown): c is ProjectChatCard {
  if (!isRecord(c) || typeof c.kind !== 'string') return false;
  if (c.kind === 'title-candidates' || c.kind === 'reference-books') return Array.isArray(c.items);
  if (c.kind === 'project-proposal') return isRecord(c.proposal);
  if (c.kind === 'custom-skill-saved') return isRecord(c.skill);
  return false;
}

function parseToolTraceItem(t: unknown): ProjectChatToolTrace | null {
  if (!isRecord(t) || typeof t.callId !== 'string' || !isProjectAgentToolName(t.toolName) || typeof t.summary !== 'string') {
    return null;
  }
  const status: 'running' | 'success' | 'error' =
    t.status === 'error' || t.status === 'running' ? t.status : 'success';
  return {
    callId: t.callId,
    toolName: t.toolName,
    status,
    summary: t.summary,
    ...(typeof t.detail === 'string' ? { detail: t.detail } : {}),
  };
}

function normalizeChatMessage(raw: unknown): ProjectChatMessage | null {
  if (!isRecord(raw) || (raw.role !== 'user' && raw.role !== 'assistant') || typeof raw.content !== 'string') {
    return null;
  }
  const loadedSkills = Array.isArray(raw.loadedSkills)
    ? raw.loadedSkills
        .filter(isRecord)
        .filter((s) => typeof s.id === 'string' && typeof s.title === 'string')
        .map((s) => ({
          id: String(s.id),
          title: String(s.title),
          ...(s.isCustom === true ? { isCustom: true } : {}),
          ...(s.isPreset === true ? { isPreset: true } : {}),
        }))
    : undefined;
  const toolTraces = Array.isArray(raw.toolTraces)
    ? raw.toolTraces.map(parseToolTraceItem).filter((t): t is ProjectChatToolTrace => t !== null)
    : undefined;
  const cards = Array.isArray(raw.cards) ? raw.cards.filter(isProjectChatCard) : undefined;

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    role: raw.role,
    content: raw.content.slice(0, 16000),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    ...(raw.creationMode === 'original' || raw.creationMode === 'derivative' ? { creationMode: raw.creationMode } : {}),
    ...(loadedSkills ? { loadedSkills } : {}),
    ...(toolTraces ? { toolTraces } : {}),
    ...(cards ? { cards } : {}),
    ...(Array.isArray(raw.suggestions)
      ? { suggestions: raw.suggestions.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 5) }
      : {}),
    ...(raw.isFallback === true ? { isFallback: true } : {}),
  };
}

function normalizeChatSession(projectId: string, raw: unknown): ProjectChatSession {
  const def = createDefaultChatSession(projectId);
  if (!isRecord(raw)) return def;
  const creationMode: ProjectCreationMode = raw.creationMode === 'derivative' ? 'derivative' : 'original';
  const derivativeSubMode: DerivativeSubMode =
    raw.derivativeSubMode === 'transmigration-fanfic' || raw.derivativeSubMode === 'remake-polish'
      ? raw.derivativeSubMode
      : 'fusion-remix';

  return {
    projectId,
    creationMode,
    derivativeSubMode,
    referenceBookIds: Array.isArray(raw.referenceBookIds)
      ? raw.referenceBookIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 12)
      : [],
    referenceSnippet: typeof raw.referenceSnippet === 'string' ? raw.referenceSnippet.slice(0, 4000) : '',
    pinnedSkillIds: Array.isArray(raw.pinnedSkillIds)
      ? raw.pinnedSkillIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 24)
      : [],
    autoSyncDraft: raw.autoSyncDraft === true,
    messages: Array.isArray(raw.messages)
      ? raw.messages.map(normalizeChatMessage).filter((m): m is ProjectChatMessage => m !== null).slice(-60)
      : [],
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : def.updatedAt,
  };
}

export async function loadProjectChatSession(ctx: StorageContext, projectId: string): Promise<ProjectChatSession> {
  const cleanId = projectId.trim() || 'default';
  const env = await readEnvelope<unknown>(ctx, projectChatFileName(cleanId));
  return normalizeChatSession(cleanId, env?.data);
}

export async function saveProjectChatSession(ctx: StorageContext, session: ProjectChatSession): Promise<ProjectChatSession> {
  const cleanId = session.projectId.trim() || 'default';
  const normalized = normalizeChatSession(cleanId, { ...session, updatedAt: new Date().toISOString() });
  await writeEnvelope(ctx, projectChatFileName(cleanId), normalized);
  return normalized;
}

export async function clearProjectChatSession(
  ctx: StorageContext,
  projectId: string,
  creationMode?: ProjectCreationMode,
): Promise<ProjectChatSession> {
  const prev = await loadProjectChatSession(ctx, projectId);
  return saveProjectChatSession(ctx, {
    ...prev,
    creationMode: creationMode ?? prev.creationMode,
    messages: [],
    updatedAt: new Date().toISOString(),
  });
}

export async function updateProjectChatPrefs(
  ctx: StorageContext,
  projectId: string,
  patch: ProjectChatPrefsPatch,
): Promise<ProjectChatSession> {
  const prev = await loadProjectChatSession(ctx, projectId);
  return saveProjectChatSession(ctx, {
    ...prev,
    ...(patch.creationMode !== undefined ? { creationMode: patch.creationMode } : {}),
    ...(patch.derivativeSubMode !== undefined ? { derivativeSubMode: patch.derivativeSubMode } : {}),
    ...(patch.referenceBookIds !== undefined ? { referenceBookIds: patch.referenceBookIds } : {}),
    ...(patch.referenceSnippet !== undefined ? { referenceSnippet: patch.referenceSnippet } : {}),
    ...(patch.pinnedSkillIds !== undefined ? { pinnedSkillIds: patch.pinnedSkillIds } : {}),
    ...(patch.autoSyncDraft !== undefined ? { autoSyncDraft: patch.autoSyncDraft } : {}),
  });
}
