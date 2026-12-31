import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomWriterSkill, ProjectChatStreamEvent } from '@shared/types';
import { matchSkillsForIdeationChat } from '@shared/writerSkills';
import { buildWriterSkillBlock } from '../../src/main/services/writer/skillBlock';
import {
  cleanupProjectAgentTestEnv,
  createAgentHarness,
  installUnmockedFetchSentinel,
  makeSseResponse,
} from './fixtures';

beforeEach(() => {
  installUnmockedFetchSentinel();
});

afterEach(async () => {
  await cleanupProjectAgentTestEnv();
});

describe('ProjectAgentService 多跳工具执行、防源书词泄漏与中断降级边界', () => {
  it('未配置 LLM 时走本地立项向导；大量自定义技能匹配时平台必选技能永不被裁切', async () => {
    vi.stubGlobal('fetch', async () => new Response('offline', { status: 503 }));
    const { storage, agent } = await createAgentHarness();
    const ws = await storage.loadWorkspace();

    const manyCustom: CustomWriterSkill[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `custom-many-${idx}`,
      title: `自定义技法${idx}`,
      tab: '自定义技能',
      genres: ['穿书'],
      stages: ['ideation'],
      defaultOn: true,
      isCustom: true,
      summary: '测试技能',
      rules: ['执行规则'],
      checklist: [],
      sources: [],
      createdAt: '2026-12-20T00:00:00.000Z',
      updatedAt: '2026-12-20T00:00:00.000Z',
    }));
    const matched = matchSkillsForIdeationChat({
      userText: '穿书',
      styles: ['穿书'],
      creationMode: 'derivative',
      skillSettings: { customSkills: manyCustom, disabledBuiltinIds: [], autoLoadInChat: true },
    });
    expect(matched.some((s) => s.id === 'fq-opening-hook')).toBe(true);
    expect(matched.some((s) => s.id === 'fq-neirong-hongxian')).toBe(true);

    // 没接 AI：直接报错，不用本地模板代答，也不往会话里写东西
    const events: ProjectChatStreamEvent[] = [];
    await expect(agent.sendMessage(
      {
        requestId: 'req-local-1',
        projectId: ws.project.id,
        userMessage: '参考拆书库做一本穿书二创爽文',
        creationMode: 'derivative',
        derivativeSubMode: 'transmigration-fanfic',
        referenceBookIds: [ws.deconstructedBooks[0]?.id ?? ''],
      },
      (ev) => events.push(ev),
    )).rejects.toThrow('还没接入 AI');
    expect(events.some((e) => e.type === 'error')).toBe(true);
    expect((await storage.loadProjectChatSession(ws.project.id)).messages).toHaveLength(0);
  });

  it('在线多跳循环：覆盖书名查重（含二创源书专名泄漏告警）、动态加载/挂载/保存技能与设定提案', async () => {
    const { storage, agent } = await createAgentHarness();
    const ws = await storage.loadWorkspace();
    await storage.saveSettings({
      ...ws.settings,
      llm: { ...ws.settings.llm, model: 'deepseek-flash', apiKey: 'sk-mock-online' },
    });

    let hopCount = 0;
    vi.stubGlobal('fetch', async (url: unknown) => {
      const urlStr = String(url);
      if (!urlStr.includes('/chat/completions')) {
        return new Response('[]', { status: 200 });
      }
      hopCount += 1;
      if (hopCount === 1) {
        // 第 1 个候选书名故意包含内置拆书样本《开局给天道提PR，修仙界全员热更新》的长连续片段以触发 detectSourceTitleLeak
        return makeSseResponse([
          'data: {"choices":[{"delta":{"content":"先查重并加载技能。<tool_call>{\\"tool\\":\\"check_titles_uniqueness\\",\\"args\\":{\\"candidates\\":[{\\"title\\":\\"《给天道提PR：我在异界写代码》\\",\\"angle\\":\\"泄漏测试\\"},{\\"title\\":\\"《诸天补丁工坊》\\",\\"angle\\":\\"原创器物\\"}]}}</tool_call><tool_call>{\\"tool\\":\\"load_writer_skills\\",\\"args\\":{\\"keyword\\":\\"悬疑\\"}}</tool_call><tool_call>{\\"tool\\":\\"save_custom_skill\\",\\"args\\":{\\"title\\":\\"毒舌吐槽节奏\\",\\"summary\\":\\"冷幽默吐槽\\",\\"stages\\":[\\"ideation\\",\\"chapter\\"],\\"rules\\":[\\"对白短促带反差吐槽。\\"]}}</tool_call>"}}]}\n\n',
          'data: [DONE]\n\n',
        ]);
      }
      if (hopCount === 2) {
        return makeSseResponse([
          'data: {"choices":[{"delta":{"content":"继续挂载技能与生成提案。<tool_call>{\\"tool\\":\\"apply_project_skills\\",\\"args\\":{\\"skillIds\\":[\\"fq-reasoning\\"]}}</tool_call><tool_call>{\\"tool\\":\\"propose_project_settings\\",\\"args\\":{\\"title\\":\\"《诸天补丁工坊》\\",\\"subtitle\\":\\"挑错补丁流玄幻\\",\\"targetPlatform\\":\\"fanqie\\",\\"styles\\":[\\"玄幻升级\\"],\\"premise\\":\\"杂役打补丁逆袭\\",\\"goldenFinger\\":\\"勘误终端\\",\\"starterCharacters\\":[{\\"name\\":\\"老周\\",\\"role\\":\\"other\\",\\"persona\\":\\"扫地暗桩\\",\\"catchphrase\\":\\"莫急\\",\\"secretGoal\\":\\"守护残卷\\"}]}}</tool_call>"}}]}\n\n',
          'data: [DONE]\n\n',
        ]);
      }
      return makeSseResponse([
        'data: {"choices":[{"delta":{"content":"全部工具执行完毕！<suggestions>[\\"新建独立新书\\",\\"微调金手指\\"]</suggestions>"}}]}\n\n',
        'data: [DONE]\n\n',
      ]);
    });

    const events: ProjectChatStreamEvent[] = [];
    const res = await agent.sendMessage(
      {
        requestId: 'req-hop-full',
        projectId: ws.project.id,
        userMessage: '帮我查重二创书名、保存技能并生成立项卡',
        creationMode: 'derivative',
      },
      (ev) => events.push(ev),
    );

    expect(hopCount).toBe(3);
    expect(res.updatedProject?.writerSkillIds).toContain('fq-reasoning');
    expect(res.updatedSettings?.skills?.customSkills[0]?.title).toBe('毒舌吐槽节奏');

    // 验证二创源书词泄漏告警分支被真实命中
    const titleCard = res.assistantMessage.cards?.find((c) => c.kind === 'title-candidates');
    expect(titleCard?.kind).toBe('title-candidates');
    if (titleCard?.kind === 'title-candidates') {
      expect(titleCard.items[0]?.sourceLeakWarning).toContain('疑似残留源书');
      expect(titleCard.items[1]?.sourceLeakWarning).toBeUndefined();
    }

    // 验证保存的自定义技能已同步至写作提示词生成器
    const customId = res.updatedSettings?.skills?.customSkills[0]?.id ?? '';
    expect(buildWriterSkillBlock({ styles: [], writerSkillIds: [customId] }, 'chapter', 1)).toContain(
      '毒舌吐槽节奏',
    );
  });

  it('接口报错就照实报错，不用本地模板代答；用户手动 abortRequest 时不脏写会话', async () => {
    const { storage, agent } = await createAgentHarness();
    const ws = await storage.loadWorkspace();
    await storage.saveSettings({
      ...ws.settings,
      llm: { ...ws.settings.llm, model: 'deepseek-flash', apiKey: 'sk-mock-online' },
    });

    // 1) 首包前 500 -> 报错，会话里不留半截消息
    vi.stubGlobal('fetch', async (url: unknown) =>
      String(url).includes('/chat/completions')
        ? new Response('upstream down', { status: 500 })
        : new Response('[]', { status: 200 }),
    );
    await expect(agent.sendMessage(
      {
        requestId: 'req-pre-err',
        projectId: ws.project.id,
        userMessage: '帮我开本新书',
        creationMode: 'original',
      },
      () => undefined,
    )).rejects.toThrow();
    expect((await storage.loadProjectChatSession(ws.project.id)).messages).toHaveLength(0);

    // 2) 用户主动 abortRequest -> 抛 AbortError 且不写入半截消息
    expect(agent.abortRequest('non-existent')).toBe(false);
    const beforeCount = (await storage.loadProjectChatSession(ws.project.id)).messages.length;
    vi.stubGlobal('fetch', async (_url: unknown, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
        });
      });
    });

    const pending = agent.sendMessage(
      {
        requestId: 'req-abort-me',
        projectId: ws.project.id,
        userMessage: '测试中途手动停止',
        creationMode: 'original',
      },
      () => undefined,
    );
    await new Promise<void>((r) => setTimeout(r, 25));
    expect(agent.abortRequest('req-abort-me')).toBe(true);
    await expect(pending).rejects.toThrow('手动停止');

    const afterCount = (await storage.loadProjectChatSession(ws.project.id)).messages.length;
    expect(afterCount).toBe(beforeCount);
  });
});
