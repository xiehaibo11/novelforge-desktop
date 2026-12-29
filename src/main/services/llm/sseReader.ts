// SSE 流解析辅助：支持标准 text/event-stream 帧逐块回调，并对非流式 JSON 响应平滑兼容。

export interface SseReadResult {
  readonly handledAsSse: boolean;
  readonly rawFallbackText: string;
}

export async function consumeSseOrJsonResponse(
  response: Response,
  onEventData: (dataPayload: string) => void,
  signal?: AbortSignal,
): Promise<SseReadResult> {
  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  const isEventStream = contentType.includes('text/event-stream');

  if (!response.body || !isEventStream) {
    const rawText = await response.text();
    // 某些代理未返回标准 content-type，但正文确实是 data: 开头的 SSE
    if (/^\s*(?:event:|data:)/m.test(rawText) && rawText.includes('data:')) {
      dispatchSseLines(rawText, onEventData);
      return { handledAsSse: true, rawFallbackText: '' };
    }
    return { handledAsSse: false, rawFallbackText: rawText };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => undefined);
        throw Object.assign(new Error('生成已由用户手动停止'), { name: 'AbortError' });
      }
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      buffer = drainCompleteSseEvents(buffer, onEventData);
    }
    buffer += decoder.decode();
    if (buffer.trim().length > 0) {
      dispatchSseLines(`${buffer}\n\n`, onEventData);
    }
    return { handledAsSse: true, rawFallbackText: '' };
  } finally {
    reader.releaseLock();
  }
}

function drainCompleteSseEvents(
  buffer: string,
  onEventData: (dataPayload: string) => void,
): string {
  const normalized = buffer.replace(/\r\n/g, '\n');
  let boundaryIndex = normalized.indexOf('\n\n');
  let cursor = 0;
  while (boundaryIndex !== -1) {
    const rawEvent = normalized.slice(cursor, boundaryIndex);
    cursor = boundaryIndex + 2;
    emitSingleSseBlock(rawEvent, onEventData);
    boundaryIndex = normalized.indexOf('\n\n', cursor);
  }
  return normalized.slice(cursor);
}

function dispatchSseLines(fullText: string, onEventData: (dataPayload: string) => void): void {
  const blocks = fullText.replace(/\r\n/g, '\n').split('\n\n');
  for (const block of blocks) {
    emitSingleSseBlock(block, onEventData);
  }
}

function emitSingleSseBlock(block: string, onEventData: (dataPayload: string) => void): void {
  const trimmed = block.trim();
  if (!trimmed) return;
  const dataLines: string[] = [];
  for (const line of trimmed.split('\n')) {
    if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart());
    }
  }
  if (dataLines.length === 0) return;
  const joined = dataLines.join('\n').trim();
  if (!joined || joined === '[DONE]') return;
  onEventData(joined);
}
