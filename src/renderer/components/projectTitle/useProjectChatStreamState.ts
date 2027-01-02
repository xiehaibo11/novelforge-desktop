// 作品设定 AI 对话实时流式事件订阅子 Hook（从 useProjectChat 拆出，使主会话 Hook 保持 ~210 行高内聚）。
import { useCallback, useEffect, useState, type MutableRefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type {
  ProjectChatCard,
  ProjectChatToolTrace,
  SkillBadgeSummary,
} from '@shared/types';

export interface ProjectChatStreamState {
  readonly isStreaming: boolean;
  readonly streamStatus: string;
  readonly streamingText: string;
  readonly streamingSkills: readonly SkillBadgeSummary[];
  readonly streamingTools: readonly ProjectChatToolTrace[];
  readonly streamingCards: readonly ProjectChatCard[];
  readonly streamingSuggestions: readonly string[];
  readonly beginStreamTurn: (initialStatus: string) => void;
  readonly resetStreamTurn: () => void;
}

export function useProjectChatStreamState(
  api: DesktopApi,
  isMountedRef: MutableRefObject<boolean>,
  activeRequestIdRef: MutableRefObject<string | null>,
): ProjectChatStreamState {
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [streamStatus, setStreamStatus] = useState<string>('');
  const [streamingText, setStreamingText] = useState<string>('');
  const [streamingSkills, setStreamingSkills] = useState<readonly SkillBadgeSummary[]>([]);
  const [streamingTools, setStreamingTools] = useState<readonly ProjectChatToolTrace[]>([]);
  const [streamingCards, setStreamingCards] = useState<readonly ProjectChatCard[]>([]);
  const [streamingSuggestions, setStreamingSuggestions] = useState<readonly string[]>([]);

  const beginStreamTurn = useCallback((initialStatus: string): void => {
    setIsStreaming(true);
    setStreamStatus(initialStatus);
    setStreamingText('');
    setStreamingSkills([]);
    setStreamingTools([]);
    setStreamingCards([]);
    setStreamingSuggestions([]);
  }, []);

  const resetStreamTurn = useCallback((): void => {
    setIsStreaming(false);
    setStreamStatus('');
    setStreamingText('');
    setStreamingTools([]);
    setStreamingCards([]);
    setStreamingSuggestions([]);
  }, []);

  useEffect(() => {
    let pending = '';
    let request = '';
    let frame: number | undefined;
    const flush = (): void => {
      frame = undefined;
      const chunk = pending;
      pending = '';
      if (chunk && isMountedRef.current && request === activeRequestIdRef.current) {
        setStreamingText((prev) => prev + chunk);
      }
    };
    const off = api.onProjectChatStream((ev) => {
      if (!isMountedRef.current || ev.requestId !== activeRequestIdRef.current) return;
      if (ev.type === 'status') setStreamStatus(ev.label);
      else if (ev.type === 'skill_loaded') setStreamingSkills(ev.skills);
      else if (ev.type === 'delta') {
        // 同一显示帧内合并增量，切换请求时舍弃还没显示的旧回复。
        if (request !== ev.requestId) pending = '';
        request = ev.requestId;
        pending += ev.text;
        frame ??= requestAnimationFrame(flush);
      } else if (ev.type === 'tool_start') {
        setStreamingTools((prev) => [
          ...prev.filter((t) => t.callId !== ev.callId),
          { callId: ev.callId, toolName: ev.toolName, status: 'running', summary: ev.summary },
        ]);
      } else if (ev.type === 'tool_result') {
        setStreamingTools((prev) =>
          prev.map((t) =>
            t.callId === ev.callId
              ? { ...t, status: ev.ok ? 'success' : 'error', summary: ev.summary, detail: ev.detail }
              : t,
          ),
        );
        if (ev.card) {
          const nextCard = ev.card;
          setStreamingCards((prev) => [...prev, nextCard]);
        }
      } else if (ev.type === 'card') setStreamingCards((prev) => [...prev, ev.card]);
      else if (ev.type === 'suggestions') setStreamingSuggestions(ev.items);
    });
    return () => {
      off();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [activeRequestIdRef, api, isMountedRef]);

  return {
    isStreaming,
    streamStatus,
    streamingText,
    streamingSkills,
    streamingTools,
    streamingCards,
    streamingSuggestions,
    beginStreamTurn,
    resetStreamTurn,
  };
}
