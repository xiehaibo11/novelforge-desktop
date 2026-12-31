import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import type { ChapterGenerateRequest, ChapterSceneBeat, WriterProgressEvent } from '@shared/types';
import { parseChapterGenerateRequest } from '../../src/main/ipc/validators/writerGenerate';
import { parsePlanSceneBeatsRequest } from '../../src/main/ipc/validators/writerReview';
import { formatFusionDnaBlock } from '../../src/main/services/writer/fusionDna';
import { TEMPLATE_ANCHOR } from '../../src/main/services/writer/sceneBeats';
import { WriterService } from '../../src/main/services/writerService';
import { createConfiguredLlm, SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

const TEMPLATE = '至少 4 轮短促锋利';
const base = {
  chapter: SAMPLE_CHAPTER,
  project: DEFAULT_PROJECT,
  characters: SAMPLE_CHARACTERS,
  openForeshadows: SAMPLE_FORESHADOWS,
  avoidRepeatNote: '- 这些说法全书已经用滥：喉结滚了两下',
};
const request: ChapterGenerateRequest = { ...base, mode: 'expand', targetWords: 4000, autoPlanBeats: true };

/** 分场请求按 planOk 决定成败，正文请求一律返回够长的一段；返回收到的全部提示词 */
function stubLlm(planOk: boolean, omitAnchors = false): string[] {
  const prompts: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    const text = (JSON.parse(String(init?.body)) as { messages: { content: string }[] }).messages.map((m) => m.content).join('\n');
    prompts.push(text);
    const planning = text.includes('sceneBeats');
    if (planning && !planOk) return new Response('{}', { status: 400 });
    const content = planning
      ? JSON.stringify({
          sceneBeats: [1, 2, 3, 4].map(() =>
            omitAnchors
              ? { location: '灶房后门', goal: '讨价还价' }
              : { location: '灶房后门', sensoryAnchors: ['锅盖被热气顶得直响'], goal: '讨价还价' },
          ),
        })
      : '他推开院门，把背篓搁在石阶上，转身去井边打水。'.repeat(45);
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }));
  return prompts;
}
const createWriter = (): WriterService =>
  new WriterService(async () => createConfiguredLlm());

describe('每章分场不套同一个模板', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('大模型没拆成分场：直接按细纲写，不拿固定模板顶替，进度里标明', async () => {
    const prompts = stubLlm(false);
    const events: WriterProgressEvent[] = [];
    const result = await createWriter().generateChapterText(request, (e) => events.push(e));
    expect(result.generatedSceneBeats).toBeUndefined();
    expect(prompts.some((p) => p.includes(TEMPLATE))).toBe(false);
    expect(events.at(-1)?.stageTitle).toContain('分场没拆成');
  });

  it('AI 漏填器物栏目时保持留空，绝不塞入环境气味/光线等禁用模板句', async () => {
    const prompts = stubLlm(true, true);
    const planned = await createWriter().planChapterSceneBeats(base);
    expect(planned.sceneBeats).toHaveLength(4);
    expect(planned.sceneBeats.every((b) => b.sensoryAnchors.length === 0)).toBe(true);

    await createWriter().generateChapterText({ ...request, sceneBeats: planned.sceneBeats });
    expect(prompts.some((p) => /环境气味|光线与地面|立住.*现场感/.test(p))).toBe(false);
  });

  it('以前存下的固定模板分场会重新拆；写滥的说法同时提醒分场和正文', async () => {
    const prompts = stubLlm(true);
    const legacyTemplateBeats: ChapterSceneBeat[] = [1, 2, 3, 4].map((actNo) => ({
      actNo,
      location: '诛仙大殿',
      charactersPresent: ['林默', '玄霄子'],
      startState: '旧模板起点',
      endState: '旧模板终点',
      sensoryAnchors: [TEMPLATE_ANCHOR],
      goal: '旧模板目标',
    }));
    expect(JSON.stringify(legacyTemplateBeats)).toContain(TEMPLATE);
    const result = await createWriter().generateChapterText({ ...request, sceneBeats: legacyTemplateBeats });
    expect(result.generatedSceneBeats?.[0]?.location).toBe('灶房后门');
    expect(prompts.every((p) => p.includes('别重复自己') && p.includes('喉结滚了两下'))).toBe(true);
    expect(prompts.every((p) => p.includes('不要把样例原句搬进正文'))).toBe(true);
    expect(prompts.filter((p) => p.includes('必须原创：不照搬'))).toHaveLength(prompts.length - 1);
  });

  it('提醒内容能通过入参校验', () => {
    expect(parseChapterGenerateRequest(request)?.avoidRepeatNote).toBe(base.avoidRepeatNote);
    expect(parsePlanSceneBeatsRequest(base)?.avoidRepeatNote).toBe(base.avoidRepeatNote);
  });

  it('本书有自己的世界观和金手指时，不把参考书的卖点和节奏写进提示词', () => {
    const dna = { sourceTitles: ['参考书'], fusionTraits: ['主角在雷火馆觉醒神通骨'], pacingGuidance: ['第3章：佛怒火莲'] };
    const own = formatFusionDnaBlock({ ...dna, worldRule: '开骨看火候', goldenFinger: '旧炉补残谱' });
    expect(own).toContain('旧炉补残谱');
    expect(own).not.toMatch(/雷火馆|佛怒火莲/);
    expect(formatFusionDnaBlock(dna)).toContain('雷火馆');
  });
});
