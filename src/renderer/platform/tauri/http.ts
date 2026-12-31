// 网络能力的 Tauri 实现：请求由 Rust 发出（走系统代理、不受跨域限制），这里把结果包成真正的 Response。
import { Channel } from '@tauri-apps/api/core';
import type { PlatformHttp } from '../../../main/platform/types';
import { nextCallId } from './callId';
import { call, HostError, wellFormed } from './invoke';

interface HttpHead {
  readonly status: number;
  readonly statusText: string;
  readonly headers: readonly (readonly [string, string])[];
}

/** 响应体是 ArrayBuffer，收尾是一条 JSON */
type BodyMessage = ArrayBuffer | { readonly type: 'end' } | { readonly type: 'error'; readonly message: string };

/** 这些状态码不允许带响应体，给了 Response 会抛错 */
const NULL_BODY_STATUS = new Set([204, 205, 304]);
const BASE64_SLICE = 0x8000;

/** 和原生 fetch 一样：中止时抛出 signal.reason（超时信号给的是 TimeoutError） */
function abortReason(signal: AbortSignal): unknown {
  return signal.reason instanceof Error ? signal.reason : new HostError('ABORTED', '请求已中止');
}

/** 直接读调用方给的请求头，不经 Request：WebKit 的 Request 会悄悄丢掉 User-Agent、Cookie、Referer */
function headerPairs(init: HeadersInit | undefined): [string, string][] {
  if (!init) return [];
  const entries = init instanceof Headers ? [...init.entries()] : Array.isArray(init) ? init : Object.entries(init);
  return entries.map(([name, value]) => [name, wellFormed(String(value))]);
}

function hasHeader(headers: readonly [string, string][], name: string): boolean {
  return headers.some(([key]) => key.toLowerCase() === name);
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += BASE64_SLICE) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + BASE64_SLICE));
  }
  return btoa(binary);
}

async function encodeBody(
  body: BodyInit | null | undefined,
  headers: [string, string][],
): Promise<{ bodyText?: string; bodyBase64?: string }> {
  if (body === undefined || body === null) return {};
  if (typeof body === 'string') {
    if (!hasHeader(headers, 'content-type')) headers.push(['Content-Type', 'text/plain;charset=UTF-8']);
    return { bodyText: wellFormed(body) };
  }
  // 表单、二进制等借 Request 序列化；multipart 的分隔符在它生成的 Content-Type 里
  const request = new Request('http://localhost/', { method: 'POST', body });
  const contentType = request.headers.get('content-type');
  if (contentType && !hasHeader(headers, 'content-type')) headers.push(['Content-Type', contentType]);
  return { bodyBase64: toBase64(new Uint8Array(await request.arrayBuffer())) };
}

function buildResponse(head: HttpHead, stream: ReadableStream<Uint8Array>): Response {
  const headers = new Headers();
  for (const [name, value] of head.headers) {
    try {
      headers.append(name, value);
    } catch {
      // 界面层的 Headers 不收的响应头（名字或值不合规）丢掉，不能因此整个请求失败
    }
  }
  const inRange = head.status >= 200 && head.status <= 599;
  const response = new Response(NULL_BODY_STATUS.has(head.status) || !inRange ? null : stream, {
    status: inRange ? head.status : 200,
    statusText: head.statusText,
    headers,
  });
  if (!inRange) {
    // Response 只收 200–599；范围外的照实报给调用方，免得被当成成功
    Object.defineProperties(response, { status: { value: head.status }, ok: { value: false } });
  }
  return response;
}

async function tauriFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const signal = init.signal ?? undefined;
  if (signal?.aborted) throw abortReason(signal);

  const id = nextCallId('http');
  const headers = headerPairs(init.headers);
  // Electron 的 net.fetch 自带浏览器 UA，有些站点没有 UA 直接拒绝
  if (!hasHeader(headers, 'user-agent')) headers.push(['User-Agent', navigator.userAgent]);
  const body = await encodeBody(init.body, headers);
  if (signal?.aborted) throw abortReason(signal);

  let finished = false;
  let rejectHead: (reason: unknown) => void = () => undefined;
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const cancelHost = (): void => {
    void call('http_abort', { id }).catch(() => undefined);
  };
  const onAbort = (): void => {
    if (finished || !signal) return;
    finished = true;
    cancelHost();
    const reason = abortReason(signal);
    rejectHead(reason);
    // 已经在读的 reader.read() 以同一个错误结束，不会一直挂着
    controller.error(reason);
  };
  const finish = (): boolean => {
    if (finished) return false;
    finished = true;
    signal?.removeEventListener('abort', onAbort);
    return true;
  };
  // shortcut: 没有背压，响应体来多快就收多快；等出现上百 MB 的下载再改成按 pull 取
  const stream = new ReadableStream<Uint8Array>({
    start(streamController) {
      controller = streamController;
    },
    cancel() {
      if (finish()) cancelHost();
    },
  });
  // 响应体可能比响应头的回执先到，所以通道要先接好
  const onBody = new Channel<BodyMessage>((message) => {
    if (finished) return;
    if (message instanceof ArrayBuffer) {
      controller.enqueue(new Uint8Array(message));
    } else if (message.type === 'end') {
      if (finish()) controller.close();
    } else if (finish()) {
      controller.error(new HostError('ENETWORK', message.message));
    }
  });
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const head = await new Promise<HttpHead>((resolve, reject) => {
      rejectHead = reject;
      const request = { url: wellFormed(url), method: (init.method ?? 'GET').toUpperCase(), headers, ...body };
      call<HttpHead>('http_fetch', { id, request, onBody }).then(resolve, reject);
    });
    return buildResponse(head, stream);
  } catch (error: unknown) {
    finish();
    throw error;
  }
}

export const tauriHttp: PlatformHttp = { fetch: tauriFetch };
