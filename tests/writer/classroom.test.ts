import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FUSION_WEIGHTS, DEFAULT_PROJECT } from '@shared/constants';
import { WRITER_SKILL_MODULES, resolveWriterSkillIds, writerSkillsForStage } from '@shared/writerSkills';
import { CLASSROOM_COURSES, COURSE_SNAPSHOT_DATE } from '@shared/writerSkills/courses';
import { buildWriterSkillBlock } from '@shared/writerSkills/prompt';
import { WriterService } from '../../src/main/services/writerService';
import { FusionService } from '../../src/main/services/fusionService';
import { stubAi, verdict } from '../deAi/fixtures';
import { DeAiService } from '../../src/main/services/deAiService';
import { createEmptyStoryLedger } from '../../src/main/services/writer/storyLedger';
import { parseDeAiOptions } from '../../src/main/ipc/validators/deai';
import { AI_PLAN_REPLY, SAMPLE_CHAPTER, createConfiguredLlm } from './fixtures';

describe('作家课堂目录与自动加载', () => {
  it('按官方栏目和文章 ID 核对，全部课程能回到技能，所有技能能找到来源', () => {
    expect(COURSE_SNAPSHOT_DATE).toBe('2027-01-02');
    const counts = { 平台宝典: 30, 新手专区: 69, 品类指南: 88, 写作技巧: 60, 大神专访: 69 };
    for (const [tab, count] of Object.entries(counts)) {
      expect(CLASSROOM_COURSES.filter((course) => course.tab === tab)).toHaveLength(count);
    }
    expect(CLASSROOM_COURSES).toHaveLength(316);
    expect(new Set(CLASSROOM_COURSES.map((c) => c.id)).size).toBe(CLASSROOM_COURSES.length);
    for (const course of CLASSROOM_COURSES) {
      expect(course.skillIds.length).toBeGreaterThan(0);
      for (const id of course.skillIds) {
        const skill = WRITER_SKILL_MODULES.find((m) => m.id === id);
        expect(skill?.sources.some((s) => s.link === course.link)).toBe(true);
      }
    }
    for (const skill of WRITER_SKILL_MODULES) {
      expect(skill.sources.some((s) => s.material !== '历史参考')).toBe(true);
      if (skill.stages.length) expect(resolveWriterSkillIds({ styles: [...skill.genres] })).toContain(skill.id);
    }
  });

  it('新增六篇图文均可回查，上传指南和行业数据只供查阅', () => {
    const additions = [
      ['7725408943899410494', '平台宝典', 'fq-release-order'],
      ['7724238205406412825', '新手专区', 'fq-conflict-payoff'],
      ['7722383485842751513', '新手专区', 'fq-cause-effect'],
      ['7724634594724544574', '品类指南', 'fq-duanju-adapt'],
      ['7722803218429788222', '品类指南', 'fq-short-events'],
      ['7720459643897511998', '品类指南', 'fq-short-idea'],
    ] as const;
    for (const [id, tab, skill] of additions) {
      const course = CLASSROOM_COURSES.find((c) => c.id === id);
      expect(course).toMatchObject({ tab, material: '图文', link: 'https://fanqienovel.com/writer/zone/article/' + id });
      expect(course?.skillIds).toContain(skill);
      if (skill === 'fq-release-order' || skill === 'fq-short-events') {
        for (const id of course?.skillIds ?? []) {
          expect(WRITER_SKILL_MODULES.find((m) => m.id === id)?.stages).toEqual([]);
        }
      }
    }
  });

  it('结构和冲突两课进入审稿检查，默认、手选和全选压缩后仍能检查破局与节奏', () => {
    const ids = ['fq-cause-effect', 'fq-conflict-payoff', 'fq-chapter-hook'];
    for (const writerSkillIds of [undefined, ids, WRITER_SKILL_MODULES.map((m) => m.id)]) {
      const review = buildWriterSkillBlock({ styles: ['玄幻升级'], writerSkillIds }, 'review', 6);
      expect(review).toMatch(/巧合.*空降外援/);
      expect(review).toContain('伏笔');
      expect(review).toContain('张弛');
      expect(review.length).toBeLessThanOrEqual(2000);
      if (writerSkillIds === ids) {
        expect(review).toContain('拿掉这条支线');
        expect(review).toContain('解释或求援');
        expect(review).toContain('旧悬念');
      }
    }
  });

  it('所有阶段全选也不遗漏指令，前三章规则不会泄漏，查阅资料不会进入正文', () => {
    const project = { styles: [], writerSkillIds: WRITER_SKILL_MODULES.map((m) => m.id) };
    for (const stage of ['chapter', 'outline', 'review', 'polish', 'ledger'] as const) {
      for (const n of [1, 4]) {
        const block = buildWriterSkillBlock(project, stage, n);
        const titles = block.split('\n').slice(1).map((line) => line.split(' ')[0].slice(1)).sort();
        expect(titles).toEqual(writerSkillsForStage(project, stage, n).map((m) => m.title).sort());
        expect(block.length).toBeLessThanOrEqual(2000);
        expect(block).not.toMatch(/银行卡|验证码|全勤奖|如何注册|https?:/);
        if (n > 3) expect(block).not.toContain('黄金三章');
      }
    }
  });

  it('区分题材、长短篇和手选，必选规则无法被旧书配置关闭', () => {
    const ids = (...styles: string[]): string[] => resolveWriterSkillIds({ styles });
    expect(ids('现代言情')).toContain('fq-xianyan-tiantian');
    expect(ids('现代言情')).not.toContain('fq-zhuiqi-huozang');
    expect(ids('规则怪谈')).toContain('fq-reasoning');
    expect(ids('游戏竞技')).not.toContain('fq-xuanyi-jingsong');
    expect(ids('短故事', '悬疑')).toContain('fq-short-twist');
    expect(ids('短故事', '悬疑')).not.toContain('fq-short-overseas');
    const off = { styles: ['玄幻'], writerSkillIds: [] };
    for (const stage of ['outline', 'chapter', 'review', 'polish'] as const) {
      const block = buildWriterSkillBlock(off, stage, 9);
      expect(block).toContain('原创与素材使用');
      expect(block).toContain('内容红线与审核打回');
      expect(block).not.toContain('玄幻升级');
    }
  });
});

