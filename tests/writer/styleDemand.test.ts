import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import { WriterService } from '../../src/main/services/writerService';
import { buildStyleDemandBlock } from '../../src/main/services/writerMemes';
import { createConfiguredLlm, SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

describe('风格标签写进提示词', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('只对勾了的标签提要求，没勾就留给模型看场景', () => {
    expect(buildStyleDemandBlock(['玄幻升级', '杀伐果断'])).toBe('');
    expect(buildStyleDemandBlock(['搞笑'])).toContain('有笑点');
    expect(buildStyleDemandBlock(['搞笑'])).not.toContain('有爽点');
    expect(buildStyleDemandBlock(['爽文', '对话玩梗'])).toMatch(/有对话梗[\s\S]*有爽点/);
  });

  it('勾了「搞笑」「爽文」，规划分场和写每一幕时都带着要求', async () => {
    const prompts: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { messages?: Array<{ role: string; content: string }> };
        prompts.push(body.messages?.find((m) => m.role === 'user')?.content ?? '');
        return new Response(JSON.stringify({ choices: [{ message: { content: '场景展开。'.repeat(200) } }] }), { status: 200 });
      }),
    );
    await new WriterService(async () => createConfiguredLlm()).generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: { ...DEFAULT_PROJECT, styles: ['搞笑', '爽文'] },
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      targetWords: 4000,
      useLlm: true,
    });
    const planning = prompts.filter((p) => p.includes('4 幕'));
    const acts = prompts.filter((p) => p.includes('当前写作阶段'));
    expect(planning.length).toBeGreaterThan(0);
    expect(acts.length).toBeGreaterThan(1);
    for (const prompt of [...planning, ...acts]) expect(prompt).toMatch(/有笑点[\s\S]*有爽点/);
  });
});
