// IPC 通道：工作区与项目、章节、人物、伏笔、账本保存。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { ChapterItem, CharacterCard, ForeshadowItem, NovelProject, StoryLedger, WorkspaceState } from '../../../shared/types';
import type { IpcHandlerDeps } from '../deps';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { syncMainSkillSettings } from '../../services/writer/skillBlock';
import { parseCreateProjectRequest, parseProjectPatch } from '../validators/project';
import { parseChapterItem, parseCharacterCard, parseForeshadowItem, parseStoryLedger } from '../validators/writer';

export function registerWorkspaceChannels(deps: IpcHandlerDeps): void {
  const { storage } = deps;
  registerChannel<WorkspaceState>(IPC_CHANNELS.WORKSPACE_LOAD, async () =>
    toSafeResult(async () => {
      const ws = await storage.loadWorkspace();
      syncMainSkillSettings(ws.settings.skills);
      return ws;
    }, 'WORKSPACE_LOAD_ERROR'),
  );

  registerChannel<NovelProject>(IPC_CHANNELS.PROJECT_UPDATE, async (_event, rawPatch, rawProjectId) => {
    const patch = parseProjectPatch(rawPatch);
    if (!patch) {
      return validationError('工程更新参数无效');
    }
    if (rawProjectId !== undefined && typeof rawProjectId !== 'string') {
      return validationError('作品 ID 参数无效');
    }
    return toSafeResult(() => storage.updateProject(patch, rawProjectId), 'PROJECT_UPDATE_ERROR');
  });

  registerChannel<WorkspaceState>(IPC_CHANNELS.PROJECT_CREATE, async (_event, rawReq) => {
    const req = parseCreateProjectRequest(rawReq);
    if (!req) {
      return validationError('新建项目参数无效，请提供作品书名');
    }
    return toSafeResult(() => storage.createProject(req), 'PROJECT_CREATE_ERROR');
  });

  registerChannel<WorkspaceState>(IPC_CHANNELS.PROJECT_SWITCH, async (_event, rawId) => {
    if (typeof rawId !== 'string' || rawId.trim().length === 0) {
      return validationError('项目 ID 不能为空');
    }
    return toSafeResult(() => storage.switchProject(rawId.trim()), 'PROJECT_SWITCH_ERROR');
  });

  registerChannel<WorkspaceState>(IPC_CHANNELS.PROJECT_DELETE, async (_event, rawId) => {
    if (typeof rawId !== 'string' || rawId.trim().length === 0) {
      return validationError('待删除的项目 ID 不能为空');
    }
    return toSafeResult(() => storage.deleteProject(rawId.trim()), 'PROJECT_DELETE_ERROR');
  });

  registerChannel<ChapterItem[]>(IPC_CHANNELS.CHAPTERS_SAVE, async (_event, rawList, rawProjectId) => {
    if (!Array.isArray(rawList)) {
      return validationError('章节列表格式无效');
    }
    if (rawProjectId !== undefined && typeof rawProjectId !== 'string') {
      return validationError('项目 ID 格式无效');
    }
    const chapters: ChapterItem[] = [];
    for (const item of rawList) {
      const parsed = parseChapterItem(item);
      if (!parsed) {
        return validationError('章节数据字段不完整或格式错误');
      }
      chapters.push(parsed);
    }
    const targetProjectId = typeof rawProjectId === 'string' && rawProjectId.trim().length > 0 ? rawProjectId.trim() : undefined;
    return toSafeResult(() => storage.saveChapters(chapters, targetProjectId), 'CHAPTERS_SAVE_ERROR');
  });

  registerChannel<CharacterCard[]>(IPC_CHANNELS.CHARACTERS_SAVE, async (_event, rawList, rawProjectId) => {
    if (!Array.isArray(rawList)) {
      return validationError('角色设定列表格式无效');
    }
    if (rawProjectId !== undefined && typeof rawProjectId !== 'string') {
      return validationError('项目 ID 格式无效');
    }
    const characters: CharacterCard[] = [];
    for (const item of rawList) {
      const parsed = parseCharacterCard(item);
      if (!parsed) {
        return validationError('角色卡片字段格式错误');
      }
      characters.push(parsed);
    }
    const targetProjectId = typeof rawProjectId === 'string' && rawProjectId.trim().length > 0 ? rawProjectId.trim() : undefined;
    return toSafeResult(() => storage.saveCharacters(characters, targetProjectId), 'CHARACTERS_SAVE_ERROR');
  });

  registerChannel<ForeshadowItem[]>(IPC_CHANNELS.FORESHADOWS_SAVE, async (_event, rawList, rawProjectId) => {
    if (!Array.isArray(rawList)) {
      return validationError('伏笔台账列表格式无效');
    }
    if (rawProjectId !== undefined && typeof rawProjectId !== 'string') {
      return validationError('项目 ID 格式无效');
    }
    const foreshadows: ForeshadowItem[] = [];
    for (const item of rawList) {
      const parsed = parseForeshadowItem(item);
      if (!parsed) {
        return validationError('伏笔条目字段格式错误');
      }
      foreshadows.push(parsed);
    }
    const targetProjectId = typeof rawProjectId === 'string' && rawProjectId.trim().length > 0 ? rawProjectId.trim() : undefined;
    return toSafeResult(() => storage.saveForeshadows(foreshadows, targetProjectId), 'FORESHADOWS_SAVE_ERROR');
  });

  registerChannel<StoryLedger>(IPC_CHANNELS.STORY_LEDGER_SAVE, async (_event, rawLedger, rawProjectId) => {
    const ledger = parseStoryLedger(rawLedger);
    if (!ledger) {
      return validationError('记忆账本数据格式无效');
    }
    if (rawProjectId !== undefined && typeof rawProjectId !== 'string') {
      return validationError('项目 ID 格式无效');
    }
    const targetProjectId = typeof rawProjectId === 'string' && rawProjectId.trim().length > 0 ? rawProjectId.trim() : undefined;
    return toSafeResult(() => storage.saveStoryLedger(ledger, targetProjectId), 'STORY_LEDGER_SAVE_ERROR');
  });
}
