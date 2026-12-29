import { describe, expect, it } from 'vitest';
import { buildGeneratedChapterPatch } from '../../src/main/services/writer/generatedChapterPatch';
import type { ChapterGenerateRequest, ChapterGenerateResponse, ChapterItem, ChapterSceneBeat, WriterProjectContext } from '@shared/types';
import { SAMPLE_CHAPTER, SAMPLE_CHARACTERS } from './fixtures';

const PROJECT: WriterProjectContext = { title: '测试书', premise: '', goldenFinger: '', styles: [], writerSkillIds: [] };

const BEAT_RESULT: readonly ChapterSceneBeat[] = [{ actNo: 1, location: '生成场', charactersPresent: [], startState: '', endState: '', sensoryAnchors: [], goal: '生成的分场' }];
const BEAT_REQ: readonly ChapterSceneBeat[] = [{ actNo: 1, location: '请求场', charactersPresent: [], startState: '', endState: '', sensoryAnchors: [], goal: '请求的分场' }];
const BEAT_PREV: readonly ChapterSceneBeat[] = [{ actNo: 1, location: '旧场', charactersPresent: [], startState: '', endState: '', sensoryAnchors: [], goal: '旧分场' }];

function makeReq(overrides: Partial<ChapterGenerateRequest> = {}): ChapterGenerateRequest {
  return {
    mode: 'expand',
    chapter: { ...SAMPLE_CHAPTER, title: '  新标题  ', content: '' },
    project: PROJECT,
    characters: [...SAMPLE_CHARACTERS],
    openForeshadows: [],
    useLlm: false,
    ...overrides,
  };
}

function makeResult(overrides: Partial<ChapterGenerateResponse> = {}): ChapterGenerateResponse {
  return { text: '新生成的正文', modeUsed: 'local', addedChars: 6, ...overrides };
}

function makePrev(overrides: Partial<ChapterItem> = {}): ChapterItem {
  return { ...SAMPLE_CHAPTER, status: 'outline', content: '', ...overrides };
}

describe('buildGeneratedChapterPatch 正文拼接', () => {
  it('扩写模式直接替换为生成正文，忽略已有内容', () => {
    const req = makeReq({ mode: 'expand', chapter: { ...SAMPLE_CHAPTER, content: '旧正文' } });
    const patch = buildGeneratedChapterPatch(req, makeResult(), makePrev({ content: '旧正文' }));
    expect(patch.content).toBe('新生成的正文');
  });

  it('续写模式且已有内容时，去掉尾部空白后以空行拼接生成正文', () => {
    const req = makeReq({ mode: 'continue', chapter: { ...SAMPLE_CHAPTER, content: '已有段落。\n\n' } });
    const patch = buildGeneratedChapterPatch(req, makeResult(), makePrev({ content: '已有段落。\n\n' }));
    expect(patch.content).toBe('已有段落。\n\n新生成的正文');
  });

  it('续写模式但已有内容仅为空白时，直接使用生成正文', () => {
    const req = makeReq({ mode: 'continue', chapter: { ...SAMPLE_CHAPTER, content: '   \n ' } });
    const patch = buildGeneratedChapterPatch(req, makeResult(), makePrev());
    expect(patch.content).toBe('新生成的正文');
  });
});

describe('buildGeneratedChapterPatch 分场剧本优先级', () => {
  it('结果中的分场优先于请求与旧数据', () => {
    const req = makeReq({ sceneBeats: [...BEAT_REQ] });
    const patch = buildGeneratedChapterPatch(req, makeResult({ generatedSceneBeats: [...BEAT_RESULT] }), makePrev({ sceneBeats: [...BEAT_PREV] }));
    expect(patch.sceneBeats).toEqual(BEAT_RESULT);
  });

  it('结果无分场时回退到请求中的分场', () => {
    const req = makeReq({ sceneBeats: [...BEAT_REQ] });
    const patch = buildGeneratedChapterPatch(req, makeResult({ generatedSceneBeats: [] }), makePrev({ sceneBeats: [...BEAT_PREV] }));
    expect(patch.sceneBeats).toEqual(BEAT_REQ);
  });

  it('结果与请求都无分场时保留旧章节分场', () => {
    const req = makeReq({ sceneBeats: [] });
    const patch = buildGeneratedChapterPatch(req, makeResult(), makePrev({ sceneBeats: [...BEAT_PREV] }));
    expect(patch.sceneBeats).toEqual(BEAT_PREV);
  });

  it('三者都没有分场时不写入 sceneBeats 字段', () => {
    const req = makeReq({ sceneBeats: undefined });
    const patch = buildGeneratedChapterPatch(req, makeResult(), makePrev({ sceneBeats: undefined }));
    expect(Object.prototype.hasOwnProperty.call(patch, 'sceneBeats')).toBe(false);
  });
});

describe('buildGeneratedChapterPatch 状态与标题', () => {
  it('大纲状态的章节提升为草稿', () => {
    const patch = buildGeneratedChapterPatch(makeReq(), makeResult(), makePrev({ status: 'outline' }));
    expect(patch.status).toBe('draft');
  });

  it('草稿与定稿状态保持不变', () => {
    expect(buildGeneratedChapterPatch(makeReq(), makeResult(), makePrev({ status: 'draft' })).status).toBe('draft');
    expect(buildGeneratedChapterPatch(makeReq(), makeResult(), makePrev({ status: 'polished' })).status).toBe('polished');
  });

  it('请求标题去除首尾空白后写入', () => {
    const patch = buildGeneratedChapterPatch(makeReq(), makeResult(), makePrev({ title: '旧标题' }));
    expect(patch.title).toBe('新标题');
  });

  it('请求标题为空白时回退到旧标题', () => {
    const req = makeReq({ chapter: { ...SAMPLE_CHAPTER, title: '   ' } });
    const patch = buildGeneratedChapterPatch(req, makeResult(), makePrev({ title: '旧标题' }));
    expect(patch.title).toBe('旧标题');
  });

  it('大纲字段取自请求章节，并刷新 updatedAt 为 ISO 时间', () => {
    const patch = buildGeneratedChapterPatch(makeReq(), makeResult(), makePrev());
    expect(patch.outlineHook).toBe(SAMPLE_CHAPTER.outlineHook);
    expect(patch.outlineConflict).toBe(SAMPLE_CHAPTER.outlineConflict);
    expect(patch.outlinePayoff).toBe(SAMPLE_CHAPTER.outlinePayoff);
    expect(patch.memeLine).toBe(SAMPLE_CHAPTER.memeLine);
    expect(patch.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });
});
