import { vi } from 'vitest';
import type { LlmConfig } from '@shared/types';
import { DEFAULT_SETTINGS } from '@shared/constants';

export function createUnconfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: '',
  };
}

export function createConfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: 'sk-super-secret-do-not-leak',
    baseUrl: 'https://api.example.com/v1',
    model: 'deepseek-chat',
    timeoutMs: 5000,
  };
}

export type AiStep = 'detect' | 'proofread' | 'rewrite' | 'recheck';

/** 假 AI：按提示词分清是检测、校改、改写还是复查，交给对应的函数作答；prompts 里记下每次收到的提示词 */
export function stubAi(answers: Partial<Record<AiStep, (prompt: string) => string>>): { step: AiStep; prompt: string }[] {
  const prompts: { step: AiStep; prompt: string }[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as { messages: { content: string }[] };
    const prompt = body.messages.at(-1)?.content ?? '';
    const step: AiStep = prompt.includes('要改的段落：') ? 'rewrite' : prompt.includes('这章刚去过 AI 味') ? 'recheck' : prompt.includes('找出发布前该改的句子') ? 'proofread' : 'detect';
    prompts.push({ step, prompt });
    const content = answers[step]?.(prompt) ?? verdict(20);
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }));
  return prompts;
}

export interface FakeIssue {
  readonly n: number;
  readonly score?: number;
  readonly words?: readonly string[];
}

export function verdict(score: number, issues: readonly FakeIssue[] = [], extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    score, rhythm: 60, cliche: 30, preachy: 10, action: 70, colloquial: 65, flags: [],
    issues: issues.map((i) => ({ score: 60, words: [], reason: '套话', fix: '换成具体动作', ...i })),
    ...extra,
  });
}
