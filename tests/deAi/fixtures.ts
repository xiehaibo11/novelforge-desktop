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

export const HUMAN_WEB_NOVEL_SAMPLE = `大殿里静得连根针掉地上都听得见。
林默揉着发酸的后颈爬起身，拍掉裤腿上的灰，乐了。
“掌门，先别急着拍桌子。”他顺手挠了挠乱糟糟的头发，抬手指着头顶直冒黑烟的剑阵，“这玩意儿是我上周三凌晨两点赶稿随手糊弄的，里面压根没写退出条件。你再往里灌灵力，整座山头三分钟内就得炸上天。”
玄霄子胡子气得直翘，刚要指着鼻子开骂，头顶阵盘“滋啦”一声冒出大片蓝火花。
全殿修士齐刷刷抬头。
半空里飘出一行血红大字——【灵石余额不足，请尽快联系作者打补丁。】
行吧，这草台班子修仙界，看来真得靠他亲手热更新了。`;

/** 模拟 LLM 原样返回“待改写原文”的 fetch 桩，调用次数可通过返回值 mock.calls 读取 */
export function createEchoRewriteFetch(): ReturnType<typeof vi.fn> {
  return vi.fn(async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { messages: { content: string }[] };
    const prompt = body.messages[body.messages.length - 1]?.content ?? '';
    const marker = '待改写原文：\n';
    const source = prompt.slice(prompt.indexOf(marker) + marker.length);
    return new Response(JSON.stringify({ choices: [{ message: { content: source } }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}