const config = async () => createConfiguredLlm();
const deAi = new DeAiService(config);
const writer = new WriterService(config);
const project = { ...DEFAULT_PROJECT, styles: ['悬疑'] };
const base = {
  project, characters: [], openForeshadows: [],
  chapter: { ...SAMPLE_CHAPTER, chapterNo: 4, content: '他捡起断掉的钥匙。'.repeat(70) },
};

function capture(reply = base.chapter.content): string[] {
  const prompts: string[] = [];
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const req = JSON.parse(String(init.body)) as { messages: { content: string }[] };
    prompts.push(req.messages.map((m) => m.content).join('\n'));
    return Response.json({ choices: [{ message: { content: reply } }] });
  });
  return prompts;
}

describe('核对发给模型的实际请求，不访问外网', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('融书、下一章和分场按题材加载细纲技能', async () => {
    const prompts = capture(AI_PLAN_REPLY);
    await new FusionService(config).generateFusion({
      sourceIds: [], projectTitle: '钥匙', premise: '失踪案', styles: ['悬疑'], chapterCount: 3,
      genreFocus: 'suspense', weights: DEFAULT_FUSION_WEIGHTS,
    }, []);
    await writer.generateNextChapterOutline({ ...base, nextChapterNo: 4, recentChapters: [] });
    await writer.planChapterSceneBeats(base);
    expect(prompts).toHaveLength(3);
    for (const p of prompts) {
      expect(p).toContain('细纲规划');
      expect(p).toContain('推理与证据链');
      expect(p).toContain('原创与素材使用');
    }
    expect(prompts[0]).toContain('黄金三章');
    expect(prompts[1]).not.toContain('黄金三章');
    expect(prompts[1]).not.toContain('选题书名与简介');
  });

  it('四幕、自动补字、续写和长短章精修每次请求都携带与预览相同的技能', async () => {
    const prompts = capture();
    await writer.generateChapterText({ ...base, mode: 'expand', targetWords: 4000 });
    expect(prompts.length).toBeGreaterThan(4);
    const before = prompts.length;
    await writer.generateChapterText({ ...base, mode: 'continue', targetWords: 600 });
    await writer.reviseChapterByReview({ ...base, issues: [] });
    await writer.reviseChapterByReview({ ...base, chapter: { ...base.chapter, content: base.chapter.content.repeat(9) }, issues: [] });
    expect(prompts.length).toBeGreaterThanOrEqual(before + 4);
    for (const p of prompts) expect(p).toContain(buildWriterSkillBlock(project, 'chapter', 4));
  });

  it('审稿、抽取账本和去 AI 味走各自规则，改写保留手选 ID', async () => {
    const prompts = capture('{"verdict":"主线扎实","chapterSummary":"他捡起断钥匙下楼"}');
    await writer.reviewChapter(base);
    await writer.extractChapterLedger({ ...base, currentLedger: createEmptyStoryLedger() });
    const options = parseDeAiOptions({
      intensity: 'light', preserveDialogue: true, styleTags: [], writerSkillIds: ['fq-voice-truth'],
    });
    if (!options) throw new Error('选项解析失败');
    const deAiPrompts = stubAi({ detect: () => verdict(70, [{ n: 1, score: 80 }]) });
    await deAi.rewriteDeAi(base.chapter.content, options).catch(() => undefined);
    const rewritePrompt = deAiPrompts.find((p) => p.step === 'rewrite')?.prompt;
    expect(prompts[0]).toContain(buildWriterSkillBlock(project, 'review', 4));
    expect(prompts[1]).toContain(buildWriterSkillBlock(project, 'ledger', 4));
    expect(rewritePrompt).toContain('生活细节与人物声音');
    expect(rewritePrompt).not.toContain('场景动作与情绪描写');
  });
});
