import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SAMPLE_DRAFT, DEFAULT_SETTINGS, DEFAULT_STYLE_TAGS } from '@shared/constants';
import type { LlmConfig } from '@shared/types';
import { DeAiService } from '../src/main/services/deAiService';

function createUnconfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: '',
  };
}

function createConfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: 'sk-super-secret-do-not-leak',
    baseUrl: 'https://api.example.com/v1',
    model: 'deepseek-chat',
    timeoutMs: 5000,
  };
}

const HUMAN_WEB_NOVEL_SAMPLE = `大殿里静得连根针掉地上都听得见。
林默揉着发酸的后颈爬起身，拍掉裤腿上的灰，乐了。
“掌门，先别急着拍桌子。”他顺手挠了挠乱糟糟的头发，抬手指着头顶直冒黑烟的剑阵，“这玩意儿是我上周三凌晨两点赶稿随手糊弄的，里面压根没写退出条件。你再往里灌灵力，整座山头三分钟内就得炸上天。”
玄霄子胡子气得直翘，刚要指着鼻子开骂，头顶阵盘“滋啦”一声冒出大片蓝火花。
全殿修士齐刷刷抬头。
半空里飘出一行血红大字——【灵石余额不足，请尽快联系作者打补丁。】
行吧，这草台班子修仙界，看来真得靠他亲手热更新了。`;

