import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import { chapterSkillCandidates, parseChapterSkillPicks } from '@shared/writerSkills';
import type { ChapterGenerateRequest, NovelProject } from '@shared/types';
import { parseChapterItem } from '../../src/main/ipc/validators/writer';
import { StorageService } from '../../src/main/services/storageService';
import { WriterService } from '../../src/main/services/writerService';
import { createConfiguredLlm, SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

const project: NovelProject = { ...DEFAULT_PROJECT, styles: ['玄幻升级'], writerSkillIds: undefined };
const request = (over: Partial<NovelProject> = {}): ChapterGenerateRequest => ({
  mode: 'expand', targetWords: 4000, autoPlanBeats: true,
  chapter: { ...SAMPLE_CHAPTER, chapterNo: 9, sceneBeats: undefined },
  project: { ...project, ...over }, characters: SAMPLE_CHARACTERS, openForeshadows: SAMPLE_FORESHADOWS,
});

/** 分场请求返回指定的技能编号，正文请求返回够长的一段；分别记下两类提示词 */
function stubLlm(skills: unknown): { plan: string[]; prose: string[] } {
  const seen = { plan: [] as string[], prose: [] as string[] };
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    const text = (JSON.parse(String(init?.body)) as { messages: { content: string }[] }).messages.map((m) => m.content).join('\n');
    const planning = text.includes('"sceneBeats"');
    (planning ? seen.plan : seen.prose).push(text);
    const content = planning
      ? JSON.stringify({ sceneBeats: [1, 2, 3, 4].map(() => ({ location: '灶房后门', goal: '讨价还价' })), skills })
      : '他推开院门，把背篓搁在石阶上，转身去井边打水。'.repeat(45);
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }));
  return seen;
}
const createWriter = (): WriterService =>
  new WriterService(async () => createConfiguredLlm());

describe('AI 按章自动选技能', () => {
  afterEach(() => vi.unstubAllGlobals());

  const candidates = chapterSkillCandidates(project, 9);
  const numberOf = (id: string): number => candidates.findIndex((m) => m.id === id) + 1;

  it('候选不限本书题材，但不含必选项、只供查看的规则、短故事和开篇技能', () => {
    const ids = candidates.map((m) => m.id);
    expect(ids).toContain('fq-reasoning');
    expect(ids).not.toContain('fq-neirong-hongxian');
    expect(ids).not.toContain('fq-quanzhi-fuli');
    expect(candidates.some((m) => m.openingOnly || m.genres.includes('短故事'))).toBe(false);
    expect(chapterSkillCandidates(project, 9, { customSkills: [], disabledBuiltinIds: ['fq-reasoning'], autoLoadInChat: true })
      .some((m) => m.id === 'fq-reasoning')).toBe(false);
  });

  it('写正文只带 AI 挑的和必选的技能，并把结果存回本章', async () => {
    const seen = stubLlm(['fq-reasoning', 'fq-power-cost', 'fq-chapter-hook'].map(numberOf));
    const result = await createWriter().generateChapterText(request());
    expect(result.skillIds).toEqual(['fq-reasoning', 'fq-power-cost', 'fq-chapter-hook']);
    expect(seen.plan[0]).toContain('把编号按重要程度填进 skills');
    const used = [...(seen.prose[0] ?? '').matchAll(/^◆(\S+)/gm)].map((m) => m[1]);
    expect(used).toHaveLength(3 + 3);
    expect(used).toContain('内容红线与审核打回');
  });

  it('AI 没认真填时退回按题材匹配，不影响写作', async () => {
    const seen = stubLlm(['乱填', 999]);
    const result = await createWriter().generateChapterText(request());
    expect(result.skillIds).toBeUndefined();
    expect([...(seen.prose[0] ?? '').matchAll(/^◆/gm)].length).toBeGreaterThan(10);
    expect(parseChapterSkillPicks([1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], candidates)).toHaveLength(8);
  });

  it('作者手动选过技能时，不让 AI 改', async () => {
    const seen = stubLlm([1, 2, 3, 4]);
    const result = await createWriter().generateChapterText(request({ writerSkillIds: ['fq-power-cost'] }));
    expect(result.skillIds).toBeUndefined();
    expect(seen.plan[0]).not.toContain('填进 skills');
  });

  it('挑好的技能能过入参校验，存盘再读还在', async () => {
    const skillIds = ['fq-reasoning', 'fq-power-cost', 'fq-chapter-hook'];
    expect(parseChapterItem({ ...SAMPLE_CHAPTER, skillIds })?.skillIds).toEqual(skillIds);
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-skill-pick-'));
    try {
      await new StorageService(dir).saveChapters([{ ...SAMPLE_CHAPTER, skillIds }]);
      expect((await new StorageService(dir).getActiveChapters())[0]?.skillIds).toEqual(skillIds);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
