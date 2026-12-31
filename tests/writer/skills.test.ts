import { describe, expect, it } from 'vitest';
import { WRITER_SKILL_MODULES, matchGenreSkills, resolveWriterSkillIds, writerSkillsForStage } from '@shared/writerSkills';
import { IDEATION_PRESET_SKILLS } from '@shared/writerSkills';
import { buildWriterSkillBlock as buildSharedSkillBlock } from '@shared/writerSkills/prompt';
import { buildWriterSkillBlock } from '../../src/main/services/writer/skillBlock';
import { CHAPTER_SYSTEM_PROMPT, buildChapterSharedContextLines } from '../../src/main/services/writer/chapterPrompt';
import { parseProjectPatch } from '../../src/main/ipc/validators/project';
import { normalizeProject } from '../../src/main/services/storage/normalizers';
import { parseChapterGenerateRequest } from '../../src/main/ipc/validators/writerGenerate';
import { parseNextChapterOutlineRequest } from '../../src/main/ipc/validators/writerPipeline';
import {
  parseChapterReviewRequest,
  parseChapterReviseRequest,
  parsePlanSceneBeatsRequest,
} from '../../src/main/ipc/validators/writerReview';
import { SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

const injectable = WRITER_SKILL_MODULES.filter((m) => m.stages.length > 0);
const mandatoryIds = WRITER_SKILL_MODULES.filter((m) => m.mandatory).map((m) => m.id);
const firstRule = (m: { readonly rules: readonly string[] }): string => m.rules[0].replace(/[。；;.\s]+$/, '');

describe('番茄作家课堂技能包', () => {
  it('数据完整：ID 唯一，进提示词的模块都有规则，来源都是作家课堂文章', () => {
    const ids = WRITER_SKILL_MODULES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(WRITER_SKILL_MODULES.some((m) => m.defaultOn)).toBe(true);
    for (const m of injectable) {
      expect(m.rules.length).toBeGreaterThan(0);
    }
    for (const m of WRITER_SKILL_MODULES) {
      for (const src of m.sources) {
        expect(src.link).toMatch(/^https:\/\/fanqienovel\.com\/writer\/zone\/article\/\d+$/);
      }
    }
  });

  it('未选择时用默认启用项；空数组只剩平台必选项；未知 ID 忽略', () => {
    const defaults = resolveWriterSkillIds({ styles: [] });
    expect(defaults).toEqual(WRITER_SKILL_MODULES.filter((m) => m.mandatory || m.defaultOn).map((m) => m.id));
    expect(resolveWriterSkillIds({ styles: [], writerSkillIds: [] })).toEqual(mandatoryIds);
    expect(resolveWriterSkillIds({ styles: [], writerSkillIds: ['不存在的技能'] })).toEqual(mandatoryIds);
  });

  it('平台必选项（开篇黄金三章、内容红线）关不掉，模块再多也先进第 1 章提示词', () => {
    expect(mandatoryIds).toEqual(expect.arrayContaining(['fq-opening-hook', 'fq-neirong-hongxian']));
    const mandatory = WRITER_SKILL_MODULES.filter((m) => m.mandatory);
    const allOff = buildWriterSkillBlock({ styles: [], writerSkillIds: [] }, 'chapter', 1);
    const allOn = buildWriterSkillBlock({ styles: ['玄幻升级'], writerSkillIds: injectable.map((m) => m.id) }, 'chapter', 1);
    for (const m of mandatory) {
      expect(allOff).toContain(firstRule(m));
      expect(allOn).toContain(firstRule(m));
    }
  });

  it('未手动选择时按融书风格标签自动加品类模块；手动选过则不再自动', () => {
    const xuanhuan = matchGenreSkills(['玄幻升级', '杀伐果断']);
    expect(xuanhuan.length).toBeGreaterThan(0);
    expect(xuanhuan.every((m) => m.genres.some((g) => '玄幻升级'.includes(g)))).toBe(true);
    // 长篇都市书不应被配上短故事模块
    expect(matchGenreSkills(['都市逆袭']).some((m) => m.genres.includes('短故事'))).toBe(false);
    // 年代、追妻长篇也能匹配到对应品类模块，不被短故事门槛挡掉
    expect(matchGenreSkills(['年代种田']).map((m) => m.id)).toContain('fq-niandai');
    expect(matchGenreSkills(['追妻火葬场']).map((m) => m.id)).toContain('fq-zhuiqi-huozang');
    const auto = resolveWriterSkillIds({ styles: ['玄幻升级'] });
    expect(auto).toEqual(expect.arrayContaining(xuanhuan.map((m) => m.id)));
    expect(resolveWriterSkillIds({ styles: ['玄幻升级'], writerSkillIds: [] })).toEqual(mandatoryIds);
  });

  it('开篇类技能只进前 3 章；额度不够时品类模块优先', () => {
    const opening = injectable.find((m) => m.openingOnly && m.stages.includes('chapter'));
    expect(opening).toBeDefined();
    if (!opening) return;
    expect(buildWriterSkillBlock({ styles: [], writerSkillIds: [opening.id] }, 'chapter', 3)).toContain(firstRule(opening));
    expect(buildWriterSkillBlock({ styles: [], writerSkillIds: [opening.id] }, 'chapter', 4)).not.toContain(firstRule(opening));

    const genre = injectable.find((m) => m.genres.length > 0 && m.stages.includes('chapter'));
    expect(genre).toBeDefined();
    if (!genre) return;
    const allChapter = injectable.filter((m) => m.stages.includes('chapter')).map((m) => m.id);
    expect(buildWriterSkillBlock({ styles: [], writerSkillIds: allChapter }, 'chapter', 10)).toContain(genre.rules[0].replace(/[。；;.\s]+$/, ''));
  });

  it('按阶段注入：审稿用自检清单，写作用规则，总长不超过上限', () => {
    const all = injectable.map((m) => m.id);
    const chapterSkill = injectable.find((m) => m.stages.includes('chapter'));
    const reviewSkill = injectable.find((m) => m.stages.includes('review') && m.checklist.length > 0);
    if (chapterSkill) {
      expect(buildWriterSkillBlock({ styles: [], writerSkillIds: [chapterSkill.id] }, 'chapter', 1)).toContain(chapterSkill.rules[0].replace(/[。；;.\s]+$/, ''));
    }
    if (reviewSkill) {
      expect(buildWriterSkillBlock({ styles: [], writerSkillIds: [reviewSkill.id] }, 'review', 1)).toContain(reviewSkill.checklist[0]);
    }
    for (const stage of ['outline', 'chapter', 'review'] as const) {
      expect(buildWriterSkillBlock({ styles: [], writerSkillIds: all }, stage, 1).length).toBeLessThanOrEqual(2000);
    }
  });

  it('正文提示词带上本书启用的技能', () => {
    const skill = injectable.find((m) => m.stages.includes('chapter'));
    if (!skill) return;
    const lines = buildChapterSharedContextLines({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: { title: '测试书', premise: '前提', goldenFinger: '金手指', styles: [], writerSkillIds: [skill.id] },
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
    });
    expect(lines.join('\n')).toContain(skill.rules[0].replace(/[。；;.\s]+$/, ''));
  });

  it('写作类 IPC 校验器都把 writerSkillIds 传给主进程', () => {
    const project = { title: '书', premise: '前提', goldenFinger: '金手指', styles: [], writerSkillIds: ['x'] };
    const base = { chapter: SAMPLE_CHAPTER, project, characters: SAMPLE_CHARACTERS, openForeshadows: SAMPLE_FORESHADOWS };
    const parsed = [
      parseChapterGenerateRequest({ ...base, mode: 'expand' }),
      parsePlanSceneBeatsRequest(base),
      parseChapterReviewRequest(base),
      parseChapterReviseRequest({ ...base, issues: [] }),
      parseNextChapterOutlineRequest({ ...base, nextChapterNo: 2, recentChapters: [SAMPLE_CHAPTER] }),
    ];
    for (const req of parsed) {
      expect(req?.project.writerSkillIds).toEqual(['x']);
    }
  });

  it('作品补丁与落盘保留技能选择（含全部关闭的空数组）', () => {
    expect(parseProjectPatch({ writerSkillIds: ['a', 'b'] })).toEqual({ writerSkillIds: ['a', 'b'] });
    expect(parseProjectPatch({ writerSkillIds: [1] })).toBeNull();
    expect(normalizeProject({ id: 'p1', writerSkillIds: [] }).writerSkillIds).toEqual([]);
    expect(normalizeProject({ id: 'p1' }).writerSkillIds).toBeUndefined();
    // 「默认」传 null：校验放行，落盘时清掉手动选择，回到自动匹配
    expect(parseProjectPatch({ writerSkillIds: null })).toEqual({ writerSkillIds: null });
    expect(normalizeProject({ id: 'p1', writerSkillIds: null }).writerSkillIds).toBeUndefined();
  });

  it('长篇节奏与追读预设默认进细纲；正文阶段只带管单章写法的三条', () => {
    const settings = { customSkills: [], disabledBuiltinIds: [], autoLoadInChat: true };
    const ids = (stage: 'outline' | 'chapter'): string[] =>
      writerSkillsForStage({ styles: ['玄幻升级'] }, stage, 6, settings).map((m) => m.id);
    expect(ids('outline')).toEqual(
      expect.arrayContaining([
        'preset-mainline-hold',
        'preset-pacing-gears',
        'preset-hook-rotate',
        'preset-small-gains',
        'preset-three-threads',
        'preset-payoff-variety',
      ]),
    );
    expect(ids('chapter')).toEqual(
      expect.arrayContaining(['preset-mainline-hold', 'preset-hook-rotate', 'preset-small-gains']),
    );
    for (const id of ['preset-pacing-gears', 'preset-three-threads', 'preset-payoff-variety']) {
      expect(ids('chapter')).not.toContain(id);
    }
  });

  it('追读预设在一本玄幻爽文的细纲和审稿提示词里：第一句完整保留，整块不超上限', () => {
    const settings = { customSkills: [], disabledBuiltinIds: [], autoLoadInChat: true };
    const project = { styles: ['玄幻升级', '杀伐果断', '底牌反杀', '搞笑', '爽文', '对话玩梗'] };
    const added = IDEATION_PRESET_SKILLS.filter((m) =>
      ['preset-hook-rotate', 'preset-small-gains', 'preset-three-threads', 'preset-payoff-variety'].includes(m.id),
    );
    expect(added).toHaveLength(4);
    const outline = buildSharedSkillBlock(project, 'outline', 112, settings);
    const review = buildSharedSkillBlock(project, 'review', 112, settings);
    expect(outline.length).toBeLessThanOrEqual(2000);
    expect(review.length).toBeLessThanOrEqual(2000);
    for (const m of added) {
      // 被压成短句就等于没说清分哪几种，所以第一句必须原样在
      expect(outline).toContain(firstRule(m));
      expect(review).toContain(m.checklist[0]);
    }
  });

  it('正文系统提示词不再要求堆感官细节，改成一个名词最多一个修饰词', () => {
    expect(CHAPTER_SYSTEM_PROMPT).not.toMatch(/感官细节|镜头级|声光气味/);
    expect(CHAPTER_SYSTEM_PROMPT).toContain('一个名词前面最多一个修饰词');
  });
});
