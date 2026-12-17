import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCliProviderAuthStatus } from '../../src/main/services/llm/cliAuthStatus';
import { runCliProcess } from '../../src/main/services/llm/cliProcess';

vi.mock('../../src/main/services/llm/cliProcess', () => ({
  resolveCliBinary: vi.fn(async () => '/fake/bin/codex'),
  runCliProcess: vi.fn(),
}));

function mockCodexLoginStatus(stdout: string, code: number): void {
  vi.mocked(runCliProcess).mockImplementation(async (_bin, args) => {
    if (args[0] === '--version') {
      return { code: 0, stdout: 'codex 1.0.0', stderr: '', timedOut: false };
    }
    return { code, stdout, stderr: '', timedOut: false };
  });
}

describe('Codex 登录状态判定（D7）', () => {
  beforeEach(() => {
    vi.mocked(runCliProcess).mockReset();
  });

  it('输出 Not logged in 时判为未登录', async () => {
    mockCodexLoginStatus('Not logged in', 0);
    const status = await getCliProviderAuthStatus('openai-oauth');
    expect(status.loggedIn).toBe(false);
  });

  it('输出 Logged in 时判为已登录', async () => {
    mockCodexLoginStatus('Logged in using ChatGPT', 0);
    const status = await getCliProviderAuthStatus('openai-oauth');
    expect(status.loggedIn).toBe(true);
  });
});
