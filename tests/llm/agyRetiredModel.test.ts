import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LlmConfig } from '@shared/types';
import { callAgyCli } from '../../src/main/services/llm/agyCli';
import { runCliProcess } from '../../src/main/services/llm/cliProcess';

vi.mock('../../src/main/services/llm/cliProcess', () => ({ runCliProcess: vi.fn() }));

const configOf = (model: string): LlmConfig => ({
  providerPreset: 'gemini-oauth',
  baseUrl: '',
  apiKey: '',
  model,
  temperature: 0.8,
  timeoutMs: 30000,
});
const done = (body: unknown): Awaited<ReturnType<typeof runCliProcess>> => ({
  code: 0,
  stdout: JSON.stringify(body),
  stderr: '',
  timedOut: false,
});
const argsOf = (call: number): readonly string[] => vi.mocked(runCliProcess).mock.calls[call]?.[1] ?? [];

describe('agy 型号被官方下架', () => {
  afterEach(() => {
    vi.mocked(runCliProcess).mockReset();
  });

  it('改用官方默认型号并保留思考档位；同一型号下次不再白试', async () => {
    vi.mocked(runCliProcess).mockImplementation(async (_bin, args) =>
      args.includes('--model')
        ? done({ status: 'ERROR', response: '', error: 'invalid model selection (--model "gone-high")' })
        : done({ status: 'SUCCESS', response: '正文' }),
    );
    const messages = [{ role: 'user' as const, content: '写一句' }];

    expect(await callAgyCli('agy', configOf('gone-high'), messages)).toBe('正文');
    expect(argsOf(1)).not.toContain('--model');
    expect(argsOf(1)[argsOf(1).indexOf('--effort') + 1]).toBe('high');

    expect(await callAgyCli('agy', configOf('gone-high'), messages)).toBe('正文');
    expect(runCliProcess).toHaveBeenCalledTimes(3);
  });

  it('会员额度用完时用中文说明恢复时间，不再换型号重试', async () => {
    vi.mocked(runCliProcess).mockResolvedValue(
      done({ status: 'ERROR', response: '', error: 'Individual quota reached. Please upgrade your subscription. Resets in 116h30m55s.' }),
    );
    await expect(callAgyCli('agy', configOf('alive-high'), [{ role: 'user', content: '写' }])).rejects.toThrow('额度已用完，约 116 小时后恢复');
    expect(runCliProcess).toHaveBeenCalledTimes(1);
  });

  it('深度思考档位超时后降到同系列 -low 重试', async () => {
    vi.mocked(runCliProcess)
      .mockResolvedValueOnce({ code: null, stdout: '', stderr: '', timedOut: true })
      .mockResolvedValueOnce(done({ status: 'SUCCESS', response: '正文' }));
    expect(await callAgyCli('agy', configOf('alive-high'), [{ role: 'user', content: '写' }])).toBe('正文');
    expect(argsOf(1)).toContain('alive-low');
  });
});
