import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SAMPLE_DRAFT, DEFAULT_STYLE_TAGS } from '@shared/constants';
import { DeAiService } from '../../src/main/services/deAiService';
import { createConfiguredLlm, createEchoRewriteFetch, createUnconfiguredLlm } from './fixtures';

describe('DeAiService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('falls back gracefully to local engine with warning when LLM mode is unconfigured or errors without leaking apiKey', async () => {
    const unconfiguredService = new DeAiService(async () => createUnconfiguredLlm());
    const fallbackResult = await unconfiguredService.rewriteDeAi(DEFAULT_SAMPLE_DRAFT, {
      mode: 'llm',
      intensity: 'medium',
      preserveDialogue: false,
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
      styleTags: DEFAULT_STYLE_TAGS,
    });

    expect(errorFallback.modeUsed).toBe('local');
    expect(errorFallback.warning).toBeTruthy();
    expect(errorFallback.warning).not.toContain('sk-super-secret-do-not-leak');
    expect(errorFallback.scoreDelta).toBeLessThanOrEqual(-25);
  });

  it('chunks long texts cleanly in LLM mode and stitches rewritten output back together', async () => {
    const fetchMock = createEchoRewriteFetch();
    vi.stubGlobal('fetch', fetchMock);

    const service = new DeAiService(async () => createConfiguredLlm());
    const longParagraph = `林默缓缓睁开眼睛，眼神中闪过一丝难以置信的神色。他环顾四周，空气中弥漫着庄严而神秘的气息。值得一提的是，掌门玄霄子沉声喝道。\n`;
    const longText = longParagraph.repeat(45); // > 2900 chars -> should split into 2 chunks

    const result = await service.rewriteDeAi(longText, {
      mode: 'llm',
      intensity: 'medium',
      preserveDialogue: false,
      styleTags: ['玄幻'],
      genreProfile: 'xuanhuan',
      chunkLongText: true,
    });

    expect(result.modeUsed).toBe('llm');
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(result.chunksProcessed).toBe(fetchMock.mock.calls.length);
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
      styleTags: ['通用'],
    });
    expect(Date.now() - startedAt).toBeLessThan(2000);
    expect(giantRewrite.diff.length).toBeGreaterThanOrEqual(600);

    // Giant single paragraph without newlines still splits cleanly in LLM mode
    const llmFetch = createEchoRewriteFetch();
    vi.stubGlobal('fetch', llmFetch);
    const llmService = new DeAiService(async () => createConfiguredLlm());
    const singleGiantPara =
      '林默缓缓睁开眼睛，眼神中闪过一丝难以置信的神色，空气中弥漫着庄严而神秘的气息。'.repeat(70);
    const chunkedRes = await llmService.rewriteDeAi(singleGiantPara, {
      mode: 'llm',
      intensity: 'medium',
      preserveDialogue: true,
      styleTags: ['玄幻'],
      chunkLongText: true,
    });
    expect(chunkedRes.modeUsed).toBe('llm');
    expect(llmFetch.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(chunkedRes.chunksProcessed).toBe(llmFetch.mock.calls.length);
  });

});
