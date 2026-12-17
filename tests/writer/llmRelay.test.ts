import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import type { FusionBlueprint, WriterProgressEvent } from '@shared/types';
import { DeAiService } from '../../src/main/services/deAiService';
import { StorageService } from '../../src/main/services/storageService';
import { WriterService } from '../../src/main/services/writerService';
import { createUnconfiguredLlm, createConfiguredLlm, SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

describe('WriterService LLM 调用与四幕接力', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('uses LLM mode when configured and falls back cleanly when unconfigured', async () => {
    const deAi = new DeAiService(async () => createUnconfiguredLlm());
    const unconfiguredWriter = new WriterService(async () => createUnconfiguredLlm(), deAi);
    const fallback = await unconfiguredWriter.generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      useLlm: true,
    });
    expect(fallback.modeUsed).toBe('local');
    expect(fallback.warning).toBeTruthy();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    '大殿石砖冰冷。林默拍了拍膝盖起身，抬手指着头顶冒黑烟的剑阵乐了：“掌门，你这阵法再跑两秒就内存溢出了。”玄霄子刚想拍案怒骂，阵盘啪地弹出红字告警，满殿修士瞬间鸦雀无声。',
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    const llmWriter = new WriterService(async () => createConfiguredLlm(), deAi);
    const llmOut = await llmWriter.generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      useLlm: true,
    });
    expect(llmOut.modeUsed).toBe('llm');
    expect(llmOut.text).toContain('内存溢出');
  });

  it('generates a 4000-word chapter via 4-act LLM relay with live progress and tail continuity', async () => {
    const deAi = new DeAiService(async () => createConfiguredLlm());
    const writer = new WriterService(async () => createConfiguredLlm(), deAi);
    const capturedPrompts: string[] = [];
    const progressEvents: WriterProgressEvent[] = [];

    let callIdx = 0;
    const actProse = [
      '第一幕场景展开。'.repeat(130),
      '第二幕冲突升级。'.repeat(135),
      '第三幕底牌反杀。'.repeat(145),
      '第四幕战果断章。'.repeat(120),
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          messages?: Array<{ role: string; content: string }>;
        };
        const userMsg = body.messages?.find((m) => m.role === 'user')?.content ?? '';
        capturedPrompts.push(userMsg);
        const reply = actProse[callIdx] ?? '补充尾声。'.repeat(80);
        callIdx += 1;
        return new Response(
          JSON.stringify({ choices: [{ message: { content: reply } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const out = await writer.generateChapterText(
      {
        mode: 'expand',
        chapter: SAMPLE_CHAPTER,
        project: DEFAULT_PROJECT,
        characters: SAMPLE_CHARACTERS,
        openForeshadows: SAMPLE_FORESHADOWS,
        previousChapterSummary: '第0章 序幕：林默刚刚穿越落地。',
        targetWords: 4000,
        useLlm: true,
      },
      (evt) => progressEvents.push(evt),
    );

    expect(out.modeUsed).toBe('llm');
    expect(out.segmentsGenerated).toBe(4);
    expect(out.addedChars).toBeGreaterThanOrEqual(3600);
    expect(capturedPrompts).toHaveLength(4);
    expect(capturedPrompts[0]).toContain('第0章 序幕');
    expect(capturedPrompts.every((p) => p.includes('【对话玩梗'))).toBe(true);
    expect(capturedPrompts[1]).toContain('第一幕场景展开');
    expect(capturedPrompts[2]).toContain('第二幕冲突升级');
    expect(capturedPrompts[3]).toContain('第三幕底牌反杀');
    expect(progressEvents.length).toBeGreaterThanOrEqual(4);
    expect(progressEvents.some((e) => e.totalStages === 4 && e.stageIndex === 4)).toBe(true);
  });

  it('grounds Chapter 1 with opening premise, seeds 4+ initial blueprint characters, and auto-discovers new named/titled cast', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-cast-growth-'));
    tempDirs.push(tmpDir);
    const storage = new StorageService(tmpDir);

    const bp: FusionBlueprint = {
      id: 'bp-cast-growth',
      createdAt: '2026-12-16T04:00:00.000Z',
      mode: 'local',
      genreApplied: 'xuanhuan',
      sourceBookTitles: ['《示例玄幻》'],
      recommendedTitles: [
        { id: 't-cg', title: '《青冥问道录》', angle: '玄幻逆袭', hookScore: 95, reason: '强画面感' },
      ],
      logline: '谢临以微末外门杂役身份起家，靠逆天悟性破局登顶。',
      worldRule: '宗门严苛等级森严，下品灵根者月俸减半且不得私修秘传。',
      goldenFinger: '逆天悟性推演面板',
      protagonistCard: '【主角人设卡：谢临（冷静克制的逆袭修士）】',
      dialogueStyleGuide: ['短句交锋'],
      goldenThreeChapters: [
        {
          chapterNo: 1,
          title: '第1章：北岭演武台遭刁难，我一眼看穿功法死穴',
          hook: '外门考核在即，谢临月俸被克扣。',
          conflict: '顾承礼步步紧逼逼签外放契。',
          payoff: '谢临一招破招立威。',
          memeLine: '“就这点火候？”',
        },
      ],
      openingSample: '北岭演武台石阶冰冷。顾承礼冷笑拦住谢临去路。',
    };
    await storage.addFusionBlueprint(bp);
    const launched = await storage.launchFromBlueprint({
      blueprintId: bp.id,
      mode: 'new-project',
    });

    // Initial blueprint cast includes protagonist + antagonist + ally + mentor (4 cards, not capped at 2)
    expect(launched.characters.length).toBeGreaterThanOrEqual(4);
    expect(launched.characters.some((c) => c.role === 'protagonist')).toBe(true);
    expect(launched.characters.some((c) => c.role === 'antagonist')).toBe(true);
    expect(launched.characters.some((c) => c.role === 'ally')).toBe(true);
    expect(launched.characters.some((c) => c.role === 'mentor')).toBe(true);

    // Chapter 1 LLM prompt enforces opening premise grounding + organic new cast expansion
    const deAi = new DeAiService(async () => createConfiguredLlm());
    const writer = new WriterService(async () => createConfiguredLlm(), deAi);
    const capturedUserPrompts: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          messages?: Array<{ role: string; content: string }>;
        };
        capturedUserPrompts.push(body.messages?.find((m) => m.role === 'user')?.content ?? '');
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    '北岭演武台雾气未散。周执事冷哼一声拍案逼宫，旁侧的林清河低声提醒谢临小心暗算，高台之上秦长老缓缓抬眼望向场中。'.repeat(
                      4,
                    ),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const ch1Out = await writer.generateChapterText({
      mode: 'expand',
      chapter: launched.chapters[0],
      project: launched.project,
      characters: launched.characters,
      openForeshadows: launched.foreshadows,
      targetWords: 1600,
      useLlm: true,
    });
    expect(capturedUserPrompts[0]).toContain('第 1 章开篇前提硬要求');
    expect(capturedUserPrompts[0]).toContain('严禁整章只有 2 个人唱独角戏');

    // Auto-extraction discovers multiple newly appearing named & titled characters (周执事, 林清河, 秦长老)
    const extracted = await writer.extractChapterLedger({
      chapter: { ...launched.chapters[0], content: ch1Out.text },
      project: launched.project,
      characters: launched.characters,
      openForeshadows: launched.foreshadows,
      currentLedger: launched.storyLedger,
      useLlm: false,
    });
    const newNames = extracted.newCharacters.map((c) => c.name);
    expect(newNames).toContain('周执事');
    expect(newNames).toContain('林清河');
    expect(newNames).toContain('秦长老');
    expect(extracted.newCharacters.find((c) => c.name === '秦长老')?.role).toBe('mentor');

    // Resetting project memory & clearing blueprints/books completely wipes disk state
    const afterReset = await storage.resetProjectMemory(launched.project.id);
    expect(afterReset.chapters).toHaveLength(0);
    expect(afterReset.characters).toHaveLength(0);
    expect(afterReset.foreshadows).toHaveLength(0);
    expect(afterReset.storyLedger.chapterEvents).toHaveLength(0);
    expect(afterReset.storyLedger.worldRules).toHaveLength(0);
    expect(afterReset.project.premise).toBe('');
    expect(afterReset.project.goldenFinger).toBe('');
    expect(afterReset.project.sourceBlueprintId).toBeUndefined();
    expect(afterReset.project.fusionDna).toBeUndefined();

    const afterClearBp = await storage.clearFusionHistory();
    expect(afterClearBp).toHaveLength(0);
    const afterClearBooks = await storage.clearDeconstructedBooks();
    expect(afterClearBooks).toHaveLength(0);

    const reloadedClean = await new StorageService(tmpDir).loadWorkspace();
    expect(reloadedClean.chapters).toHaveLength(0);
    expect(reloadedClean.characters).toHaveLength(0);
    expect(reloadedClean.foreshadows).toHaveLength(0);
    expect(reloadedClean.fusionHistory).toHaveLength(0);
    expect(reloadedClean.deconstructedBooks).toHaveLength(0);
  });

});
