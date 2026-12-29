// AI 立项对话工具协议：流式标签静音过滤器（隐藏原始 <tool_call>/<suggestions> JSON）与鲁棒解析器。
import type { ProjectAgentToolName } from '../../../shared/types';
import { isProjectAgentToolName } from '../../../shared/writerSkills';
import { extractJsonFromLlmResponse } from '../llmClient';
import { isRecord } from '../llm/utils';

export interface ParsedToolInvocation {
  readonly tool: ProjectAgentToolName;
  readonly args: Readonly<Record<string, unknown>>;
}

export interface ParsedAgentTurn {
  readonly visibleText: string;
  readonly toolCalls: readonly ParsedToolInvocation[];
  readonly suggestions: readonly string[];
}

const HIDDEN_TAGS = [
  { open: '<tool_call>', close: '</tool_call>' },
  { open: '<suggestions>', close: '</suggestions>' },
  { open: '```tool_call', close: '```' },
] as const;

function findEarliestHiddenTag(
  pending: string,
): { readonly openIdx: number; readonly openLen: number; readonly closeTag: string } | null {
  let best: { readonly openIdx: number; readonly openLen: number; readonly closeTag: string } | null = null;
  for (const tag of HIDDEN_TAGS) {
    const idx = pending.indexOf(tag.open);
    if (idx !== -1 && (!best || idx < best.openIdx)) {
      best = { openIdx: idx, openLen: tag.open.length, closeTag: tag.close };
    }
  }
  return best;
}

function findTrailingPartialTagIndex(text: string): number {
  const startSearch = Math.max(0, text.length - 14);
  for (let i = startSearch; i < text.length; i += 1) {
    const tail = text.slice(i);
    for (const tag of HIDDEN_TAGS) {
      if (tag.open.startsWith(tail)) return i;
    }
  }
  return -1;
}

/**
 * 流式增量过滤器：在收到大模型逐字符流时，将自然语言实时透传给 UI，
 * 一旦检测到 <tool_call> 或 <suggestions> 块则自动缓冲静音，避免原始 JSON 在气泡中闪烁。
 */
export function createVisibleStreamFilter(onVisibleDelta: (text: string) => void): {
  readonly push: (chunk: string) => void;
  readonly flush: () => void;
} {
  let pending = '';
  let activeCloseTag: string | null = null;

  const drain = (forceFlush: boolean): void => {
    while (pending.length > 0) {
      if (activeCloseTag) {
        const closeIdx = pending.indexOf(activeCloseTag);
        if (closeIdx === -1) {
          if (forceFlush) pending = '';
          return;
        }
        pending = pending.slice(closeIdx + activeCloseTag.length);
        activeCloseTag = null;
        continue;
      }
      const earliest = findEarliestHiddenTag(pending);
      if (earliest) {
        if (earliest.openIdx > 0) onVisibleDelta(pending.slice(0, earliest.openIdx));
        pending = pending.slice(earliest.openIdx + earliest.openLen);
        activeCloseTag = earliest.closeTag;
        continue;
      }
      if (forceFlush) {
        onVisibleDelta(pending);
        pending = '';
        return;
      }
      const partialIdx = findTrailingPartialTagIndex(pending);
      if (partialIdx > 0) {
        onVisibleDelta(pending.slice(0, partialIdx));
        pending = pending.slice(partialIdx);
      } else if (partialIdx === -1) {
        onVisibleDelta(pending);
        pending = '';
      }
      return;
    }
  };

  return {
    push: (chunk: string): void => {
      if (!chunk) return;
      pending += chunk;
      drain(false);
    },
    flush: (): void => drain(true),
  };
}

export function parseAgentTurnOutput(rawOutput: string): ParsedAgentTurn {
  const toolCalls: ParsedToolInvocation[] = [];
  const suggestions: string[] = [];

  const extractBlocks = (pattern: RegExp, onBlock: (inner: string) => void, source: string): string =>
    source.replace(pattern, (_full, inner: unknown) => {
      if (typeof inner === 'string') onBlock(inner.trim());
      return '';
    });

  let cleaned = extractBlocks(
    /<tool_call>([\s\S]*?)<\/tool_call>/gi,
    (inner) => {
      const parsed = tryParseToolCall(inner);
      if (parsed) toolCalls.push(parsed);
    },
    rawOutput,
  );
  cleaned = extractBlocks(
    /```tool_call\s*([\s\S]*?)```/gi,
    (inner) => {
      const parsed = tryParseToolCall(inner);
      if (parsed) toolCalls.push(parsed);
    },
    cleaned,
  );
  cleaned = extractBlocks(
    /<suggestions>([\s\S]*?)<\/suggestions>/gi,
    (inner) => {
      for (const item of tryParseStringArray(inner)) {
        if (suggestions.length < 4 && !suggestions.includes(item)) suggestions.push(item);
      }
    },
    cleaned,
  );

  cleaned = cleaned
    .replace(/<tool_call>[\s\S]*$/i, '')
    .replace(/```tool_call[\s\S]*$/i, '')
    .replace(/<suggestions>[\s\S]*$/i, '')
    .trim();

  return { visibleText: cleaned, toolCalls, suggestions };
}

function tryParseToolCall(rawJson: string): ParsedToolInvocation | null {
  try {
    const parsed = extractJsonFromLlmResponse(rawJson);
    if (!isRecord(parsed)) return null;
    const rawName =
      typeof parsed.tool === 'string'
        ? parsed.tool.trim()
        : typeof parsed.name === 'string'
          ? parsed.name.trim()
          : '';
    if (!isProjectAgentToolName(rawName)) return null;
    const rawArgs = isRecord(parsed.args)
      ? parsed.args
      : isRecord(parsed.arguments)
        ? parsed.arguments
        : {};
    return { tool: rawName, args: rawArgs };
  } catch {
    return null;
  }
}

function tryParseStringArray(raw: string): string[] {
  try {
    const parsed = extractJsonFromLlmResponse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 48));
    }
  } catch {
    // 回退按换行解析
  }
  return raw
    .split('\n')
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 2 && line.length <= 48);
}
