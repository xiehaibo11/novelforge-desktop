import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectChatCard, ProjectChatSendResponse } from '@shared/types';
import { extractStoryIdea } from '../../src/main/services/projectAgent/localWizard';
import { LOCAL_GENRE_KITS } from '../../src/main/services/projectAgent/localWizardKits';
import { cleanupProjectAgentTestEnv, createAgentHarness } from './fixtures';

type CardOf<K extends ProjectChatCard['kind']> = Extract<ProjectChatCard, { kind: K }>;

function cardOf<K extends ProjectChatCard['kind']>(res: ProjectChatSendResponse, kind: K): CardOf<K> {
  const card = res.assistantMessage.cards?.find((c): c is CardOf<K> => c.kind === kind);
  if (!card) throw new Error(`缺少卡片 ${kind}`);
  return card;
}

describe('离线立项向导', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', async () => new Response('offline', { status: 503 }));
  });
  afterEach(async () => {
    await cleanupProjectAgentTestEnv();
  });

  it('只保留故事构想，丢掉对 AI 说的指令', () => {
    expect(
      extractStoryIdea('我想写一本都市女频甜宠文，女主是社区医院护士，请起 5 个书名并查重，再生成完整立项卡'),
    ).toBe('都市女频甜宠文，女主是社区医院护士');
    expect(extractStoryIdea('我是新手还没想好写什么，请先帮我检索一下番茄热榜风口')).toBe('');
  });

  it('按题材出设定；后续指令沿用先前构想且书名不重复；可明确换题材', async () => {
    const { storage, agent } = await createAgentHarness();
    const projectId = (await storage.loadWorkspace()).project.id;
    const send = (requestId: string, userMessage: string): Promise<ProjectChatSendResponse> =>
      agent.sendMessage({ requestId, projectId, userMessage, creationMode: 'original' }, () => undefined);

    const first = await send('r1', '我想写一本都市女频甜宠文，女主是社区医院护士，请起 5 个书名并查重');
    const proposal = cardOf(first, 'project-proposal').proposal;
    const firstTitles = cardOf(first, 'title-candidates').items.map((i) => i.title);
    expect(firstTitles).toHaveLength(5);
    expect(proposal.premise).toContain('女主是社区医院护士');
    expect(`${proposal.premise}${firstTitles.join('')}`).not.toMatch(/查重|我想写|宗门|杂役/);

    const second = await send('r2', '再换 5 个书名');
    expect(cardOf(second, 'project-proposal').proposal.premise).toContain('女主是社区医院护士');
    expect(cardOf(second, 'title-candidates').items.some((i) => firstTitles.includes(i.title))).toBe(false);

    const switched = cardOf(await send('r3', '换成末世题材重做一版设定'), 'project-proposal').proposal;
    expect(switched.styles[0]).toBe('末世');
    expect(switched.premise).not.toContain('护士');
  });

  it('每个题材书名够换一轮，且都有三名角色与黄金三章', () => {
    for (const kit of LOCAL_GENRE_KITS) {
      expect(new Set(kit.titles.map(([title]) => title)).size).toBeGreaterThanOrEqual(10);
      expect(kit.characters).toHaveLength(3);
      expect(kit.chapters).toHaveLength(3);
    }
  });
});
