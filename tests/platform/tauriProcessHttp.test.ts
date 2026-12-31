import { beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeChannel {
  onmessage: (message: unknown) => void;
}
type Args = Record<string, unknown>;

const handlers = new Map<string, (args: Args) => unknown>();
const calls: { command: string; args: Args }[] = [];

// 假的 Tauri 桥：invoke 交给本文件登记的处理函数，Channel 只保存回调，由测试手动推消息
vi.mock('@tauri-apps/api/core', () => ({
  Channel: class {
    onmessage: (message: unknown) => void;
    constructor(onmessage: (message: unknown) => void) {
      this.onmessage = onmessage;
    }
  },
  invoke: async (command: string, args: Args): Promise<unknown> => {
    calls.push({ command, args });
    return handlers.get(command)?.(args);
  },
}));

import { tauriHttp } from '../../src/renderer/platform/tauri/http';
import { tauriProcess } from '../../src/renderer/platform/tauri/process';

const never = new Promise<never>(() => undefined);
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const bytes = (text: string): ArrayBuffer => new TextEncoder().encode(text).buffer as ArrayBuffer;
const commands = (name: string): Args[] => calls.filter((call) => call.command === name).map((call) => call.args);

/** 登记一个命令，返回一个等它被调用并取到通道的函数 */
function capture(command: string, channelKey: string, reply: unknown): () => Promise<FakeChannel> {
  let seen: (channel: FakeChannel) => void;
  const channel = new Promise<FakeChannel>((resolve) => {
    seen = resolve;
  });
  handlers.set(command, (args) => {
    seen(args[channelKey] as FakeChannel);
    return reply;
  });
  return () => channel;
}

const OK_HEAD = { status: 200, statusText: 'OK', headers: [['content-type', 'text/event-stream']] };

beforeEach(() => {
  handlers.clear();
  calls.length = 0;
});

describe('Tauri 网络适配', () => {
  it('响应体一块块送到：第一块不用等第二块', async () => {
    const body = capture('http_fetch', 'onBody', OK_HEAD);
    const response = await tauriHttp.fetch('https://api.example.com/v1/chat');
    const channel = await body();
    const reader = response.body!.getReader();

    channel.onmessage(bytes('data: 第一段\n\n'));
    expect(new TextDecoder().decode((await reader.read()).value)).toBe('data: 第一段\n\n');
    channel.onmessage(bytes('data: 第二段\n\n'));
    channel.onmessage({ type: 'end' });
    expect(new TextDecoder().decode((await reader.read()).value)).toBe('data: 第二段\n\n');
    expect((await reader.read()).done).toBe(true);
    expect(response.headers.get('Content-Type')).toBe('text/event-stream');
  });

  it('json、text、clone 照常可用', async () => {
    const body = capture('http_fetch', 'onBody', OK_HEAD);
    const response = await tauriHttp.fetch('https://api.example.com/models');
    const channel = await body();
    channel.onmessage(bytes('{"书名":"武'));
    channel.onmessage(bytes('堂"}'));
    channel.onmessage({ type: 'end' });
    expect(await response.clone().json()).toEqual({ 书名: '武堂' });
    expect(await response.text()).toBe('{"书名":"武堂"}');
  });

  it('读到一半中止：正在等的 read 以 AbortError 结束，并通知 Rust 取消', async () => {
    const body = capture('http_fetch', 'onBody', OK_HEAD);
    const controller = new AbortController();
    const response = await tauriHttp.fetch('https://api.example.com/v1/chat', { signal: controller.signal });
    await body();
    const pending = response.body!.getReader().read();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(commands('http_abort')).toEqual([{ id: commands('http_fetch')[0].id }]);
  });

  it('响应头还没到就中止：立刻失败，不等 Rust', async () => {
    handlers.set('http_fetch', () => never);
    const controller = new AbortController();
    const pending = tauriHttp.fetch('https://api.example.com/v1/chat', { signal: controller.signal });
    await tick();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(commands('http_abort')).toHaveLength(1);
  });

  it('超时信号的原因原样抛出；已中止的信号不发请求', async () => {
    handlers.set('http_fetch', () => never);
    await expect(tauriHttp.fetch('https://a.example/', { signal: AbortSignal.timeout(5) })).rejects.toMatchObject({
      name: 'TimeoutError',
    });
    calls.length = 0;
    await expect(tauriHttp.fetch('https://a.example/', { signal: AbortSignal.abort() })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(calls).toEqual([]);
  });

  it('浏览器不让设的请求头原样带上；表单请求体带着分隔符', async () => {
    handlers.set('http_fetch', () => ({ status: 204, statusText: 'No Content', headers: [] }));
    const form = new FormData();
    form.append('image', new Blob(['PNG数据'], { type: 'image/png' }), 'ref.png');
    const response = await tauriHttp.fetch('http://127.0.0.1:8188/upload/image', {
      method: 'post',
      headers: { 'User-Agent': 'NovelForge-Desktop/1.0', Cookie: 'sid=abc' },
      body: form,
    });
    // 204 不许带响应体，不能因此抛错
    expect([response.status, response.body]).toEqual([204, null]);

    const request = commands('http_fetch')[0].request as { method: string; headers: [string, string][]; bodyBase64: string };
    const header = (name: string): string | undefined => request.headers.find(([key]) => key.toLowerCase() === name)?.[1];
    expect(request.method).toBe('POST');
    expect(header('user-agent')).toBe('NovelForge-Desktop/1.0');
    expect(header('cookie')).toBe('sid=abc');
    const boundary = /^multipart\/form-data; boundary=(.+)$/.exec(header('content-type') ?? '')?.[1];
    const sent = Buffer.from(request.bodyBase64, 'base64').toString('utf8');
    expect(sent).toContain(`--${boundary}`);
    expect(sent).toContain('PNG数据');
  });

  it('文本请求体直接传，半个表情符号先修好；没给 UA 时补上', async () => {
    handlers.set('http_fetch', () => ({ status: 500, statusText: 'Internal Server Error', headers: [] }));
    const response = await tauriHttp.fetch('https://api.example.com/v1/chat', {
      method: 'POST',
      headers: [['Content-Type', 'application/json']],
      body: '{"t":"好\ud83d"}',
    });
    expect([response.status, response.ok]).toEqual([500, false]);
    const request = commands('http_fetch')[0].request as { headers: [string, string][]; bodyText: string };
    expect(request.bodyText).toBe('{"t":"好\ufffd"}');
    expect(request.headers).toContainEqual(['Content-Type', 'application/json']);
    expect(request.headers.some(([key, value]) => key === 'User-Agent' && value.length > 0)).toBe(true);
  });

  it('网络失败和半路断流都带着原因', async () => {
    handlers.set('http_fetch', () => Promise.reject({ code: 'ENETWORK', message: '网络请求失败：connection refused' }));
    await expect(tauriHttp.fetch('https://api.example.com/')).rejects.toMatchObject({ code: 'ENETWORK' });

    const body = capture('http_fetch', 'onBody', OK_HEAD);
    const response = await tauriHttp.fetch('https://api.example.com/');
    (await body()).onmessage({ type: 'error', message: '连接被重置' });
    await expect(response.text()).rejects.toMatchObject({ message: '连接被重置' });
  });
});

describe('Tauri 进程适配', () => {
  it('输出按顺序拼好，最后一块输出先于结果', async () => {
    const events = capture('process_run', 'onEvent', undefined);
    const seen: string[] = [];
    const running = tauriProcess.run('/opt/homebrew/bin/claude', ['-p'], {
      timeoutMs: 1000.4,
      stdin: '写第一章\ud83d',
      env: { NO_COLOR: '1' },
      stripEnv: ['ANTHROPIC_API_KEY'],
      onStdout: (text) => seen.push(text),
    });
    const channel = await events();
    channel.onmessage({ type: 'stdout', text: '写' });
    channel.onmessage({ type: 'stderr', text: '警告' });
    channel.onmessage({ type: 'stdout', text: '完' });
    channel.onmessage({ type: 'exit', code: 3, timedOut: false });
    // 退出之后迟到的输出不再回调
    channel.onmessage({ type: 'stdout', text: '迟到' });

    expect(await running).toEqual({ code: 3, stdout: '写完', stderr: '警告', timedOut: false });
    expect(seen).toEqual(['写', '完']);
    expect(commands('process_run')[0].spec).toEqual({
      program: '/opt/homebrew/bin/claude',
      args: ['-p'],
      env: { NO_COLOR: '1' },
      stripEnv: ['ANTHROPIC_API_KEY'],
      cwd: null,
      stdin: '写第一章\ufffd',
      keepStdinOpen: false,
      timeoutMs: 1000,
    });
  });

  it('中止：立刻以 AbortError 结束，并让 Rust 杀掉进程', async () => {
    handlers.set('process_run', () => never);
    const controller = new AbortController();
    const running = tauriProcess.run('/opt/homebrew/bin/claude', [], { timeoutMs: 60000, signal: controller.signal });
    await tick();
    controller.abort();
    await expect(running).rejects.toMatchObject({ name: 'AbortError' });
    expect(commands('process_kill')).toEqual([{ id: commands('process_run')[0].id }]);
  });

  it('信号早已中止：不启动进程', async () => {
    const running = tauriProcess.run('/opt/homebrew/bin/claude', [], { timeoutMs: 1000, signal: AbortSignal.abort() });
    await expect(running).rejects.toMatchObject({ name: 'AbortError' });
    expect(calls).toEqual([]);
  });

  it('自动应答：标准输入保持打开，每条规则只回一次', async () => {
    const events = capture('process_run', 'onEvent', undefined);
    const running = tauriProcess.run('/opt/homebrew/bin/gemini', [], {
      timeoutMs: 1000,
      autoReply: [{ match: /continue\?/i, reply: 'y\n' }],
    });
    const channel = await events();
    channel.onmessage({ type: 'stderr', text: 'Continue? ' });
    channel.onmessage({ type: 'stdout', text: 'Continue? ' });
    channel.onmessage({ type: 'exit', code: 0, timedOut: false });
    await running;
    expect(commands('process_run')[0].spec).toMatchObject({ stdin: null, keepStdinOpen: true });
    expect(commands('process_write_stdin')).toEqual([{ id: commands('process_run')[0].id, text: 'y\n' }]);
  });

  it('启动不了：带着 Rust 给的错误码失败', async () => {
    handlers.set('process_run', () => Promise.reject({ code: 'ENOENT', message: 'No such file or directory' }));
    const running = tauriProcess.run('/opt/homebrew/bin/agy', [], { timeoutMs: 1000 });
    await expect(running).rejects.toMatchObject({ code: 'ENOENT', message: 'No such file or directory' });
  });
});
