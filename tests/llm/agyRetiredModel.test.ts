import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LlmConfig } from '@shared/types';
import { callAgyCli } from '../../src/main/services/llm/agyCli';
import { runCliProcess } from '../../src/main/services/llm/cliProcess';

vi.mock('../../src/main/services/llm/cliProcess', () => ({ runCliProcess: vi.fn() }));

const configOf = (model: string, extra: Partial<LlmConfig> = {}): LlmConfig => ({
  providerPreset: 'gemini-oauth',
  baseUrl: '',
  apiKey: '',
  model,
  temperature: 0.8,
  timeoutMs: 30000,
  ...extra,
});
const done = (body: unknown): Awaited<ReturnType<typeof runCliProcess>> => ({
  code: 0,
  stdout: JSON.stringify(body),
  stderr: '',
  timedOut: false,
});
const argsOf = (call: number): readonly string[] => vi.mocked(runCliProcess).mock.calls[call]?.[1] ?? [];

describe('agy 型号下架、思考档位与逐级降档', () => {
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

  it('高思考档超时后逐级退一档（high → medium），若中间档不存在则回退 auto + 目标档位', async () => {
    vi.mocked(runCliProcess)
      .mockResolvedValueOnce({ code: null, stdout: '', stderr: '', timedOut: true })
      .mockResolvedValueOnce(done({ status: 'SUCCESS', response: '正文' }));
    expect(await callAgyCli('agy', configOf('alive-high', { timeoutMs: 300000 }), [{ role: 'user', content: '写' }], 2600)).toBe('正文');
    // 尊重高超时，不再硬截断到 135s
    expect(argsOf(0)[argsOf(0).indexOf('--print-timeout') + 1]).toBe('240s');
    expect(argsOf(1)).toContain('alive-medium');

    vi.mocked(runCliProcess).mockReset();
    vi.mocked(runCliProcess)
      .mockResolvedValueOnce({ code: null, stdout: '', stderr: '', timedOut: true })
      .mockResolvedValueOnce(done({ status: 'ERROR', response: '', error: 'invalid model selection (--model "rare-medium")' }))
      .mockResolvedValueOnce(done({ status: 'SUCCESS', response: '兜底正文' }));
    expect(await callAgyCli('agy', configOf('rare-high'), [{ role: 'user', content: '写' }])).toBe('兜底正文');
    expect(argsOf(2)).not.toContain('--model');
    expect(argsOf(2)[argsOf(2).indexOf('--effort') + 1]).toBe('medium');
  });

  it('按 cliEffort 自动匹配轻重任务档位，auto 写正文默认 high、杂活降到 low', async () => {
    vi.mocked(runCliProcess).mockResolvedValue(done({ status: 'SUCCESS', response: '结果' }));
    const msg = [{ role: 'user' as const, content: '任务' }];

    // 选了旗舰 -high：大纲/去味自动用 -medium，记账/分场自动用 -low
    await callAgyCli('agy', configOf('neon-high', { cliEffort: 'medium' }), msg);
    expect(argsOf(0)).toContain('neon-medium');
    await callAgyCli('agy', configOf('neon-high', { cliEffort: 'low' }), msg);
    expect(argsOf(1)).toContain('neon-low');
    // 用户只选了 -low 时，不擅自升档
    await callAgyCli('agy', configOf('neon-low', { cliEffort: 'medium' }), msg);
    expect(argsOf(2)).toContain('neon-low');
    // auto 写正文默认 high，杂活传 low
    await callAgyCli('agy', configOf('auto'), msg);
    expect(argsOf(3)[argsOf(3).indexOf('--effort') + 1]).toBe('high');
    await callAgyCli('agy', configOf('auto', { cliEffort: 'low' }), msg);
    expect(argsOf(4)[argsOf(4).indexOf('--effort') + 1]).toBe('low');
  });

  it('传入 onStdoutChunk 时自动切用 stream-json，实时回调 agent_response 的 text_delta 并解析末尾 result 信封', async () => {
    const deltas: string[] = [];
    const ndjsonLines = [
      JSON.stringify({ event: 'init', init: { cwd: '/tmp' } }),
      JSON.stringify({
        event: 'step_update',
        step_update: { step_index: 1, state: 'ACTIVE', step_type: 'agent_response', text_delta: '雪落青阳县。' },
      }),
      JSON.stringify({
        event: 'step_update',
        step_update: { step_index: 1, state: 'ACTIVE', step_type: 'agent_response', text_delta: '陈书白推开了门。' },
      }),
      JSON.stringify({
        event: 'result',
        result: { status: 'SUCCESS', response: '雪落青阳县。陈书白推开了门。' },
      }),
    ].join('\n') + '\n';

    vi.mocked(runCliProcess).mockImplementation(async (_bin, _args, opts) => {
      // 模拟跨字节块拆行到达
      opts.onStdoutChunk?.(ndjsonLines.slice(0, 75));
      opts.onStdoutChunk?.(ndjsonLines.slice(75, 220));
      opts.onStdoutChunk?.(ndjsonLines.slice(220));
      return { code: 0, stdout: ndjsonLines, stderr: '', timedOut: false };
    });

    const reply = await callAgyCli('agy', configOf('neon-high'), [{ role: 'user', content: '写一句' }], 2000, {
      onStdoutChunk: (chunk) => deltas.push(chunk),
    });

    expect(argsOf(0)[argsOf(0).indexOf('--output-format') + 1]).toBe('stream-json');
    expect(deltas).toEqual(['雪落青阳县。', '陈书白推开了门。']);
    expect(reply).toBe('雪落青阳县。陈书白推开了门。');
  });
});
