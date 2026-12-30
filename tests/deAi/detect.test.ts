import { afterEach, describe, expect, it, vi } from 'vitest';
import { DeAiService } from '../../src/main/services/deAiService';
import { splitIntoSentences } from '../../src/main/services/deAi/textUtils';
import { listSentences } from '../../src/main/services/deAi/aiReport';
import { createConfiguredLlm, createUnconfiguredLlm, stubAi, verdict } from './fixtures';

const TEXT = '他眼神中闪过一丝冷意。门开了。\n“先别急。再等等。”他说。\n灯灭了。';
const service = (): DeAiService => new DeAiService(async () => createConfiguredLlm());

describe('AI 检测', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('没连大模型时直接报错，不拿本地规则顶替', async () => {
    const prompts = stubAi({});
    await expect(new DeAiService(async () => createUnconfiguredLlm()).detectAiFlavor(TEXT)).rejects.toThrow('连接大模型');
    expect(prompts).toHaveLength(0);
  });

  it('按句编号交给 AI，问题落到对应的句子上；台词不拆开', async () => {
    expect(splitIntoSentences('“先别急。再等等。”他说。灯灭了！！')).toEqual(['“先别急。再等等。”他说。', '灯灭了！！']);
    const prompts = stubAi({ detect: () => verdict(48, [{ n: 1, score: 80, words: ['眼神中闪过一丝', '原文没有的词'] }, { n: 2, score: 10 }, { n: 99 }]) });
    const report = await service().detectAiFlavor(TEXT);
    expect(prompts[0].prompt).toContain('[3] “先别急。再等等。”他说。');
    expect(report).toMatchObject({ overallScore: 48, riskLevel: 'medium', sentenceCount: 4 });
    expect(report.sentences[0]).toMatchObject({ riskScore: 80, level: 'high', matchedCliches: ['眼神中闪过一丝'] });
    expect(report.sentences.slice(1).every((s) => s.riskScore === 0)).toBe(true);
  });

  it('作者的违禁词逐字查，AI 没点到也会标出来', async () => {
    stubAi({ detect: () => verdict(20) });
    const report = await service().detectAiFlavor(TEXT, ['灯灭了']);
    expect(report.customClicheHits).toEqual(['灯灭了']);
    expect(report.sentences[3]).toMatchObject({ level: 'high', matchedCliches: ['灯灭了'] });
  });

  it('回复看不懂会再问一次，两次都不行就报错；同一份正文不重复问', async () => {
    let calls = 0;
    const prompts = stubAi({ detect: () => ((calls += 1) === 1 ? '好的，我来看看' : verdict(30)) });
    const deAi = service();
    expect((await deAi.detectAiFlavor(TEXT)).overallScore).toBe(30);
    await deAi.detectAiFlavor(`${TEXT}\n`);
    expect(prompts).toHaveLength(2);

    stubAi({ detect: () => '{"score":"高"}' });
    await expect(service().detectAiFlavor(TEXT)).rejects.toThrow('没有按要求');
  });

  it('长稿分几次检测，分数按字数平均，句子编号接着往下排', async () => {
    const long = '他推开院门，把背篓搁在石阶上，抬头看了眼天色。\n'.repeat(500);
    let calls = 0;
    const prompts = stubAi({ detect: () => verdict((calls += 1) === 1 ? 20 : 60, [{ n: 500 }]) });
    const report = await service().detectAiFlavor(long);
    expect(prompts).toHaveLength(2);
    expect(report.overallScore).toBeGreaterThan(20);
    expect(report.overallScore).toBeLessThan(60);
    expect(report.sentences[499].riskScore).toBe(60);
  });

  it('句末的右括号跟着这一句走，不单独算一句', () => {
    expect(listSentences('【逆炉添薪！】\n他停下。（没人应。）').map((s) => s.text)).toEqual(['【逆炉添薪！】', '他停下。', '（没人应。）']);
  });

  it('配置了检测/精修专用模型时使用该模型，换模型后不复用旧模型缓存', async () => {
    const usedModels: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string; messages?: { content: string }[] };
      usedModels.push(body.model ?? '');
      const prompt = body.messages?.[1]?.content ?? '';
      expect(prompt).toContain('欧化翻译腔');
      return new Response(
        JSON.stringify({ choices: [{ message: { content: verdict(usedModels.length === 1 ? 55 : 22) } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }));
    let deAiModel: string | undefined = 'review-model-a';
    const deAi = new DeAiService(async () => ({ ...createConfiguredLlm(), model: 'write-model', ...(deAiModel ? { deAiModel } : {}) }));

    expect((await deAi.detectAiFlavor(TEXT)).overallScore).toBe(55);
    expect((await deAi.detectAiFlavor(TEXT)).overallScore).toBe(55);
    deAiModel = 'review-model-b';
    expect((await deAi.detectAiFlavor(TEXT)).overallScore).toBe(22);
    expect(usedModels).toEqual(['review-model-a', 'review-model-b']);
  });
});
