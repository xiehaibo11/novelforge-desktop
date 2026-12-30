import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeAiOptions, DeAiResult } from '@shared/types';
import { describeRewrite, foldSameLines } from '../../src/renderer/components/deAiLab/deAiLabFormat';
import { DeAiService } from '../../src/main/services/deAiService';
import { createConfiguredLlm, createUnconfiguredLlm, stubAi, verdict } from './fixtures';

const LINES = [
  '　　他绕过瓦罐，停在碎药铺前，眼神中闪过一丝冷意。',
  '巷口卖馄饨的老汉正往锅里添水。',
  '他死死盯着门缝，“先别急。”说完转身就走。',
  '夜色渐深，命运的齿轮开始转动。',
];
const TEXT = LINES.join('\n');

const rewrite = (text = TEXT, options: Partial<DeAiOptions> = {}): Promise<DeAiResult> =>
  new DeAiService(async () => createConfiguredLlm()).rewriteDeAi(text, {
    intensity: 'medium', preserveDialogue: true, styleTags: ['玄幻'], ...options,
  });

describe('一键去 AI 味', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('没连大模型时报错；接口出错时报错且不带出密钥', async () => {
    await expect(
      new DeAiService(async () => createUnconfiguredLlm()).rewriteDeAi(TEXT, { intensity: 'medium', preserveDialogue: true, styleTags: [] }),
    ).rejects.toThrow('连接大模型');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { message: 'Invalid key sk-super-secret-do-not-leak' } }), { status: 401 })));
    const error = await rewrite().catch((e: unknown) => String(e));
    expect(error).toContain('Error');
    expect(error).not.toContain('sk-super-secret-do-not-leak');
  });

  it('只改点名的段落，没变好的自动留原文，其余一字不动', async () => {
    const prompts = stubAi({
      detect: () => verdict(60, [{ n: 1 }, { n: 4 }]),
      rewrite: () => '[[1]]\n他绕过瓦罐，停在碎药铺前，把手揣进了袖子。\n\n[[2]]\n没让改的段落。\n\n[[4]]\n夜色渐深，一切都不一样了。',
      recheck: () => verdict(35, [{ n: 4 }], { keepOriginal: [4] }),
    });
    const result = await rewrite();
    expect(prompts.map((p) => p.step)).toEqual(['detect', 'rewrite', 'recheck']);
    expect(result.rewrittenText.split('\n')).toEqual(['　　他绕过瓦罐，停在碎药铺前，把手揣进了袖子。', ...LINES.slice(1)]);
    expect(result).toMatchObject({ changedCount: 1, keptCount: 1, scoreDelta: -25 });
    // 退回原文的那句沿用改之前的点评，改好的那句不再算问题
    expect(result.afterReport.sentences.map((s) => s.riskScore > 0)).toEqual([false, false, false, true]);
    expect(result.diff.map((d) => d.type)).toEqual(['removed', 'added', 'same', 'same', 'same']);
    expect(foldSameLines(result.diff).at(-1)).toEqual({ type: 'same', text: '3 段原文没动' });
    expect(describeRewrite(result)).toContain('1 段改了没变好，已自动留用原文');
  });

  it('只把逗号换成句号的改稿不要，也不用再去复查', async () => {
    const prompts = stubAi({
      detect: () => verdict(50, [{ n: 1 }]),
      rewrite: () => '[[1]]\n他绕过瓦罐。停在碎药铺前。眼神中闪过一丝冷意。',
    });
    const result = await rewrite();
    expect(result.rewrittenText).toBe(TEXT);
    expect(result).toMatchObject({ changedCount: 0, keptCount: 1, scoreDelta: 0 });
    expect(prompts.map((p) => p.step)).toEqual(['detect', 'rewrite']);
  });

  it('台词一字不改：改了的换回原话，丢了引号的整段留原文', async () => {
    stubAi({ detect: () => verdict(50, [{ n: 3 }]), rewrite: () => '[[3]]\n他把眼睛凑到门缝上，“等等，别着急。”说完转身就走。' });
    expect((await rewrite()).rewrittenText).toContain('他把眼睛凑到门缝上，“先别急。”说完转身就走。');
    stubAi({ detect: () => verdict(50, [{ n: 3 }]), rewrite: () => '[[3]]\n他把眼睛凑到门缝上，说先别急，转身就走。' });
    expect((await rewrite()).rewrittenText).toBe(TEXT);
  });

  it('全书用滥的说法即使 AI 没点名也会换，换坏了照样退回；作者的违禁词换掉就不退', async () => {
    const prompts = stubAi({
      detect: () => verdict(20),
      rewrite: () => '[[3]]\n他把眼睛凑到门缝上，“先别急。”说完转身就走。',
      recheck: () => verdict(20, [], { keepOriginal: [3] }),
    });
    const overused = await rewrite(TEXT, { overusedPhrases: ['死死盯着'] });
    expect(prompts[1].prompt).toContain('「死死盯着」全书用滥了');
    // 复查的 AI 得知道这是特意换的，不然总嫌原文更顺
    expect(prompts[2].prompt).toContain('「死死盯着」是全书用滥了特意换掉的');
    expect(overused.rewrittenText).toBe(TEXT);

    const banned = await rewrite(TEXT, { customCliches: ['死死盯着'] });
    expect(banned.rewrittenText).not.toContain('死死盯着');
    expect(banned.keptCount).toBe(0);
  });

  it('没有要改的地方就原样返回；轻度只改问题最重的句子', async () => {
    const prompts = stubAi({ detect: () => verdict(40, [{ n: 1, score: 50 }]) });
    const result = await rewrite(TEXT, { intensity: 'light' });
    expect(result.rewrittenText).toBe(TEXT);
    expect(prompts).toHaveLength(1);
    expect(describeRewrite(result)).toContain('原文没动');
  });

  it('满 4000 字的章不会被改到 4000 字以下', async () => {
    const line = '他推开院门，把背篓搁在石阶上，抬头看了眼天色，转身去井边打水，桶绳勒得手心发红。';
    const chapter = Array.from({ length: 103 }, () => line).join('\n');
    const chars = (text: string): number => text.replace(/\s+/g, '').length;
    expect(chars(chapter)).toBeGreaterThan(4000);
    stubAi({
      detect: () => verdict(50, Array.from({ length: 25 }, (_, i) => ({ n: i + 1 }))),
      rewrite: () => Array.from({ length: 25 }, (_, i) => `[[${i + 1}]]\n他推开院门，把背篓搁下，去井边打了桶水。`).join('\n'),
      recheck: () => verdict(30),
    });
    const result = await rewrite(chapter);
    expect(chars(result.rewrittenText)).toBeGreaterThanOrEqual(4000);
    expect(result.changedCount).toBeGreaterThan(0);
  });
});