describe('DeAiService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('scores DEFAULT_SAMPLE_DRAFT as high AI risk (>= 65) with concrete cliché matches and suggestions', () => {
    const service = new DeAiService(async () => createUnconfiguredLlm());
    const report = service.detectAiFlavor(DEFAULT_SAMPLE_DRAFT);

    expect(report.overallScore).toBeGreaterThanOrEqual(65);
    expect(report.riskLevel).toBe('high');
    expect(report.charCount).toBeGreaterThan(200);
    expect(report.sentenceCount).toBeGreaterThanOrEqual(5);
    expect(report.topFlags.length).toBeGreaterThanOrEqual(2);
    expect(report.metrics.clicheDensity).toBeGreaterThanOrEqual(55);
    expect(report.metrics.preachyScore).toBeGreaterThanOrEqual(55);

    const allMatched = report.sentences.flatMap((s) => s.matchedCliches);
    expect(allMatched.some((m) => m.includes('缓缓睁开'))).toBe(true);
    expect(allMatched.some((m) => m.includes('眼神中闪过一丝'))).toBe(true);
    expect(allMatched.some((m) => m.includes('值得一提的是'))).toBe(true);
    expect(allMatched.some((m) => m.includes('总而言之'))).toBe(true);
    expect(allMatched.some((m) => m.includes('从此他踏上了'))).toBe(true);
    expect(report.sentences.every((s) => s.suggestion.length > 4 && s.reasons.length > 0)).toBe(true);
  });

  it('scores snappy human-written web-novel prose as low risk (< 35)', () => {
    const service = new DeAiService(async () => createUnconfiguredLlm());
    const report = service.detectAiFlavor(HUMAN_WEB_NOVEL_SAMPLE);

    expect(report.overallScore).toBeLessThan(35);
    expect(report.riskLevel).toBe('low');
    expect(report.metrics.clicheDensity).toBe(0);
    expect(report.metrics.actionWeaveScore).toBeGreaterThanOrEqual(65);
    expect(report.metrics.colloquialScore).toBeGreaterThanOrEqual(60);
  });

  it('handles empty text safely without NaN metrics', () => {
    const service = new DeAiService(async () => createUnconfiguredLlm());
    const report = service.detectAiFlavor('   \n  ');

    expect(report.overallScore).toBe(0);
    expect(report.riskLevel).toBe('low');
    expect(report.sentenceCount).toBe(0);
    expect(report.sentences).toEqual([]);
  });

  it('reduces DEFAULT_SAMPLE_DRAFT AI score by at least 25 points in local medium and hardcore modes and generates line diff', async () => {
    const service = new DeAiService(async () => createUnconfiguredLlm());

    const mediumResult = await service.rewriteDeAi(DEFAULT_SAMPLE_DRAFT, {
      mode: 'local',
      intensity: 'medium',
      preserveDialogue: true,
      injectCoderMemes: false,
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
      injectCoderMemes: true,
      styleTags: DEFAULT_STYLE_TAGS,
    });

    expect(hardcoreResult.modeUsed).toBe('local');
    expect(hardcoreResult.scoreDelta).toBeLessThanOrEqual(-25);
    expect(hardcoreResult.afterReport.overallScore).toBeLessThan(35);
    expect(hardcoreResult.rewrittenText).not.toContain('总而言之');
    expect(hardcoreResult.rewrittenText).not.toBe(mediumResult.rewrittenText);
  });

  it('falls back gracefully to local engine with warning when LLM mode is unconfigured or errors without leaking apiKey', async () => {
    const unconfiguredService = new DeAiService(async () => createUnconfiguredLlm());
    const fallbackResult = await unconfiguredService.rewriteDeAi(DEFAULT_SAMPLE_DRAFT, {
      mode: 'llm',
      intensity: 'medium',
      preserveDialogue: false,
      injectCoderMemes: true,
      styleTags: DEFAULT_STYLE_TAGS,
    });

    expect(fallbackResult.modeUsed).toBe('local');
    expect(fallbackResult.warning).toBeTruthy();
    expect(fallbackResult.scoreDelta).toBeLessThanOrEqual(-25);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            error: { message: 'Invalid key sk-super-secret-do-not-leak rejected' },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const failingLlmService = new DeAiService(async () => createConfiguredLlm());
    const errorFallback = await failingLlmService.rewriteDeAi(DEFAULT_SAMPLE_DRAFT, {
      mode: 'llm',
      intensity: 'medium',
      preserveDialogue: true,
      injectCoderMemes: false,
      styleTags: DEFAULT_STYLE_TAGS,
    });

    expect(errorFallback.modeUsed).toBe('local');
    expect(errorFallback.warning).toBeTruthy();
    expect(errorFallback.warning).not.toContain('sk-super-secret-do-not-leak');
    expect(errorFallback.scoreDelta).toBeLessThanOrEqual(-25);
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
      injectCoderMemes: false,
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

  it('chunks long texts cleanly in LLM mode and stitches rewritten output back together', async () => {
    let callCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        callCount += 1;
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: `第${callCount}段精修完成。林默拍掉袖口灰尘，抬眼看向大殿众人，顺手敲了敲桌案：“行了，别装深沉了，直接谈条件。”`.repeat(22),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const service = new DeAiService(async () => createConfiguredLlm());
    const longParagraph = `林默缓缓睁开眼睛，眼神中闪过一丝难以置信的神色。他环顾四周，空气中弥漫着庄严而神秘的气息。值得一提的是，掌门玄霄子沉声喝道。\n`;
    const longText = longParagraph.repeat(45); // > 2900 chars -> should split into 2 chunks

    const result = await service.rewriteDeAi(longText, {
      mode: 'llm',
      intensity: 'medium',
      preserveDialogue: false,
      injectCoderMemes: false,
      styleTags: ['玄幻'],
      genreProfile: 'xuanhuan',
      chunkLongText: true,
    });

    expect(result.modeUsed).toBe('llm');
    expect(callCount).toBeGreaterThanOrEqual(2);
    expect(result.chunksProcessed).toBe(callCount);
    expect(result.appliedRules.some((r) => r.includes('长文自动分段精修'))).toBe(true);
  });

  it('avoids double-counting overlapping custom cliches, splits giant single paragraphs, and handles 600-line diff linearly', async () => {
    const service = new DeAiService(async () => createUnconfiguredLlm());
    const text = '他心中暗道，殊不知眼前的大阵早有破绽。';

    const baseReport = service.detectAiFlavor(text);
    const overlapCustomReport = service.detectAiFlavor(text, ['殊不知']);
    // Custom cliche already covered by built-in rule must still be tracked without inflating score
    expect(overlapCustomReport.customClicheHits).toEqual(['殊不知']);
    expect(overlapCustomReport.overallScore).toBe(baseReport.overallScore);

    // 600-line chapter triggers linear diff fallback without freezing
    const giantChapter = Array.from(
      { length: 600 },
      (_, idx) => `第${idx + 1}段：他缓缓睁开眼睛，环顾四周，值得一提的是今天天气不错。`,
    ).join('\n');
    const startedAt = Date.now();
    const giantRewrite = await service.rewriteDeAi(giantChapter, {
      mode: 'local',
      intensity: 'light',
      preserveDialogue: true,
      injectCoderMemes: false,
      styleTags: ['通用'],
    });
    expect(Date.now() - startedAt).toBeLessThan(2000);
    expect(giantRewrite.diff.length).toBeGreaterThanOrEqual(600);

    // Giant single paragraph without newlines still splits cleanly in LLM mode
    let llmChunks = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        llmChunks += 1;
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: '林默拍掉袖口灰尘，抬手指着冒黑烟的阵盘乐了，反手递上一份补丁。'.repeat(35),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );
    const llmService = new DeAiService(async () => createConfiguredLlm());
    const singleGiantPara =
      '林默缓缓睁开眼睛，眼神中闪过一丝难以置信的神色，空气中弥漫着庄严而神秘的气息。'.repeat(70);
    const chunkedRes = await llmService.rewriteDeAi(singleGiantPara, {
      mode: 'llm',
      intensity: 'medium',
      preserveDialogue: true,
      injectCoderMemes: false,
      styleTags: ['玄幻'],
      chunkLongText: true,
    });
    expect(chunkedRes.modeUsed).toBe('llm');
    expect(llmChunks).toBeGreaterThanOrEqual(2);
    expect(chunkedRes.chunksProcessed).toBe(llmChunks);
  });
});
