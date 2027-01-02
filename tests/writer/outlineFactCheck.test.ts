import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import type { ChapterItem, StoryLedger } from '@shared/types';
import { parseStoryLedger } from '../../src/main/ipc/validators/writer';
import { normalizeStoryLedger } from '../../src/main/services/storage/storyLedgerNormalizers';
import { createEmptyStoryLedger, formatStoryLedgerContext } from '../../src/main/services/writer/storyLedger';
import { WriterService } from '../../src/main/services/writerService';
import { AI_PLAN_REPLY, createConfiguredLlm, SAMPLE_CHAPTER } from './fixtures';

const ch = (chapterNo: number, content: string, summary = ''): ChapterItem => ({
  ...SAMPLE_CHAPTER,
  id: `c${chapterNo}`,
  chapterNo,
  title: `第${chapterNo}章：测试`,
  content,
  ...(summary ? { chapterSummary: summary } : {}),
});

afterEach(() => vi.unstubAllGlobals());

describe('不可逆铁账与上游前置连续性核对', () => {
  it('记账提取 irreversibleFacts 会跨章累积去重、通过校验与归一化，并输出进提示词', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    chapterSummary: '严崇海早先交出的三副温脉主药在本章全部耗尽。',
                    currentTimeLocation: '第十二日冬至前夜 · 碎薪院',
                    protagonistState: '燃髓境二重',
                    inventory: ['断铁尺'],
                    keyChanges: ['三副主药全部耗尽'],
                    irreversibleFacts: [
                      '第31章冬至试火大考已提前考完',
                      '严崇海早先交出的三副主药已于第49章全部耗尽',
                    ],
                    newCharacters: [],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );
    const prevLedger: StoryLedger = {
      ...createEmptyStoryLedger(),
      irreversibleFacts: ['第31章冬至试火大考已提前考完'],
    };
    const res = await new WriterService(async () => createConfiguredLlm()).extractChapterLedger({
      chapter: ch(49, '周铁山沉下脸：“严崇海交出的三副主药全耗尽了。”'),
      project: DEFAULT_PROJECT,
      characters: [],
      openForeshadows: [],
      currentLedger: prevLedger,
    });
    expect(res.updatedLedger.irreversibleFacts).toEqual([
      '第31章冬至试火大考已提前考完',
      '严崇海早先交出的三副主药已于第49章全部耗尽',
    ]);
    expect(parseStoryLedger(res.updatedLedger)?.irreversibleFacts).toEqual(res.updatedLedger.irreversibleFacts);
    expect(normalizeStoryLedger(res.updatedLedger).irreversibleFacts).toEqual(res.updatedLedger.irreversibleFacts);
    const rendered = formatStoryLedgerContext(res.updatedLedger);
    expect(rendered).toContain('不可逆铁账');
    expect(rendered).toContain('严崇海早先交出的三副主药已于第49章全部耗尽');
  });

  it('续推细纲在定稿前前置核对：抓出已耗尽物品吃书并自动改对细纲，且上游能看到上一章完整正文片段', async () => {
    const prompts: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const prompt = (JSON.parse(String(init?.body)) as { messages: { content: string }[] }).messages.at(-1)?.content ?? '';
        prompts.push(prompt);
        const content = prompt.includes('【待审的第')
          ? JSON.stringify({
              conflicts: ['第49章严崇海交出的三副主药已全部耗尽'],
              outlineHook: '陈昼找裴重山批条，起出严氏私库抄没封存的另三副烟熏备药',
              outlineConflict: '另三副备药被火毒熏坏无法常法煎服',
              outlinePayoff: '以灰炉骨文火焙毒提纯无瑕赤炭汤',
              memeLine: '抄没的废药也能焙出救命汤。',
            })
          : JSON.stringify({
              check: '紧接第72章',
              title: '半块破铜值几条命？',
              outlineHook: '陈昼找裴重山放行严崇海早先交出的三副主药',
              outlineConflict: '三副主药被火毒熏坏',
              outlinePayoff: '焙出无瑕温脉汤',
              memeLine: '老药也能救命。',
            });
        return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
      }),
    );

    const book = [
      ch(49, '周铁山沉下脸：“严崇海交出的三副主药全耗尽了。”', '三副主药耗尽'),
      ch(72, `${'中段细节：陈昼把铜哨收进腰带。'.repeat(25)}\n裴重山收刀盯住玄鸟督办。`, '台底对峙'),
    ];
    const ledger: StoryLedger = {
      ...createEmptyStoryLedger(),
      irreversibleFacts: ['严崇海早先交出的三副主药已于第49章全部耗尽'],
    };
    const res = await new WriterService(async () => createConfiguredLlm()).generateNextChapterOutline(
      {
        nextChapterNo: 73,
        project: DEFAULT_PROJECT,
        recentChapters: [book[1]],
        characters: [],
        openForeshadows: [],
        storyLedger: ledger,
      },
      book,
    );
    expect(prompts).toHaveLength(2);
    expect(prompts[0]).toContain('实际正文节选');
    expect(prompts[0]).toContain('陈昼把铜哨收进腰带');
    expect(prompts[1]).toContain('严崇海交出的三副主药全耗尽了');
    expect(res.chapter.outlineHook).toContain('另三副烟熏备药');
    expect(res.chapter.outlineHook).not.toContain('早先交出的三副主药');
  });

  it('4 幕分场定稿前前置核对：抓出督办右臂垂废却写右手举锥并改对分场', async () => {
    const fixedBeats = JSON.parse(AI_PLAN_REPLY).sceneBeats.map((b: Record<string, unknown>, idx: number) =>
      idx === 3 ? { ...b, goal: '玄鸟督办左手举铁锥直扎阵眼（右臂早已垂废）' } : b,
    );
    const prompts: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const prompt = (JSON.parse(String(init?.body)) as { messages: { content: string }[] }).messages.at(-1)?.content ?? '';
        prompts.push(prompt);
        const content = prompt.includes('4 幕分场剧本卡')
          ? JSON.stringify({ conflicts: ['玄鸟督办右臂早已垂废，不能右手举铁锥'], sceneBeats: fixedBeats })
          : AI_PLAN_REPLY;
        return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
      }),
    );

    const book = [ch(66, '阵眼正中，右臂垂废的玄鸟督办独臂而立，左手压在总铜阀上。', '督办右臂垂废')];
    const res = await new WriterService(async () => createConfiguredLlm()).planChapterSceneBeats(
      {
        chapter: { ...SAMPLE_CHAPTER, chapterNo: 70, title: '第70章：借你官火暖暖手' },
        project: DEFAULT_PROJECT,
        characters: [],
        openForeshadows: [],
        storyLedger: { ...createEmptyStoryLedger(), irreversibleFacts: ['玄鸟督办第61章右臂彻底垂废'] },
      },
      book,
    );
    expect(prompts).toHaveLength(2);
    expect(res.sceneBeats[3].goal).toContain('左手举铁锥');
  });

  it('前置核对遇到网络异常时安全降级返回原细纲，不阻断写作', async () => {
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        calls += 1;
        if (calls === 2) throw new Error('timeout');
        return new Response(JSON.stringify({ choices: [{ message: { content: AI_PLAN_REPLY } }] }), { status: 200 });
      }),
    );
    const book = [ch(1, '前文内容。', '第1章摘要')];
    const res = await new WriterService(async () => createConfiguredLlm()).generateNextChapterOutline(
      {
        nextChapterNo: 2,
        project: DEFAULT_PROJECT,
        recentChapters: book,
        characters: [],
        openForeshadows: [],
        storyLedger: createEmptyStoryLedger(),
      },
      book,
    );
    expect(res.chapter.chapterNo).toBe(2);
    expect(res.chapter.outlineHook.length).toBeGreaterThan(0);
  });

  it('前置核对代码侧验真 before 原话：无根据幻觉冲突被丢弃，实证冲突同步修标题且不覆写作者手填字段', async () => {
    let fakeBefore = '前文里压根没出现过的虚构原话';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const prompt = (JSON.parse(String(init?.body)) as { messages: { content: string }[] }).messages.at(-1)?.content ?? '';
        const content = prompt.includes('【待审的第')
          ? JSON.stringify({
              conflicts: [{ before: fakeBefore, why: '主药早已耗尽' }],
              title: '抄没备药焙炭汤',
              outlineHook: '模型试图覆写作者手填钩子',
              outlineConflict: '另三副抄没备药被烟毒熏坏',
              outlinePayoff: '灰炉焙出无瑕赤炭汤',
              memeLine: '废药也能救命。',
            })
          : JSON.stringify({
              check: '紧接第50章',
              title: '再煎三副旧主药',
              outlineHook: '作者手填：陈昼夜访裴重山',
              outlineConflict: '取出严崇海三副旧主药煎服',
              outlinePayoff: '救回周铁山',
              memeLine: '旧药救命。',
            });
        return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
      }),
    );

    const book = [ch(49, '周铁山沉下脸：“严崇海交出的三副主药全耗尽了。”', '三副主药耗尽')];
    const svc = new WriterService(async () => createConfiguredLlm());
    const baseReq = {
      nextChapterNo: 50,
      project: DEFAULT_PROJECT,
      recentChapters: [ch(49, '', '三副主药耗尽')],
      characters: [],
      openForeshadows: [],
      storyLedger: createEmptyStoryLedger(),
      draftOutline: { outlineHook: '作者手填：陈昼夜访裴重山', outlineConflict: '', outlinePayoff: '' },
    };

    // 1) 幻觉 before 原话不通过代码侧验真，保留原细纲与原标题
    const rejected = await svc.generateNextChapterOutline(baseReq, book);
    expect(rejected.chapter.title).toContain('再煎三副旧主药');
    expect(rejected.chapter.outlineConflict).toContain('严崇海三副旧主药');

    // 2) 真实 before 原话通过验真：同步修标题、修正未锁定字段，但严守作者手填的 outlineHook
    fakeBefore = '严崇海交出的三副主药全耗尽了';
    const patched = await svc.generateNextChapterOutline(baseReq, book);
    expect(patched.chapter.title).toBe('第50章：抄没备药焙炭汤');
    expect(patched.chapter.outlineHook).toBe('作者手填：陈昼夜访裴重山');
    expect(patched.chapter.outlineConflict).toContain('抄没备药');
  });

  it('历史章补记账不倒灌最新时空与境界，且近重复不可逆铁账自动合并去重', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    chapterSummary: '第12章旧事回补摘要。',
                    currentTimeLocation: '第一年春 · 县学旧院',
                    protagonistState: '炼体一重',
                    inventory: ['旧柴刀'],
                    keyChanges: ['修补旧章摘要'],
                    irreversibleFacts: ['严崇海早先交出的三副主药已于第49章全部用光耗尽'],
                    newCharacters: [],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );
    const prevLedger: StoryLedger = {
      ...createEmptyStoryLedger(),
      currentTimeLocation: '第三年冬至 · 司炉大殿',
      protagonistState: '燃髓境五重',
      inventory: ['玄胎灰炉', '督办铜令'],
      irreversibleFacts: ['严崇海早先交出的三副主药已于第49章全部耗尽'],
      chapterEvents: [{ chapterNo: 50, title: '第50章：大殿定鼎', location: '司炉大殿', summary: '最新章进展', keyChanges: [] }],
    };
    const res = await new WriterService(async () => createConfiguredLlm()).extractChapterLedger({
      chapter: ch(12, '陈昼提着旧柴刀进了县学旧院。'),
      project: DEFAULT_PROJECT,
      characters: [],
      openForeshadows: [],
      currentLedger: prevLedger,
    });
    expect(res.updatedLedger.currentTimeLocation).toBe('第三年冬至 · 司炉大殿');
    expect(res.updatedLedger.protagonistState).toBe('燃髓境五重');
    expect(res.updatedLedger.inventory).toEqual(['玄胎灰炉', '督办铜令']);
    expect(res.updatedLedger.chapterEvents.map((e) => e.chapterNo)).toEqual([12, 50]);
    expect(res.updatedLedger.irreversibleFacts).toHaveLength(1);
    expect(res.updatedLedger.irreversibleFacts?.[0]).toContain('全部用光耗尽');
  });
});
