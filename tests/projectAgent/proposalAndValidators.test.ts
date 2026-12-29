import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@shared/constants';
import {
  parseApplyProjectProposalRequest,
  parseExtractCustomSkillRequest,
  parseProjectChatPrefsPatch,
  parseProjectChatSendRequest,
  parseSkillSettingsConfig,
} from '../../src/main/ipc/validators/projectChat';
import { parseAppSettings } from '../../src/main/ipc/validators/settings';
import { projectChatFileName } from '../../src/main/services/storage/projectChatOps';
import {
  cleanupProjectAgentTestEnv,
  createAgentHarness,
  installUnmockedFetchSentinel,
} from './fixtures';

beforeEach(() => {
  installUnmockedFetchSentinel();
});

afterEach(async () => {
  await cleanupProjectAgentTestEnv();
});

describe('设定提案落盘（防连载覆盖保护 / 删书清理）与自定义技能提炼及 IPC 校验', () => {
  it('applyProposal 新建独立新书保留 other 角色与口头禅；apply-current 保护已有非空正文不被覆盖；删书同步删除会话文件', async () => {
    const { dir, storage, agent } = await createAgentHarness();
    const ws = await storage.loadWorkspace();

    const newWs = await agent.applyProposal({
      projectId: ws.project.id,
      action: 'create-new',
      proposal: {
        creationMode: 'derivative',
        derivativeSubMode: 'fusion-remix',
        title: '《赛博勘误局》',
        subtitle: '二创换壳爽文',
        targetPlatform: 'fanqie',
        styles: ['科幻', '反套路'],
        premise: '底层维修工给赛博法则打补丁',
        goldenFinger: '法则终端',
        sourceBookTitles: ['对标源书'],
        starterCharacters: [
          {
            name: '老陈',
            role: 'other',
            persona: '看门情报贩子',
            catchphrase: '规矩得加钱',
            secretGoal: '寻找旧时代密钥',
          },
        ],
        starterChapters: [
          { chapterNo: 1, title: '第1章 故障警报', outline: '三百字死局', hook: '核心熔毁' },
        ],
      },
    });

    expect(newWs.project.id).not.toBe(ws.project.id);
    expect(newWs.project.fusionDna?.sourceTitles).toEqual(['对标源书']);
    expect(newWs.characters[0]?.role).toBe('other');
    expect(newWs.characters[0]?.catchphrase).toBe('规矩得加钱');
    expect(newWs.characters[0]?.notes).toContain('寻找旧时代密钥');

    // 先写入一段已写正文与对话会话，验证 apply-current 不会冲掉已有章节正文
    const writtenChapter = {
      ...newWs.chapters[0],
      content: '这是已经辛辛苦苦写好的四千字第一章正文，绝不能被提案覆盖！',
    };
    await storage.saveChapters([writtenChapter], newWs.project.id);
    await storage.updateProjectChatPrefs(newWs.project.id, { creationMode: 'derivative' });
    const chatPath = path.join(dir, projectChatFileName(newWs.project.id));
    await expect(fs.access(chatPath)).resolves.toBeUndefined();

    const updatedCurrentWs = await agent.applyProposal({
      projectId: newWs.project.id,
      action: 'apply-current',
      proposal: {
        creationMode: 'original',
        title: '《赛博勘误局·改》',
        subtitle: '新副标题',
        targetPlatform: 'qidian',
        styles: ['科幻'],
        premise: '新梗概',
        goldenFinger: '新外挂',
        starterChapters: [{ chapterNo: 1, title: '第1章 试图覆盖', outline: '新细纲' }],
      },
    });
    expect(updatedCurrentWs.project.title).toBe('《赛博勘误局·改》');
    expect(updatedCurrentWs.chapters[0]?.content).toContain('绝不能被提案覆盖');

    // 删除该作品后，对应的 project-chat-*.json 孤儿文件也必须被一并清理
    await storage.deleteProject(newWs.project.id);
    await expect(fs.access(chatPath)).rejects.toThrow();
  });

  it('extractCustomSkill 支持在线 JSON 结构化提炼，并在在线返回脏数据时平滑降级本地解析', async () => {
    const { storage, agent } = await createAgentHarness();
    const ws = await storage.loadWorkspace();
    await storage.saveSettings({
      ...ws.settings,
      llm: { ...ws.settings.llm, model: 'deepseek-flash', apiKey: 'sk-online-extract' },
    });

    vi.stubGlobal('fetch', async () =>
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: '黄金三百字入戏法',
                summary: '三百字内立住危机与行动',
                genres: ['玄幻'],
                stages: ['ideation', 'chapter'],
                triggerKeywords: ['开篇'],
                rules: ['第一段必须出现动作冲突。'],
                checklist: ['是否三百字内已发生冲突？'],
              }),
            },
          },
        ],
      }),
    );
    const onlineSkill = await agent.extractCustomSkill({ rawNotes: '开篇三百字内必须直接进入动作冲突现场' });
    expect(onlineSkill.title).toBe('黄金三百字入戏法');
    expect(onlineSkill.genres).toEqual(['玄幻']);

    // 在线返回坏 JSON 时自动降级解析 SKILL.md，不抛异常
    vi.stubGlobal('fetch', async () =>
      Response.json({ choices: [{ message: { content: '这不是JSON' } }] }),
    );
    const md = `---\nname: 悬疑物证锚点法\ndescription: 每章埋一个反常物证\n---\n- 开篇两百字必须出现违背常理的物证细节。`;
    const fallbackSkill = await agent.extractCustomSkill({ rawNotes: md });
    expect(fallbackSkill.title).toBe('悬疑物证锚点法');
    expect(fallbackSkill.isCustom).toBe(true);
  });

  it('全面覆盖 IPC 入参校验器正向规整与非法载荷拦截', () => {
    expect(parseProjectChatSendRequest({ requestId: 'r', projectId: 'p', userMessage: 'hi', creationMode: 'hack' })).toBeNull();
    expect(parseProjectChatPrefsPatch({ creationMode: 'invalid' })).toBeNull();
    expect(parseProjectChatPrefsPatch({ referenceBookIds: [123] })).toBeNull();
    expect(parseProjectChatPrefsPatch({ autoSyncDraft: 'yes' })).toBeNull();
    expect(
      parseProjectChatPrefsPatch({
        creationMode: 'derivative',
        derivativeSubMode: 'remake-polish',
        referenceSnippet: 'abc',
        autoSyncDraft: true,
      }),
    ).toEqual({
      creationMode: 'derivative',
      derivativeSubMode: 'remake-polish',
      referenceSnippet: 'abc',
      autoSyncDraft: true,
    });

    expect(parseSkillSettingsConfig({ customSkills: 'bad', disabledBuiltinIds: [], autoLoadInChat: true })).toBeNull();
    expect(parseSkillSettingsConfig({ customSkills: [], disabledBuiltinIds: [1], autoLoadInChat: true })).toBeNull();
    expect(parseExtractCustomSkillRequest({ rawNotes: '短' })).toBeNull();

    const parsedProp = parseApplyProjectProposalRequest({
      projectId: 'p1',
      action: 'create-new',
      proposal: {
        creationMode: 'original',
        title: '《新书》',
        subtitle: '卖点',
        targetPlatform: 'fanqie',
        styles: ['爽文'],
        premise: '梗概',
        goldenFinger: '外挂',
        starterCharacters: [{ name: '配角甲', role: 'other', persona: '神秘人', catchphrase: '呵呵', secretGoal: '夺宝' }],
      },
    });
    expect(parsedProp?.proposal.starterCharacters?.[0]?.role).toBe('other');
    expect(parsedProp?.proposal.starterCharacters?.[0]?.secretGoal).toBe('夺宝');
    expect(parseApplyProjectProposalRequest({ projectId: 'p1', action: 'overwrite', proposal: {} })).toBeNull();

    expect(
      parseAppSettings({
        ...DEFAULT_SETTINGS,
        skills: { customSkills: [], disabledBuiltinIds: ['fq-title-blurb'], autoLoadInChat: false },
      })?.skills?.autoLoadInChat,
    ).toBe(false);
  });
});
