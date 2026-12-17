import fs from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT, DEFAULT_SETTINGS } from '@shared/constants';
import { DeAiService } from '../../src/main/services/deAiService';
import { WriterService } from '../../src/main/services/writerService';
import { createUnconfiguredLlm, SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

describe('WriterService 本地创作与续写', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('expands a chapter outline locally weaving character cards and open foreshadows, and supports all 4 continuation directions', async () => {
    const deAi = new DeAiService(async () => createUnconfiguredLlm());
    const writer = new WriterService(async () => createUnconfiguredLlm(), deAi);

    const expanded = await writer.generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      useLlm: false,
    });

    expect(expanded.modeUsed).toBe('local');
    expect(expanded.addedChars).toBeGreaterThan(200);
    expect(expanded.text).toContain('林默');
    expect(expanded.text).toContain('玄霄子');
    expect(expanded.text).toContain('周二定时重启后门');

    for (const direction of ['conflict', 'comedy', 'cliffhanger', 'twist'] as const) {
      const cont = await writer.generateChapterText({
        mode: 'continue',
        direction,
        chapter: { ...SAMPLE_CHAPTER, content: expanded.text },
        project: DEFAULT_PROJECT,
        characters: SAMPLE_CHARACTERS,
        openForeshadows: SAMPLE_FORESHADOWS,
        useLlm: false,
      });
      expect(cont.modeUsed).toBe('local');
      expect(cont.addedChars).toBeGreaterThan(80);
    }
  });

  it('scales local offline expand toward 4000 words and generates next-chapter outlines cleanly', async () => {
    const deAi = new DeAiService(async () => createUnconfiguredLlm());
    const writer = new WriterService(async () => createUnconfiguredLlm(), deAi);

    const local4k = await writer.generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      targetWords: 4000,
      useLlm: false,
    });
    expect(local4k.modeUsed).toBe('local');
    expect(local4k.addedChars).toBeGreaterThanOrEqual(3200);
    expect(local4k.text).toContain('林默');

    const nextOutline = await writer.generateNextChapterOutline({
      nextChapterNo: 4,
      project: DEFAULT_PROJECT,
      recentChapters: [SAMPLE_CHAPTER],
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      useLlm: false,
    });
    expect(nextOutline.modeUsed).toBe('local');
    expect(nextOutline.chapter.chapterNo).toBe(4);
    expect(nextOutline.chapter.title).toContain('第4章');
    expect(nextOutline.chapter.outlineHook.length).toBeGreaterThan(10);
  });

  it('injects deconstructed/fused book DNA and custom instruction into fusion-auto continuation', async () => {
    const deAi = new DeAiService(async () => ({ ...DEFAULT_SETTINGS.llm, apiKey: '' }));
    const writer = new WriterService(async () => ({ ...DEFAULT_SETTINGS.llm, apiKey: '' }), deAi);

    const res = await writer.generateChapterText({
      mode: 'continue',
      direction: 'fusion-auto',
      customInstruction: '触发深海副本隐藏规则漏洞并反杀规则管理者',
      fusionDna: {
        sourceTitles: ['《骇夜：我在恐怖游戏里暴富》'],
        worldRule: '规则怪谈与现实财富双界映射',
        goldenFinger: '规则漏洞透视面板',
        fusionTraits: ['[悬疑脑洞] 在生死规则中反客为主'],
        pacingGuidance: ['每20章切换更高危副本并叠加收益'],
        dialogueStyleGuide: ['冷静短句对峙'],
      },
      chapter: SAMPLE_CHAPTER,
      project: {
        title: DEFAULT_PROJECT.title,
        premise: DEFAULT_PROJECT.premise,
        goldenFinger: DEFAULT_PROJECT.goldenFinger,
        styles: ['悬疑暗黑', '规则怪谈'],
      },
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      targetWords: 1200,
      useLlm: false,
    });

    expect(res.modeUsed).toBe('local');
    expect(res.text).toContain('触发深海副本隐藏规则漏洞');
    expect(res.addedChars).toBeGreaterThan(200);
  });

  it('never leaks fusion meta-analysis labels (e.g. 世界观与核心冲突 / 参考样本 / 权重) into local prose', async () => {
    const deAi = new DeAiService(async () => createUnconfiguredLlm());
    const writer = new WriterService(async () => createUnconfiguredLlm(), deAi);

    const cont = await writer.generateChapterText({
      mode: 'continue',
      direction: 'fusion-auto',
      fusionDna: {
        sourceTitles: ['《示例样本书》'],
        worldRule: '【核心世界规则（世界观权重 80%）】以规则博弈为核心',
        goldenFinger: '【逆天推演面板（金手指权重 90%）】• 核心机制参考《示例样本书》：看穿破绽',
        fusionTraits: ['世界观与核心冲突：《示例样本书》围绕“架空高概念设定+快节奏破局反杀”展开'],
      },
      chapter: SAMPLE_CHAPTER,
      project: {
        title: '《星海破局者》',
        premise: '架空规则博弈新作',
        goldenFinger: '【逆天推演面板（金手指权重 90%）】• 核心机制参考《示例样本书》：一眼看穿破绽',
        styles: ['架空', '智斗'],
      },
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      targetWords: 1200,
      useLlm: false,
    });

    expect(cont.modeUsed).toBe('local');
    expect(cont.text).not.toContain('世界观与核心冲突');
    expect(cont.text).not.toContain('参考样本');
    expect(cont.text).not.toContain('金手指权重');
    expect(cont.text).not.toContain('核心机制参考');
  });

});
