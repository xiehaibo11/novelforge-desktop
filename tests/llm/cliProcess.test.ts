import { describe, expect, it } from 'vitest';
import { runCliProcess } from '../../src/main/services/llm/cliProcess';

// 用 node 子进程模拟 CLI：忽略 SIGTERM 时，超时后必须靠 SIGKILL 结束并返回，不能永久挂起
describe('runCliProcess 超时处理（D5）', () => {
  it('子进程忽略 SIGTERM 时，SIGKILL 后按超时结束而不等待 close', async () => {
    const startedAt = Date.now();
    const result = await runCliProcess(
      process.execPath,
      ['-e', "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000);"],
      { timeoutMs: 200 },
    );
    expect(result.timedOut).toBe(true);
    expect(Date.now() - startedAt).toBeLessThan(6000);
  }, 10000);

  it('子进程响应 SIGTERM 时正常结束并标记超时', async () => {
    const result = await runCliProcess(process.execPath, ['-e', 'setInterval(() => {}, 1000);'], {
      timeoutMs: 200,
    });
    expect(result.timedOut).toBe(true);
    expect(result.code).toBeNull();
  }, 10000);

  it('未超时的正常退出返回退出码', async () => {
    const result = await runCliProcess(process.execPath, ['-e', 'process.stdout.write("ok")'], {
      timeoutMs: 5000,
    });
    expect(result.timedOut).toBe(false);
    expect(result.code).toBe(0);
    expect(result.stdout).toBe('ok');
  });
});
