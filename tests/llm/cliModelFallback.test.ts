import fs from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LlmConfig } from '@shared/types';
import { callClaudeCodeCli, callOpenAiCodexCli } from '../../src/main/services/llm/cliProviders';
import { runCliProcess } from '../../src/main/services/llm/cliProcess';
import { createTempDirTracker } from './fixtures';

vi.mock('../../src/main/services/llm/cliProcess', () => ({ runCliProcess: vi.fn(), resolveCliBinary: async () => '/bin/fake' }));

const tmp = createTempDirTracker();
const configOf = (providerPreset: LlmConfig['providerPreset'], model: string): LlmConfig => ({
  providerPreset, model, baseUrl: '', apiKey: '', temperature: 0.8, timeoutMs: 30000,
});
const say = [{ role: 'user' as const, content: '写一句' }];
const modelArgs = (flag: string): string[] =>
  vi.mocked(runCliProcess).mock.calls.map(([, args]) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : '默认'));

describe('会员命令行的型号停用或未开放', () => {
  afterEach(async () => {
    vi.mocked(runCliProcess).mockReset();
    vi.unstubAllEnvs();
    await tmp.cleanup();
  });

  it('Codex 默认型号没对账号开放：按会员名单往下试，找到后记住', async () => {
    const home = await tmp.create('nf-codex-');
    await fs.writeFile(`${home}/models_cache.json`, JSON.stringify({ models: [
      { slug: 'gpt-9-a', visibility: 'list' }, { slug: 'gpt-review', visibility: 'hide' }, { slug: 'gpt-8-a', visibility: 'list' },
    ] }));
    vi.stubEnv('CODEX_HOME', home);
    vi.mocked(runCliProcess).mockImplementation(async (_bin, args) =>
      args.includes('gpt-8-a')
        ? { code: 0, stdout: '正文', stderr: '', timedOut: false }
        : { code: 1, stdout: '', stderr: `${'运行信息 auth\n'.repeat(40)}ERROR: The 'x' model is not supported when using Codex with a ChatGPT account.`, timedOut: false });
    expect(await callOpenAiCodexCli(configOf('openai-oauth', 'auto'), say)).toBe('正文');
    expect(await callOpenAiCodexCli(configOf('openai-oauth', 'auto'), say)).toBe('正文');
    expect(modelArgs('-m')).toEqual(['默认', 'gpt-9-a', 'gpt-8-a', 'gpt-8-a']);
  });

  it('Codex 版本太旧时提示更新；Claude 停用的型号改用官方默认', async () => {
    vi.mocked(runCliProcess).mockResolvedValue({ code: 1, stdout: '', stderr: "ERROR: The 'gpt-10' model requires a newer version of Codex.", timedOut: false });
    await expect(callOpenAiCodexCli(configOf('openai-oauth', 'gpt-10'), say)).rejects.toThrow('版本太旧');

    vi.mocked(runCliProcess).mockReset().mockImplementation(async (_bin, args) =>
      args.includes('--model')
        ? { code: 1, stdout: "There's an issue with the selected model (claude-old).", stderr: '', timedOut: false }
        : { code: 0, stdout: '正文', stderr: '', timedOut: false });
    expect(await callClaudeCodeCli(configOf('claude-code', 'claude-old'), say)).toBe('正文');
    expect(modelArgs('--model')).toEqual(['claude-old', '默认']);
  });

  it('Claude 想太久超时：降到低深度再试一次；已经低了、已有正文或时限很短就直接报错', async () => {
    const timedOut = { code: null, stdout: '', stderr: '', timedOut: true };
    const claude = configOf('claude-code', 'opus');
    vi.mocked(runCliProcess).mockResolvedValueOnce(timedOut).mockResolvedValueOnce({ code: 0, stdout: '细纲', stderr: '', timedOut: false });
    expect(await callClaudeCodeCli(claude, say)).toBe('细纲');
    expect(modelArgs('--effort')).toEqual(['high', 'low']);
    // 作者装的插件和个人规矩不能带进写作，否则会写进正文
    expect(vi.mocked(runCliProcess).mock.calls.every(([, , o]) => o.env?.CLAUDE_CODE_SAFE_MODE === '1')).toBe(true);

    vi.mocked(runCliProcess).mockReset().mockResolvedValue(timedOut);
    await expect(callClaudeCodeCli({ ...claude, cliEffort: 'medium' }, say)).rejects.toThrow('超时');
    expect(modelArgs('--effort')).toEqual(['medium', 'low']);
    await expect(callClaudeCodeCli({ ...claude, timeoutMs: 2000 }, say)).rejects.toThrow('超时');
    expect(runCliProcess).toHaveBeenCalledTimes(3);

    vi.mocked(runCliProcess).mockReset().mockResolvedValue({ ...timedOut, stdout: '写了一半' });
    await expect(callClaudeCodeCli(claude, say)).rejects.toThrow('超时');
    expect(runCliProcess).toHaveBeenCalledTimes(1);
  });

  it('Claude 按需带上低思考深度；命令行太旧不认识这个参数时去掉重试', async () => {
    vi.mocked(runCliProcess).mockImplementation(async (_bin, args) =>
      args.includes('--effort')
        ? { code: 1, stdout: '', stderr: "error: unknown option '--effort'", timedOut: false }
        : { code: 0, stdout: '正文', stderr: '', timedOut: false });
    expect(await callClaudeCodeCli({ ...configOf('claude-code', 'opus'), cliEffort: 'low' }, say)).toBe('正文');
    expect(await callClaudeCodeCli({ ...configOf('claude-code', 'opus'), cliEffort: 'low' }, say)).toBe('正文');
    // 试出来不认识之后就不再带
    expect(modelArgs('--effort')).toEqual(['low', '默认', '默认']);
  });
});
