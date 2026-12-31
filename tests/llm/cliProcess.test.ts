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

  it('作者点停止：立刻以 AbortError 结束，提示语不变；已经停了的不再启动', async () => {
    const controller = new AbortController();
    const startedAt = Date.now();
    const running = runCliProcess(process.execPath, ['-e', 'setInterval(() => {}, 1000);'], {
      timeoutMs: 5000,
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 100);
    await expect(running).rejects.toMatchObject({ name: 'AbortError', message: '生成已由用户手动停止' });
    expect(Date.now() - startedAt).toBeLessThan(1500);

    await expect(
      runCliProcess('/nonexistent/binary', [], { timeoutMs: 5000, signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('一个汉字被切在两块输出之间也能拼回来', async () => {
    // 「好」的三个字节分两次写出，中间隔开，逼它落在两个数据块里
    const script = "process.stdout.write(Buffer.from([0xe5, 0xa5])); setTimeout(() => process.stdout.write(Buffer.from([0xbd])), 150);";
    const chunks: string[] = [];
    const result = await runCliProcess(process.execPath, ['-e', script], {
      timeoutMs: 5000,
      onStdoutChunk: (chunk) => chunks.push(chunk),
    });
    expect(result.stdout).toBe('好');
    expect(chunks.join('')).toBe('好');
  });
});
