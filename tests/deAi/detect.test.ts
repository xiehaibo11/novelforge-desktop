import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SAMPLE_DRAFT } from '@shared/constants';
import { DeAiService } from '../../src/main/services/deAiService';
import { createUnconfiguredLlm, HUMAN_WEB_NOVEL_SAMPLE } from './fixtures';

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

});
