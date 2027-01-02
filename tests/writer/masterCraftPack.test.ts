import { describe, expect, it } from 'vitest';
import { DEFAULT_PROJECT, DEFAULT_SKILL_SETTINGS } from '@shared/constants';
import { IDEATION_PRESET_SKILLS, WRITER_SKILL_MODULES } from '@shared/writerSkills';
import { buildActPlan } from '../../src/main/services/writer/actPlan';
import { CHAPTER_SYSTEM_PROMPT, buildChapterSharedContextLines } from '../../src/main/services/writer/chapterPrompt';
import { buildMasterCraftBlock, MASTER_CRAFT_SKILL_ID } from '../../src/main/services/writer/masterCraftPack';
import { buildWriterSkillBlock } from '../../src/main/services/writer/skillBlock';
import { buildProjectAgentSystemPrompt } from '../../src/main/services/projectAgent/systemPrompt';
import { SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

describe('顶级爆款写作心法引擎（全链路注入与门控）', () => {
  it('前 10 章同时注入开篇控温/单点爆破/破律外挂心法与阶梯爽点，第 11 章起自动收敛避免稀释', () => {
    const ch1 = buildMasterCraftBlock('chapter', 1, ['玄幻升级']);
    const ch10 = buildMasterCraftBlock('outline', 10, ['玄幻升级']);
    const ch15 = buildMasterCraftBlock('chapter', 15, ['玄幻升级']);

    expect(ch1).toContain('单点爆破不倒设定墙');
    expect(ch1).toContain('先扬后抑');
    expect(ch1).toContain('三段式阶梯爽点');
    expect(ch10).toContain('自主破律且有量化刻度');

    expect(ch15).not.toContain('单点爆破不倒设定墙');
    expect(ch15).toContain('三段式阶梯爽点');
    expect(ch15).toContain('情绪彻底镜头化');
  });

  it('非升级爽文题材不强塞三段式打脸与外挂刻度；关闭预设技能开关后全链路真正停用', () => {
    const mystery = buildMasterCraftBlock('chapter', 1, ['悬疑推理', '刑侦']);
    expect(mystery).toContain('单点爆破不倒设定墙');
    expect(mystery).toContain('情绪彻底镜头化');
    expect(mystery).not.toContain('三段式阶梯爽点');
    expect(mystery).not.toContain('外挂自主破律');

    const disabled = { ...DEFAULT_SKILL_SETTINGS, disabledBuiltinIds: [MASTER_CRAFT_SKILL_ID] };
    expect(buildMasterCraftBlock('chapter', 1, ['玄幻升级'], disabled)).toBe('');
    expect(buildMasterCraftBlock('review', 2, ['玄幻升级'], disabled)).toBe('');

    const agentDisabled = buildProjectAgentSystemPrompt({
      project: DEFAULT_PROJECT,
      creationMode: 'original',
      derivativeSubMode: 'fusion-remix',
      referenceBooks: [],
      referenceSnippet: '',
      loadedSkills: [],
      allowToolCalls: true,
      skillSettings: disabled,
    });
    expect(agentDisabled).not.toContain('顶级爆款开篇与长线爽感心法');
  });

  it('审稿阶段按章号与题材提供爆款终审标尺', () => {
    const openingReview = buildMasterCraftBlock('review', 2, ['玄幻升级']);
    const laterReview = buildMasterCraftBlock('review', 25, ['玄幻升级']);
    const sliceOfLife = buildMasterCraftBlock('review', 25, ['日常治愈']);
    expect(openingReview).toContain('前 10 章黄金留存期');
    expect(openingReview).toContain('设定墙');
    expect(laterReview).not.toContain('前 10 章黄金留存期');
    expect(laterReview).toContain('对照组标尺');
    expect(sliceOfLife).not.toContain('对照组标尺');
  });

  it('正文上下文、四幕计划与立项总编系统提示词均已自动带入爆款写作手法且不重复注入技能预算', () => {
    const req = {
      mode: 'expand' as const,
      chapter: { ...SAMPLE_CHAPTER, chapterNo: 1 },
      project: { ...DEFAULT_PROJECT, styles: ['玄幻升级', '杀伐果断'] },
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
    };
    const shared = buildChapterSharedContextLines(req).join('\n');
    expect(shared).toContain('单点爆破不倒设定墙');
    expect(shared).toContain('三段式阶梯爽点');

    const acts = buildActPlan(req, 4000);
    expect(acts[0].instruction).toContain('情绪温差');
    expect(acts[2].instruction).toContain('日常/呼吸期/查案/感情推进');
    expect(acts[0].instruction).not.toContain('攥拳渗血');

    const agentPrompt = buildProjectAgentSystemPrompt({
      project: DEFAULT_PROJECT,
      creationMode: 'original',
      derivativeSubMode: 'fusion-remix',
      referenceBooks: [],
      referenceSnippet: '',
      loadedSkills: [],
      allowToolCalls: true,
    });
    expect(agentPrompt).toContain('顶级爆款开篇与长线爽感心法');
    expect(agentPrompt).toContain('先扬后抑');

    const skillBlock = buildWriterSkillBlock(
      { styles: ['玄幻升级'] },
      'chapter',
      1,
      DEFAULT_SKILL_SETTINGS,
    );
    expect(skillBlock).not.toContain('顶级爆款开篇与阶梯爽感心法');
  });

  it('立项预设技能库保留顶级爆款心法开关，stages 留空防双重注入且不混入官方课堂目录', () => {
    const preset = IDEATION_PRESET_SKILLS.find((s) => s.id === MASTER_CRAFT_SKILL_ID);
    expect(preset).toBeDefined();
    expect(preset?.stages).toEqual([]);
    expect(WRITER_SKILL_MODULES.some((s) => s.id === MASTER_CRAFT_SKILL_ID)).toBe(false);
  });

  it('第 1 章收紧暖场与核心变故字数线、首章第 4 幕小爽点/动态断章钩以及角色圣经年龄硬一致约束', () => {
    const reqCh1 = {
      mode: 'expand' as const,
      chapter: { ...SAMPLE_CHAPTER, chapterNo: 1 },
      project: { ...DEFAULT_PROJECT, styles: ['玄幻升级'] },
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
    };
    const acts = buildActPlan(reqCh1, 4000);
    expect(acts[0].instruction).toContain('200–350');
    expect(acts[0].instruction).toContain('450–550');
    expect(acts[0].instruction).toContain('角色圣经');
    expect(acts[0].instruction).toContain('冲突年龄');
    expect(acts[3].instruction).toContain('金手指/底牌小爽点');
    expect(acts[3].instruction).toContain('动态感官/事件悬念钩');
    expect(acts[3].instruction).not.toContain('搬板凳');
    expect(acts[3].instruction).not.toContain('没摸清');

    expect(CHAPTER_SYSTEM_PROMPT).toContain('200–350');
    expect(CHAPTER_SYSTEM_PROMPT).toContain('450–550');
    expect(CHAPTER_SYSTEM_PROMPT).toContain('冲突年龄');
    expect(CHAPTER_SYSTEM_PROMPT).not.toContain('搬板凳');
    expect(CHAPTER_SYSTEM_PROMPT).not.toContain('没摸清');

    const ch1Master = buildMasterCraftBlock('chapter', 1, ['玄幻升级']);
    expect(ch1Master).toContain('200–350');
    expect(ch1Master).toContain('450–550');
    expect(ch1Master).toContain('金手指/底牌小爽点');
    expect(ch1Master).toContain('动态感官/事件悬念钩');
    expect(ch1Master).not.toContain('搬板凳');
    expect(ch1Master).not.toContain('没摸清');
  });

  it('第 2 章与第 8 章精准门控不串入第 1 章红线，三幕模式 ratio 之和精确等于 1', () => {
    const reqCh2 = {
      mode: 'expand' as const,
      chapter: { ...SAMPLE_CHAPTER, chapterNo: 2 },
      project: { ...DEFAULT_PROJECT, styles: ['玄幻升级'] },
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
    };
    const ch2Acts = buildActPlan(reqCh2, 4000);
    expect(ch2Acts.every((a) => !a.instruction.includes('第 1 章开篇前提硬要求'))).toBe(true);
    expect(ch2Acts.every((a) => !a.instruction.includes('第 1 章收尾硬底线'))).toBe(true);
    expect(ch2Acts.every((a) => !a.instruction.includes('200–350'))).toBe(true);

    const threeActs = buildActPlan(reqCh2, 2500);
    expect(threeActs).toHaveLength(3);
    const ratioSum = threeActs.reduce((sum, a) => sum + a.ratio, 0);
    expect(ratioSum).toBeCloseTo(1, 10);
    expect(threeActs[0].ratio).toBe(0.34);

    const ch8Write = buildMasterCraftBlock('chapter', 8, ['玄幻升级']);
    const ch8Review = buildMasterCraftBlock('review', 8, ['玄幻升级']);
    for (const block of [ch8Write, ch8Review]) {
      expect(block).not.toContain('200–350');
      expect(block).not.toContain('450–550');
      expect(block).not.toContain('首章小爽点');
      expect(block).not.toContain('消极表态不会使用外挂');
    }
    expect(ch8Write).toContain('自主破律且有量化刻度');
  });
});
