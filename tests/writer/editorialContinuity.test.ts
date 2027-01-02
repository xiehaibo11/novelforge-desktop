import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import type { ChapterItem, StoryLedger } from '@shared/types';
import { WriterService } from '../../src/main/services/writerService';
import { buildActPlan } from '../../src/main/services/writer/actPlan';
import { priorContext, recentReviewEvidence } from '../../src/main/services/writer/chapterEvidence';
import { buildChapterSharedContextLines } from '../../src/main/services/writer/chapterPrompt';
import { STORY_CHECKS } from '../../src/main/services/writer/continuityRules';
import { normalizeSceneBeats } from '../../src/main/services/writer/sceneBeats';
import { createEmptyStoryLedger } from '../../src/main/services/writer/storyLedger';
import { AI_PLAN_REPLY, createConfiguredLlm, SAMPLE_CHAPTER, SAMPLE_CHARACTERS } from './fixtures';

afterEach(() => vi.unstubAllGlobals());

const project = { ...DEFAULT_PROJECT, goldenFinger: '开始条件。' + '背景。'.repeat(220) + '每次使用都要交还旧物。' };
const chapter = { ...SAMPLE_CHAPTER, chapterNo: 6, title: '第6章：失踪的钥匙', content: '案卷锁在柜中。'.repeat(160) };
const req = { chapter, project, characters: SAMPLE_CHARACTERS, openForeshadows: [] };
const service = (): WriterService => new WriterService(async () => createConfiguredLlm());

function capture(reply: (prompt: string, i: number) => string): string[] {
  const prompts: string[] = [];
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { messages: Array<{ content: string }> };
    const text = body.messages.map((m) => m.content).join('\n');
    prompts.push(text);
    return Response.json({ choices: [{ message: { content: reply(text, prompts.length) } }] });
  });
  return prompts;
}

