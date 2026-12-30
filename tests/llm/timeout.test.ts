import { describe, expect, it } from 'vitest';
import {
  resolveAgyAttemptTarget,
  resolveAgyStepDownModel,
  resolveEffectiveTimeoutMs,
  resolveFasterAgyFallbackModel,
} from '../../src/main/services/llmClient';

describe('Multi-Provider LlmClient (Gemini / Anthropic / CLI Membership)', () => {
  it('auto-upgrades legacy 30s timeout for heavy fusion/writing tasks while keeping quick ping fast', () => {
    // Legacy persisted settings.json has timeoutMs = 30000
    expect(resolveEffectiveTimeoutMs(30000, 64, false)).toBe(30000);
    expect(resolveEffectiveTimeoutMs(30000, 64, true)).toBe(60000);
    expect(resolveEffectiveTimeoutMs(30000, 1200, false)).toBe(90000);
    expect(resolveEffectiveTimeoutMs(30000, 2600, false)).toBe(150000);
    expect(resolveEffectiveTimeoutMs(30000, 3600, false)).toBe(180000);
    expect(resolveEffectiveTimeoutMs(30000, 2600, true)).toBe(150000);

    // Explicit longer user timeout is respected up to 300s
    expect(resolveEffectiveTimeoutMs(240000, 2600, false)).toBe(240000);
    expect(resolveEffectiveTimeoutMs(500000, 2600, false)).toBe(300000);

    // Intentional ultra-short timeout (<5s) is not inflated
    expect(resolveEffectiveTimeoutMs(1500, 2600, false)).toBe(1500);

    // Heavy CLI reasoning models (e.g. gemini-4-neon-high) receive expanded timeout floors & fast -low fallback
    expect(resolveEffectiveTimeoutMs(30000, 1600, true, 'gemini-4-neon-high')).toBe(180000);
    expect(resolveEffectiveTimeoutMs(30000, 2200, true, 'gemini-4-neon-high')).toBe(210000);
    expect(resolveEffectiveTimeoutMs(30000, 3600, true, 'gemini-4-neon-high')).toBe(240000);
    expect(resolveEffectiveTimeoutMs(30000, 1600, true, 'gemini-4-neon-low')).toBe(150000);

    expect(resolveFasterAgyFallbackModel('gemini-4-neon-high')).toBe('gemini-4-neon-low');
    expect(resolveFasterAgyFallbackModel('gemini-4-neon-xhigh')).toBe('gemini-4-neon-low');
    expect(resolveFasterAgyFallbackModel('gemini-4-carbon-medium')).toBe('gemini-4-carbon-low');
    expect(resolveFasterAgyFallbackModel('auto')).toBeNull();
    expect(resolveFasterAgyFallbackModel('gemini-4-neon-low')).toBeNull();

    // 逐级降档：xhigh -> high -> medium -> low -> null
    expect(resolveAgyStepDownModel('gemini-4-neon-xhigh')).toBe('gemini-4-neon-high');
    expect(resolveAgyStepDownModel('gemini-4-neon-high')).toBe('gemini-4-neon-medium');
    expect(resolveAgyStepDownModel('gemini-4-neon-medium')).toBe('gemini-4-neon-low');
    expect(resolveAgyStepDownModel('gemini-4-neon-low')).toBeNull();
    expect(resolveAgyStepDownModel('auto')).toBeNull();

    // 结合 cliEffort 解析实际目标型号与档位
    expect(resolveAgyAttemptTarget('gemini-4-neon-high')).toEqual({ model: 'gemini-4-neon-high', effort: 'high' });
    expect(resolveAgyAttemptTarget('gemini-4-neon-high', 'medium')).toEqual({ model: 'gemini-4-neon-medium', effort: 'medium' });
    expect(resolveAgyAttemptTarget('gemini-4-neon-high', 'low')).toEqual({ model: 'gemini-4-neon-low', effort: 'low' });
    expect(resolveAgyAttemptTarget('gemini-4-neon-low', 'medium')).toEqual({ model: 'gemini-4-neon-low', effort: 'low' });
    expect(resolveAgyAttemptTarget('auto')).toEqual({ model: 'auto', effort: 'high' });
    expect(resolveAgyAttemptTarget('auto', 'low')).toEqual({ model: 'auto', effort: 'low' });
  });
});
