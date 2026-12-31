import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import type { ChapterItem } from '@shared/types';
import { createEmptyStoryLedger } from '../../src/main/services/writer/storyLedger';
import { WriterService } from '../../src/main/services/writerService';
import { useChapterGenerateActions } from '../../src/renderer/components/writerStudio/useChapterGenerateActions';
import { createConfiguredLlm, createUnconfiguredLlm, SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

describe('写作全部由大模型来做', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('没接大模型：写正文、续写、规划细纲、拆分场、审稿、记账、精修全部报错，不出本地模板内容', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const writer = new WriterService(async () => createUnconfiguredLlm());
    const base = { chapter: SAMPLE_CHAPTER, project: DEFAULT_PROJECT, characters: SAMPLE_CHARACTERS, openForeshadows: SAMPLE_FORESHADOWS };
    const written = { ...SAMPLE_CHAPTER, content: '林默把半块灵石塞进阵眼。“掌门，你这阵法没写退出条件。”大阵熄了。' };
    const attempts = [
      () => writer.generateChapterText({ ...base, mode: 'expand', targetWords: 4000 }),
      () => writer.generateChapterText({ ...base, chapter: written, mode: 'continue', targetWords: 1200 }),
      () => writer.generateNextChapterOutline({ nextChapterNo: 2, project: DEFAULT_PROJECT, recentChapters: [written], characters: SAMPLE_CHARACTERS, openForeshadows: SAMPLE_FORESHADOWS }),
      () => writer.planChapterSceneBeats(base),
      () => writer.reviewChapter({ ...base, chapter: written }),
      () => writer.extractChapterLedger({ ...base, chapter: written, currentLedger: createEmptyStoryLedger() }),
      () => writer.reviseChapterByReview({ ...base, chapter: written, issues: [] }),
    ];
    for (const attempt of attempts) await expect(attempt()).rejects.toThrow('还没接入 AI');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('LLM 续推细纲：纠正 AI 给错的章节序号；缺钩子时报错不拿套路补', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    let reply: unknown = {
      title: '第五章 四篆上门抄家',
      outlineHook: '钩子',
      outlineConflict: '冲突',
      outlinePayoff: '爽点',
      memeLine: '金句',
    };
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] })));
    const res = await writer.generateNextChapterOutline({
      nextChapterNo: 4,
      project: DEFAULT_PROJECT,
      recentChapters: [SAMPLE_CHAPTER],
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
    });
    expect(res.chapter.title).toBe('第4章：四篆上门抄家');

    reply = { title: '夜探丹房', outlineConflict: '冲突', outlinePayoff: '爽点' };
    await expect(writer.generateNextChapterOutline({
      nextChapterNo: 2, project: DEFAULT_PROJECT, recentChapters: [SAMPLE_CHAPTER], characters: SAMPLE_CHARACTERS, openForeshadows: SAMPLE_FORESHADOWS,
    })).rejects.toThrow('细纲缺');
  });

  it('记账回复缺摘要时报错；省略 newCharacters 时不回退本地正则建人物卡', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    let reply: unknown = {};
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] })));
    const req = {
      chapter: { ...SAMPLE_CHAPTER, content: '闻言，周执事冷笑一声，林清河转身挡在门前。' },
      project: DEFAULT_PROJECT,
      characters: [],
      openForeshadows: [],
      currentLedger: createEmptyStoryLedger(),
    };
    await expect(writer.extractChapterLedger(req)).rejects.toThrow('缺章节摘要');

    reply = { chapterSummary: '周执事在门前拦路。' };
    const extracted = await writer.extractChapterLedger(req);
    expect(extracted.chapterSummary).toBe('周执事在门前拦路。');
    expect(extracted.newCharacters).toEqual([]);
  });

  it('审稿既没评分也没总评时报错；AI 返回空问题清单时不塞入本地规则挑的毛病', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    let reply: unknown = {};
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] })));
    // 纯旁白无对话且地点与标题不符：本地规则会挑出多条毛病，用来验证 AI 说没毛病时不会被顶替
    const req = {
      chapter: { ...SAMPLE_CHAPTER, title: '第1章：废丹房夜审', content: '演武场上风吹过石阶。'.repeat(120) },
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: [],
    };
    await expect(writer.reviewChapter(req)).rejects.toThrow('缺评分与总评');

    reply = { overallScore: 93, verdict: '节奏紧凑，无需改动', issues: [] };
    const report = await writer.reviewChapter(req);
    expect(report.overallScore).toBe(93);
    expect(report.issues).toEqual([]);
  });

  it('手动开写下一章前先给未记账的上一章记账（失败即停）；写章失败把原因留在正文上方常驻栏', async () => {
    const ch1: ChapterItem = { ...SAMPLE_CHAPTER, id: 'c1', chapterNo: 1, content: '第一章正文' };
    const ch2: ChapterItem = { ...SAMPLE_CHAPTER, id: 'c2', chapterNo: 2, title: '第2章：破局', content: '' };
    let ledgerOk = false;
    let generateCalled = 0;
    const warnings: Array<string | null> = [];
    const ctx: Record<string, unknown> = {
      api: {
        generateChapterText: async () => {
          generateCalled += 1;
          return { ok: false, error: { code: 'LLM_ERROR', message: '会员额度已用完' } };
        },
      },
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      foreshadows: [],
      premiseDraft: '',
      autoPlanBeats: false,
      ledgerDraft: createEmptyStoryLedger(),
      chaptersRef: { current: [ch1, ch2] },
      charactersRef: { current: SAMPLE_CHARACTERS },
      foreshadowsRef: { current: [] },
      storyLedgerRef: { current: createEmptyStoryLedger() },
      activeChapterIdRef: { current: 'c2' },
      projectIdRef: { current: 'proj-1' },
      isMountedRef: { current: true },
      stopRequestedRef: { current: false },
      generatingChapterIdRef: { current: null },
      baseContinueContentRef: { current: '' },
      targetChapterWordsRef: { current: 4000 },
      setGenWarning: (msg: string | null) => warnings.push(msg),
      handleExtractLedger: async () => ledgerOk,
      persistChapterList: async () => true,
    };
    const shared = new Proxy(ctx, { get: (target, key) => target[String(key)] ?? (() => undefined) });
    const { generateChapter } = useChapterGenerateActions(shared as unknown as Parameters<typeof useChapterGenerateActions>[0]);

    // 上一章没记成账：直接停下，不开写第 2 章
    expect(await generateChapter('expand', ch2)).toBeNull();
    expect(generateCalled).toBe(0);

    // 上一章记账通过后才开写；写作失败把原因写进 setGenWarning 常驻显示
    ledgerOk = true;
    expect(await generateChapter('expand', ch2)).toBeNull();
    expect(generateCalled).toBe(1);
    expect(warnings.at(-1)).toBe('没写成：会员额度已用完');
  });
});
