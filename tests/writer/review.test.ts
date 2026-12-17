import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SAMPLE_DRAFT } from '@shared/constants';
import type { ChapterItem } from '@shared/types';
import { DeAiService } from '../../src/main/services/deAiService';
import { StorageService } from '../../src/main/services/storageService';
import { WriterService } from '../../src/main/services/writerService';
import { createUnconfiguredLlm, SAMPLE_CHAPTER } from './fixtures';

describe('WriterService 审稿、账本与标题锚点', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('scans whole-book chapter AI health accurately across empty, AI-heavy, and clean chapters', () => {
    const deAi = new DeAiService(async () => createUnconfiguredLlm());
    const writer = new WriterService(async () => createUnconfiguredLlm(), deAi);

    const chapters: ChapterItem[] = [
      { ...SAMPLE_CHAPTER, id: 'c1', chapterNo: 1, title: '第1章：空章', content: '' },
      { ...SAMPLE_CHAPTER, id: 'c2', chapterNo: 2, title: '第2章：AI重灾章', content: DEFAULT_SAMPLE_DRAFT },
      {
        ...SAMPLE_CHAPTER,
        id: 'c3',
        chapterNo: 3,
        title: '第3章：网感顺滑章',
        content:
          '大殿静得连根针掉地上都听得见。林默揉着脖子起身，拍掉裤腿灰尘乐了：“掌门，先别拍桌子，你这阵法是我熬夜糊弄的，压根没写退出条件。”玄霄子胡子一翘，阵盘啪地炸出一片蓝火花。',
      },
    ];

    const report = writer.scanBookAiHealth(chapters);
    expect(report).toHaveLength(3);
    expect(report[0].charCount).toBe(0);
    expect(report[1].riskLevel).toBe('high');
    expect(report[1].overallScore).toBeGreaterThanOrEqual(65);
    expect(report[2].riskLevel).toBe('low');
    expect(report[2].overallScore).toBeLessThan(35);
  });

  it('extracts bracketed protagonist names, locks title scene beats, catches title drift in review, and syncs Story Ledger', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-quality-'));
    tempDirs.push(tmpDir);
    const storage = new StorageService(tmpDir);

    // 1. Verify bracketed protagonistCard format "【主角人设卡：陈渊（...）】" extracts real name 陈渊 + concrete rival name
    await storage.addFusionBlueprint({
      id: 'bp-quality-chenyuan',
      createdAt: '2026-12-15T12:00:00.000Z',
      mode: 'local',
      genreApplied: 'xuanhuan',
      sourceBookTitles: ['《剑道独尊》'],
      recommendedTitles: [
        { id: 't-cy', title: '《废丹房杂役，我一眼看穿镇宗剑诀》', angle: '玄幻逆袭', hookScore: 95, reason: '强反差' },
      ],
      logline: '陈渊在废丹房当杂役，靠逆天悟性面板看穿镇宗剑诀三处致命破绽。',
      worldRule: '宗门严禁外门杂役私修镇宗剑诀，违者废除灵根逐出山门。',
      goldenFinger: '逆天悟性面板',
      protagonistCard: '【主角人设卡：陈渊（表面稳健藏锋、出手必绝杀的逆袭剑修）】',
      dialogueStyleGuide: ['短句对峙'],
      goldenThreeChapters: [
        {
          chapterNo: 1,
          title: '第1章：废丹房杂役开局，我一眼看穿镇宗剑诀的三处致命破绽',
          hook: '废丹房炉灰滚烫，执事带人闯入强夺月俸丹药并逼签外放契。',
          conflict: '赵明轩横剑挡门，扬言三招内废掉陈渊。',
          payoff: '逆天悟性面板激活，当场点破镇宗剑诀三处破绽反杀立威。',
          memeLine: '“练了三年连起手式都漏风，就这还敢号称内门第一剑？”',
        },
      ],
      openingSample: '废丹房里的药渣焦糊味呛得人睁不开眼。',
    });

    const launched = await storage.launchFromBlueprint({
      blueprintId: 'bp-quality-chenyuan',
      mode: 'new-project',
    });
    expect(launched.characters.some((c) => c.name === '陈渊' && c.role === 'protagonist')).toBe(true);
    expect(launched.characters.some((c) => c.name === '赵明轩' && c.role === 'antagonist')).toBe(true);
    expect(launched.storyLedger.currentTimeLocation).toContain('废丹房');

    // 2. Plan local 4-act scene beats locked to title location "废丹房"
    const deAi = new DeAiService(async () => createUnconfiguredLlm());
    const writer = new WriterService(async () => createUnconfiguredLlm(), deAi);
    const beatRes = await writer.planChapterSceneBeats({
      chapter: launched.chapters[0],
      project: launched.project,
      characters: launched.characters,
      openForeshadows: launched.foreshadows,
      storyLedger: launched.storyLedger,
      useLlm: false,
    });
    expect(beatRes.sceneBeats).toHaveLength(4);
    expect(beatRes.sceneBeats[0].location).toContain('废丹房');

    // 3. Review catches title-vs-scene drift (opened at 演武场 instead of 废丹房) & summary laziness
    const driftedChapter: ChapterItem = {
      ...launched.chapters[0],
      content:
        '演武场石板被烈日晒得发烫。赵明轩横剑挡在石阶前，脚尖踢翻粗瓷药瓶：“陈渊，别浪费聚气丹了。”随后两人激烈交手数十回合，众人纷纷议论纷纷，经过一番调查后一切尘埃落定。',
    };
    const review = await writer.reviewChapter({
      chapter: driftedChapter,
      project: launched.project,
      characters: launched.characters,
      openForeshadows: launched.foreshadows,
      storyLedger: launched.storyLedger,
      targetWords: 4000,
      useLlm: false,
    });
    expect(review.titleAlignmentScore).toBeLessThan(70);
    expect(review.issues.some((i) => i.category === 'drift' && i.problem.includes('废丹房'))).toBe(true);
    expect(review.issues.some((i) => i.category === 'detail')).toBe(true);

    // 4. Extract ledger discovers newly named character (周执事/沈青) and persists StoryLedger cleanly
    const chapterWithNewNpc: ChapterItem = {
      ...launched.chapters[0],
      content:
        '废丹房炉火噼啪作响。林清河转身挡在药架前，冷笑道：“陈渊，交出聚气丹和青铜玉简。”陈渊顺手抄起铁铲拍掉药灰，指尖弹出剑气，当场看穿镇宗剑诀的三处破绽。',
    };
    const extracted = await writer.extractChapterLedger({
      chapter: chapterWithNewNpc,
      project: launched.project,
      characters: launched.characters,
      openForeshadows: launched.foreshadows,
      currentLedger: launched.storyLedger,
      useLlm: false,
    });
    expect(extracted.newCharacters.some((c) => c.name === '林清河')).toBe(true);
    expect(extracted.updatedLedger.chapterEvents.some((e) => e.chapterNo === 1)).toBe(true);

    const savedLedger = await storage.saveStoryLedger({
      ...extracted.updatedLedger,
      styleSample: '炉灰滚烫，铁铲刮过青砖发出刺耳轻响。',
    });
    const reloaded = await new StorageService(tmpDir).loadWorkspace();
    expect(reloaded.storyLedger.styleSample).toContain('铁铲刮过青砖');
    expect(reloaded.storyLedger.chapterEvents).toHaveLength(savedLedger.chapterEvents.length);
  });

});
