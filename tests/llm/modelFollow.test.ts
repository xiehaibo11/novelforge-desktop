import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LlmConfig, LlmProviderPreset } from '@shared/types';
import { LLM_PROVIDER_PRESETS } from '@shared/constants';
import { callLlmChat, listProviderModels, streamLlmChat } from '../../src/main/services/llmClient';
import { newestInLine, parseModelList } from '../../src/main/services/llm/modelCatalog';

let seq = 0;
/** 每个用例用不同密钥，互不共享型号名单缓存 */
const configOf = (providerPreset: LlmProviderPreset, model: string): LlmConfig => ({
  providerPreset, model, apiKey: `test-key-${(seq += 1)}`, baseUrl: LLM_PROVIDER_PRESETS[providerPreset].baseUrl, temperature: 0.8, timeoutMs: 10000,
});
const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const say = [{ role: 'user' as const, content: '写一句' }];

interface Call { readonly url: string; readonly body: Record<string, unknown> }
function stubVendor(models: unknown, reply: (body: Record<string, unknown>) => Response): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    calls.push({ url, body });
    return init?.method === 'GET' ? json(models) : reply(body);
  }));
  return calls;
}
const ok = (): Response => json({ choices: [{ message: { content: '正文' } }], content: [{ type: 'text', text: '正文' }] });

const CLAUDE = { data: [
  { id: 'claude-opus-9-1', created_at: '2027-05-01T00:00:00Z', lifecycle: 'active' },
  { id: 'claude-sonnet-9', created_at: '2027-04-01T00:00:00Z', lifecycle: 'active' },
  { id: 'claude-sonnet-8-5', created_at: '2027-01-01T00:00:00Z', lifecycle: 'active' },
  { id: 'claude-sonnet-10', created_at: '2027-06-01T00:00:00Z', lifecycle: 'deprecated' },
] };

describe('跟随厂商型号换代', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('名单去掉不能写作的、已停用的和重复快照；同产品线按发布时间或版本取最新，正式版优先', () => {
    const models = parseModelList({ data: [
      { id: 'gpt-7-luna' }, { id: 'gpt-7-luna-2027-02-01' }, { id: 'gpt-6.3-luna' }, { id: 'gpt-8-luna-preview' }, { id: 'gpt-7-astra' },
      { id: 'text-embedding-9' }, { id: 'gpt-realtime-3' }, { id: 'gpt-6-old', shutdown_date: '2027-01-14' },
    ] });
    expect(models.map((m) => m.id)).toEqual(['gpt-7-luna', 'gpt-6.3-luna', 'gpt-8-luna-preview', 'gpt-7-astra']);
    expect(newestInLine('gpt-luna', models)).toBe('gpt-7-luna');
    const gemini = parseModelList({ models: [
      { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-4.1-flash-lite', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-3.10-flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-9-flash', supportedGenerationMethods: ['embedContent'] },
    ] });
    expect(newestInLine('gemini-2.5-flash', gemini)).toBe('gemini-3.10-flash');
  });

  it('auto 用推荐产品线的最新一代，名单只查一次；给思考留出输出余量', async () => {
    const calls = stubVendor(CLAUDE, ok);
    const config = configOf('anthropic', 'auto');
    await callLlmChat(config, say, 2000);
    await callLlmChat(config, say, 2000);
    expect(calls.map((c) => c.body.model)).toEqual([undefined, 'claude-sonnet-9', 'claude-sonnet-9']);
    expect(calls[1].body.max_tokens).toBe(6000);
    expect((await listProviderModels(config)).autoModel).toBe('claude-sonnet-9');
  });

  it('选定的型号被停用：换成同产品线的新型号写完，之后直接用新型号', async () => {
    const calls = stubVendor(CLAUDE, (b) => (b.model === 'claude-opus-4-1' ? json({ error: { message: 'model: claude-opus-4-1' } }, 404) : ok()));
    const config = configOf('anthropic', 'claude-opus-4-1');
    expect(await callLlmChat(config, say)).toBe('正文');
    expect(await callLlmChat(config, say)).toBe('正文');
    expect(calls.map((c) => c.body.model)).toEqual(['claude-opus-4-1', undefined, 'claude-opus-9-1', 'claude-opus-9-1']);
  });

  it('旧默认 deepseek-chat 停用后，流式对话也能自动接上', async () => {
    const calls = stubVendor({ data: [{ id: 'deepseek-flash' }, { id: 'deepseek-v4-pro' }] }, (b) =>
      b.model === 'deepseek-chat' ? json({ error: { message: 'Model Not Exist' } }, 400) : ok());
    let shown = '';
    await streamLlmChat(configOf('deepseek', 'deepseek-chat'), say, { onDelta: (d) => (shown += d) });
    expect(shown).toBe('正文');
    expect(calls.at(-1)?.body).toMatchObject({ model: 'deepseek-flash', thinking: { type: 'disabled' } });
  });

  it('新型号不收 temperature：去掉后重发并记住；密钥错误不会触发换型号', async () => {
    const calls = stubVendor(CLAUDE, (b) => ('temperature' in b ? json({ error: { message: '`temperature` is not supported for this model' } }, 400) : ok()));
    const config = configOf('anthropic', 'claude-next-1');
    await callLlmChat(config, say);
    await callLlmChat(config, say);
    expect(calls.map((c) => 'temperature' in c.body)).toEqual([true, false, false]);

    const denied = stubVendor(CLAUDE, () => json({ error: { message: 'invalid x-api-key' } }, 401));
    await expect(callLlmChat(configOf('anthropic', 'claude-opus-9-1'), say)).rejects.toThrow('401');
    expect(denied).toHaveLength(1);
  });

  it('自定义端点的型号名原样使用；认不出产品线时提示去选，不擅自用贵的', async () => {
    const calls = stubVendor({ data: [{ id: 'gpt-9-nova-ultra' }] }, ok);
    await callLlmChat({ ...configOf('custom', 'auto'), baseUrl: 'https://relay.example.com/v1' }, say);
    expect(calls.map((c) => c.body.model)).toEqual(['auto']);
    await expect(callLlmChat(configOf('openai', 'auto'), say)).rejects.toThrow('获取最新型号');
  });
});
