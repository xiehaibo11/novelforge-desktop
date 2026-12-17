import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SAMPLE_DRAFT, DEFAULT_STYLE_TAGS } from '@shared/constants';
import { DeAiService } from '../../src/main/services/deAiService';
import { createUnconfiguredLlm } from './fixtures';

describe('DeAiService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reduces DEFAULT_SAMPLE_DRAFT AI score by at least 25 points in local medium and hardcore modes and generates line diff', async () => {
    const service = new DeAiService(async () => createUnconfiguredLlm());

    const mediumResult = await service.rewriteDeAi(DEFAULT_SAMPLE_DRAFT, {
      mode: 'local',
      intensity: 'medium',
      preserveDialogue: true,
      styleTags: DEFAULT_STYLE_TAGS,
    });

    expect(mediumResult.modeUsed).toBe('local');
    expect(mediumResult.beforeReport.overallScore).toBeGreaterThanOrEqual(65);
    expect(mediumResult.scoreDelta).toBeLessThanOrEqual(-25);
    expect(mediumResult.afterReport.overallScore).toBe(
      mediumResult.beforeReport.overallScore + mediumResult.scoreDelta,
    );
    expect(mediumResult.appliedRules.length).toBeGreaterThanOrEqual(3);
    expect(mediumResult.diff.some((line) => line.type === 'removed')).toBe(true);
    expect(mediumResult.diff.some((line) => line.type === 'added')).toBe(true);
    // preserveDialogue=true should keep the core spoken dialogue verbatim
    expect(mediumResult.rewrittenText).toContain(
      '“掌门，你这阵法的底层逻辑存在严重的内存泄漏，而且没有做空指针校验。总而言之，只要我输入一个非法灵力参数，整个护山大阵就会直接崩溃。”',
    );

    const hardcoreResult = await service.rewriteDeAi(DEFAULT_SAMPLE_DRAFT, {
      mode: 'local',
      intensity: 'hardcore',
      preserveDialogue: false,
      styleTags: DEFAULT_STYLE_TAGS,
    });

    expect(hardcoreResult.modeUsed).toBe('local');
    expect(hardcoreResult.scoreDelta).toBeLessThanOrEqual(-25);
    expect(hardcoreResult.afterReport.overallScore).toBeLessThan(35);
    expect(hardcoreResult.rewrittenText).not.toContain('总而言之');
    // 去 AI 味只修表达，不再往正文里塞固定梗句或替作者补剧情
    expect(hardcoreResult.rewrittenText).not.toMatch(/草台班子代码能跑到今天|穿都穿进来了/);
    expect(hardcoreResult.rewrittenText).not.toBe(mediumResult.rewrittenText);
  });

  it('detects subtle LLM cliches, sentence repetition, and custom taboo blacklist words, and cleans them in rewrite', async () => {
    const service = new DeAiService(async () => createUnconfiguredLlm());
    const subtleAiSample = `他喉结微微滚动，手指不自觉地攥紧，陷入了沉思。
他感到一种前所未有的压迫，那一刻，时间仿佛静止了。
他心中暗道，殊不知局势已经发生了微妙的变化。
他深深吸了一口气，然而就在此时，令人意想不到的是门被推开了。
他嘴里念叨着天命难违，整个人呆立当场。`;

    const report = service.detectAiFlavor(subtleAiSample, ['天命难违']);
    expect(report.overallScore).toBeGreaterThanOrEqual(65);
    expect(report.customClicheHits).toEqual(['天命难违']);
    expect(report.repetitionScore).toBeGreaterThanOrEqual(45);
    expect(report.topFlags.some((f) => f.includes('自定义违禁'))).toBe(true);
    expect(report.topFlags.some((f) => f.includes('重复度'))).toBe(true);

    const rewritten = await service.rewriteDeAi(subtleAiSample, {
      mode: 'local',
      intensity: 'hardcore',
      preserveDialogue: true,
      styleTags: ['悬疑', '规则怪谈'],
      genreProfile: 'suspense',
      customCliches: ['天命难违'],
    });

    expect(rewritten.scoreDelta).toBeLessThanOrEqual(-20);
    expect(rewritten.rewrittenText).not.toContain('天命难违');
    expect(rewritten.rewrittenText).not.toContain('喉结微微滚动');
    expect(rewritten.rewrittenText).not.toContain('殊不知');
    expect(rewritten.rewrittenText).not.toContain('拔了网线');
    expect(typeof rewritten.wordCountDeltaPct).toBe('number');
  });

  it('detects and rewrites 2025-2026 LLM AI-flavor clichés, paired em-dashes, and micro-adverb overload', async () => {
    const service = new DeAiService(async () => createUnconfiguredLlm());
    const modernAiSample = [
      '沈砚薄唇轻抿，修长而骨节分明的手指敲在玉案上，深邃的眼眸里掠过一丝不易察觉的冷意。',
      '他微微蹙眉，并非在犹豫——或者说，他只是在确认退路——而是已经算死了这局棋，不是为了求稳，而是要把对方逼进死胡同。',
      '大殿里静得仿佛过了一个世纪，他微微挑眉，低沉而沙哑的嗓音带着一丝玩味，缓缓落下——连空气都变得极其诡异——让对面那人微微一怔。',
      '这一刻，他终于明白，命运的齿轮开始转动。',
    ].join('\n');

    const before = service.detectAiFlavor(modernAiSample);
    expect(before.riskLevel).toBe('high');
    expect(before.overallScore).toBeGreaterThanOrEqual(65);

    const allMatched = before.sentences.flatMap((s) => s.matchedCliches);
    expect(allMatched.some((m) => m.includes('不是为了求稳，而是'))).toBe(true);
    expect(allMatched.some((m) => m.includes('薄唇轻抿'))).toBe(true);
    expect(allMatched.some((m) => m.includes('骨节分明的手指'))).toBe(true);
    expect(allMatched.some((m) => m.includes('深邃的眼眸'))).toBe(true);
    expect(allMatched.some((m) => m.startsWith('——') && m.endsWith('——'))).toBe(true);
    expect(allMatched.some((m) => m.includes('仿佛过了一个世纪'))).toBe(true);
    expect(allMatched.some((m) => m.includes('这一刻，他终于明白'))).toBe(true);
    expect(before.topFlags.some((f) => f.includes('破折号“——”高频滥用'))).toBe(true);
    expect(before.topFlags.some((f) => f.includes('微幅副词过载'))).toBe(true);

    const rewritten = await service.rewriteDeAi(modernAiSample, {
      mode: 'local',
      intensity: 'hardcore',
      preserveDialogue: true,
      styleTags: ['悬疑脑洞'],
      genreProfile: 'suspense',
    });

    expect(rewritten.scoreDelta).toBeLessThanOrEqual(-25);
    expect(rewritten.afterReport.overallScore).toBeLessThan(before.overallScore);
    expect(rewritten.rewrittenText).not.toContain('薄唇轻抿');
    expect(rewritten.rewrittenText).not.toContain('骨节分明的手指');
    expect(rewritten.rewrittenText).not.toContain('仿佛过了一个世纪');
    expect(rewritten.rewrittenText).not.toContain('不是为了求稳，而是');
    expect(rewritten.rewrittenText).not.toContain('——');
    expect(rewritten.rewrittenText).not.toContain('手指的手指');
    expect(rewritten.rewrittenText).not.toContain('这一刻，他终于明白');
  });

});