describe('连载写作与主编审核的共同约束', () => {
  it('细纲、分场、写作、续写、补字、审稿和定点修订每次只注入一份，保留人物自己的口气', async () => {
    const prompts = capture((text) => {
      if (text.includes('待审查正文')) return JSON.stringify({ overallScore: 88, verdict: '可保留', issues: [] });
      if (text.includes('定点外科手术')) return chapter.content;
      if (text.includes('四拍细纲（本章将') || text.includes('Scene Beats')) return AI_PLAN_REPLY;
      return '案卷锁在柜中。'.repeat(95);
    });
    const writer = service();
    await writer.generateNextChapterOutline({ ...req, nextChapterNo: 6, recentChapters: [] });
    await writer.planChapterSceneBeats(req);
    await writer.generateChapterText({ ...req, mode: 'expand', targetWords: 4000 });
    await writer.generateChapterText({ ...req, mode: 'continue', targetWords: 1100 });
    await writer.reviewChapter(req);
    await writer.reviseChapterByReview({ ...req, issues: [], targetWords: 1200 });

    expect(prompts.some((p) => p.includes('仅补尚未落地'))).toBe(true);
    expect(prompts.some((p) => p.includes('智能融合续写'))).toBe(true);
    expect(prompts.some((p) => p.includes('谁到哪一幕才获得关键消息'))).toBe(true);
    expect(prompts.some((p) => p.includes('定点外科手术'))).toBe(true);
    expect(STORY_CHECKS.length).toBeLessThan(360);
    for (const prompt of prompts) {
      expect(prompt.split(STORY_CHECKS)).toHaveLength(2);
      expect(prompt.match(/严禁使用 AI 网文高频重名/g)).toHaveLength(1);
      expect(prompt).toContain('已交代的策略直接执行');
      expect(prompt).toContain('底牌、援军去向和胜负留到起效时揭晓');
      expect(prompt).toContain('反派只凭亲见');
      expect(prompt).toContain('外援为何赶到');
      expect(prompt).toContain('计价单位');
      expect(prompt).toContain('账期');
      expect(prompt).toContain('伤势和持物');
      expect(prompt).toContain('换人换地又靠同一招取胜');
      expect(prompt).not.toMatch(/至少 4–6 轮|别让整章只有 2 个人|对手灰头土脸离场/);
    }
  });

  it('保留前幕全文时不重复贴首尾摘要，也不重复塞入长细纲', async () => {
    const mark = '塔门先开又落锁。';
    const drafts = capture((_p, i) => (i === 1 ? mark : '') + '推开门后才发觉不对。'.repeat(110));
    const input = { ...chapter, outlineConflict: '案卷里的字迹是新的。'.repeat(40) };
    await service().generateChapterText({ ...req, chapter: input, mode: 'expand', targetWords: 4000 });
    expect(drafts).toHaveLength(4);
    for (const p of drafts.slice(1)) {
      expect(p.split(mark)).toHaveLength(2);
      expect(p.split(input.outlineConflict)).toHaveLength(2);
    }
  });

  it('单段或三段成章时，合在一次请求内的分场不会提前要求停笔', () => {
    const beats = normalizeSceneBeats({ sceneBeats: [1, 2, 3, 4].map((n) => ({
      location: '旧宅', goal: `第${n}个动作`, endState: `第${n}次变化`,
    })) });
    for (const target of [2000, 2500, 4000]) {
      const plans = buildActPlan({ ...req, mode: 'expand' }, target, beats);
      expect(plans.map((p) => p.instruction).join('').match(/次变化/g)).toHaveLength(4);
      for (const p of plans) expect(p.instruction.match(/到此收笔/g)).toHaveLength(1);
    }
  });

  it('重写旧章保留更早事件与常规规则，剔除之后才产生的人物状态和伏笔', () => {
    const ledger: StoryLedger = {
      ...createEmptyStoryLedger(),
      worldRules: ['碰响铜铃才能开锁'],
      inventory: ['未来才拿到的金匙'],
      irreversibleFacts: ['末章焚毁了库房'],
      chapterEvents: [2, 6, 9].map((n) => ({
        chapterNo: n, title: '旧宅', summary: `第${n}次进入`, location: '庭院', keyChanges: [],
      })),
    };
    const characters = [{ ...SAMPLE_CHARACTERS[0], currentState: '终章才归乡' }];
    const prompt = buildChapterSharedContextLines({
      ...req, characters, mode: 'expand', storyLedger: ledger,
      openForeshadows: [{ id: 'future', plantedChapter: 9, title: '未来的证人', detail: '未知', status: 'open' }],
    }).join('\n');
    expect(prompt).toContain('第2次进入');
    expect(prompt).toContain('碰响铜铃才能开锁');
    expect(prompt).not.toMatch(/第6次进入|第9次进入|未来的证人|终章才归乡|末章焚毁|未来才拿/);
    const later = priorContext(10, characters, ledger, '旧宅');
    expect(later.cast).toContain('终章才归乡');
    expect(later.ledgerBlock).toContain('末章焚毁');
  });

  it('近三章参照只取旧章实录或摘要，未发生的预拟胜利不能拿来判定套路重复', () => {
    const prior: ChapterItem[] = [1, 2, 3, 4].map((n) => ({
      ...chapter, chapterNo: n, title: `旧卷${n}`, content: `第${n}次落锁`, outlinePayoff: '计划中的获救',
    }));
    const evidence = recentReviewEvidence([...prior, { ...chapter, chapterNo: 5, content: '' }, chapter], 6);
    expect(evidence).toContain('第2次落锁');
    expect(evidence).toContain('第4次落锁');
    expect(evidence).not.toMatch(/第1次落锁|计划中的获救|第6章/);
  });

  it('主编审稿保留设定末尾的限制、长篇中段证据和节选范围提示', async () => {
    const prompts = capture(() => JSON.stringify({ overallScore: 88, verdict: '暂无明显问题', issues: [] }));
    const content = '上'.repeat(4000) + '中段结账证据' + '下'.repeat(4000);
    const report = await service().reviewChapter({ ...req, chapter: { ...chapter, content } });
    expect(prompts[0]).toContain('中段结账证据');
    expect(prompts[0]).toContain('每次使用都要交还旧物');
    expect(prompts[0]).toContain('证据不足的疑点只在总评中说明待核');
    expect(prompts[0]).toContain('逐字摘录本章原句');
    expect(report.verdict).toContain('仅抽查了首、中、尾节选');
    expect(report.issues).toEqual([]);
  });
});
