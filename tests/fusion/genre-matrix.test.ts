import fs from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_FUSION_WEIGHTS,
  DEFAULT_PROJECT,
} from '@shared/constants';
import { FusionService } from '../../src/main/services/fusionService';
import { createUnconfiguredLlm } from './fixtures';

describe('FusionService', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('supports multi-genre local fusion (suspense/romance), explicit elementMapping matrix, and 5/10 chapter outlines', async () => {
    const service = new FusionService(async () => createUnconfiguredLlm());
    const sourceA = await service.deconstructBook({
      book: {
        bookId: 'susp-1',
        title: '《骇夜：我在恐怖游戏里暴富》',
        author: '作者A',
        category: '悬疑脑洞',
        tags: ['规则怪谈', '无限流', '智斗'],
        abstract: '永夜大楼诡异副本降临，主角靠逻辑拆解纸条规则反杀鬼怪。',
      },
      useLlm: false,
    });
    const sourceB = await service.deconstructBook({
      book: {
        bookId: 'susp-2',
        title: '《诡异世界全员迪化》',
        author: '作者B',
        category: '悬疑灵异',
        tags: ['迪化流', '吐槽役', '反套路'],
        abstract: '主角冷静吐槽把顶楼鬼王整到原地死机。',
      },
      useLlm: false,
    });

    const suspenseBlueprint = await service.generateFusion(
      {
        sourceIds: [sourceA.id, sourceB.id],
        projectTitle: '《永夜公寓：我拿红笔批改了诡异守则》',
        premise: '诡异副本降临，别人躲床底求活，沈砚靠规则逻辑漏洞反客为主收租。',
        styles: ['规则怪谈', '智斗', '反套路'],
        weights: DEFAULT_FUSION_WEIGHTS,
        useLlm: false,
        genreFocus: 'suspense',
        chapterCount: 10,
        elementMapping: {
          worldSourceId: sourceA.id,
          comedySourceId: sourceB.id,
        },
      },
      [sourceA, sourceB],
    );

    expect(suspenseBlueprint.genreApplied).toBe('suspense');
    expect(suspenseBlueprint.goldenThreeChapters).toHaveLength(10);
    expect(suspenseBlueprint.goldenThreeChapters[9].chapterNo).toBe(10);
    expect(suspenseBlueprint.worldRule).toContain('规则');
    expect(suspenseBlueprint.worldRule).not.toContain('护山大阵');
    expect(suspenseBlueprint.fusionMatrix).toHaveLength(4);
    expect(suspenseBlueprint.fusionMatrix?.[0].sourceTitle).toBe(sourceA.title);
    expect(suspenseBlueprint.fusionMatrix?.[3].sourceTitle).toBe(sourceB.title);

    const romanceBlueprint = await service.generateFusion(
      {
        sourceIds: [sourceB.id],
        projectTitle: '《穿成虐文女配后，我把离婚协议改成加价版》',
        premise: '现代清醒女主穿进古早虐文，手撕白莲花并让冷面大佬听见心声。',
        styles: ['穿书', '反套路', '现言脑洞'],
        weights: DEFAULT_FUSION_WEIGHTS,
        useLlm: false,
        genreFocus: 'auto',
        chapterCount: 5,
      },
      [sourceB],
    );

    expect(romanceBlueprint.genreApplied).toBe('romance');
    expect(romanceBlueprint.goldenThreeChapters).toHaveLength(5);
    expect(romanceBlueprint.openingSample).toContain('支票');
  });

  it('derives fusion titles and blueprints strictly from selected non-coder deconstructed books and arbitrary free styles', async () => {
    const service = new FusionService(async () => createUnconfiguredLlm());
    const urbanBook = await service.deconstructBook({
      book: {
        bookId: 'fq-urban-1',
        title: '大学没毕业，你怎么登上福布斯了',
        author: '与天竞自由',
        category: '都市',
        tags: ['都市', '商战', '暴富'],
        abstract: '大四学生靠超前商业直觉白手起家，还没毕业就悄悄登顶全球富豪榜。',
      },
      useLlm: false,
    });
    const gameBook = await service.deconstructBook({
      book: {
        bookId: 'fq-game-2',
        title: '这个游戏不对劲，我挖矿成神！',
        author: '道不易',
        category: '穿越',
        tags: ['穿越', '游戏', '挖矿'],
        abstract: '穿越进入异常数据化异界，主角靠隐藏挖矿职业一路刷出神级词条封神。',
      },
      useLlm: false,
    });

    // Even if project still holds default coder starter text, fusion follows selected books & custom free style
    const blueprint = await service.generateFusion(
      {
        sourceIds: [urbanBook.id, gameBook.id],
        projectTitle: DEFAULT_PROJECT.title,
        premise: DEFAULT_PROJECT.premise,
        styles: ['暗黑宿命感', '慢热群像'],
        weights: DEFAULT_FUSION_WEIGHTS,
        useLlm: false,
        genreFocus: 'auto',
        sourceDrivenOnly: true,
      },
      [urbanBook, gameBook],
    );

    expect(blueprint.genreApplied).not.toBe('coder-isekai');
    expect(blueprint.recommendedTitles.length).toBeGreaterThanOrEqual(5);

    const forbiddenCoderTerms = /程序员|屎山|提PR|报错404|源码|魔尊|敏捷开发|Root|加注释/;
    for (const idea of blueprint.recommendedTitles) {
      expect(idea.title).not.toMatch(forbiddenCoderTerms);
      expect(idea.title).not.toBe(`《${urbanBook.title}》`);
      expect(idea.title).not.toBe(`《${gameBook.title}》`);
    }
    expect(blueprint.worldRule).not.toMatch(forbiddenCoderTerms);
    expect(blueprint.protagonistCard).toContain('暗黑宿命感');

    // Replacement candidates respect avoidTitles and never leak coder terms
    const replacements = service.generateReplacementCandidates({
      premise: '',
      styles: ['治愈日常'],
      sources: [urbanBook, gameBook],
      avoidTitles: blueprint.recommendedTitles.map((t) => t.title),
      salt: 2,
      count: 4,
    });
    expect(replacements.length).toBeGreaterThan(0);
    for (const rep of replacements) {
      expect(rep.title).not.toMatch(forbiddenCoderTerms);
    }
  });

  it('never leaks source book proprietary titles (e.g. 惊鸿 / 长生万古) into fused titles in local or LLM mode', async () => {
    const localService = new FusionService(async () => createUnconfiguredLlm());
    const bookA = await localService.deconstructBook({
      book: {
        bookId: 'fq-jh-1',
        title: '《惊鸿》',
        author: '作者甲',
        category: '玄幻仙侠',
        tags: ['玄幻', '剑道', '热血'],
        abstract: '外门杂役意外觉醒剑道悟性面板，一剑斩破宗门旧规。',
      },
      useLlm: false,
    });
    const bookB = await localService.deconstructBook({
      book: {
        bookId: 'fq-cswg-2',
        title: '《长生万古》',
        author: '作者乙',
        category: '悬疑脑洞',
        tags: ['悬疑暗黑', '规则', '香火'],
        abstract: '永夜禁区降临，主角靠香火愿力逆向收割诡异法则。',
      },
      useLlm: false,
    });

    const localBp = await localService.generateFusion(
      {
        sourceIds: [bookA.id, bookB.id],
        projectTitle: DEFAULT_PROJECT.title,
        premise: DEFAULT_PROJECT.premise,
        styles: ['热血燃向', '悬疑暗黑', '搞笑'],
        weights: DEFAULT_FUSION_WEIGHTS,
        useLlm: false,
        genreFocus: 'auto',
        sourceDrivenOnly: true,
      },
      [bookA, bookB],
    );

    expect(localBp.recommendedTitles.length).toBeGreaterThanOrEqual(3);
    expect(localBp.recommendedTitles.length).toBeLessThanOrEqual(6);
    expect(localBp.sourceBookIds).toEqual([bookA.id, bookB.id]);
    expect(localBp.stylesApplied).toEqual(['热血燃向', '悬疑暗黑', '搞笑']);
    expect(localBp.sourceDrivenOnly).toBe(true);
    expect(localBp.openingSample).not.toContain('赵明轩');
    expect(localBp.goldenThreeChapters[0].title).not.toContain('废丹房杂役开局');
    for (const idea of localBp.recommendedTitles) {
      expect(idea.title).not.toContain('惊鸿');
      expect(idea.title).not.toContain('长生万古');
      expect(idea.title).not.toContain('变奏');
    }

    // Even if an LLM ignores instructions and leaks "惊鸿" in returned JSON, post-filter strips and backfills clean originals
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    recommendedTitles: [
                      { title: '《永夜禁区：我在惊鸿里反向收割法则》', angle: '泄漏样本', hookScore: 98, reason: 'leak' },
                      { title: '《长生万古：我以剑道破局》', angle: '泄漏样本2', hookScore: 97, reason: 'leak' },
                      { title: '《让你守废丹房，你反手把镇宗剑诀改满级？》', angle: '反差问句', hookScore: 96, reason: 'clean' },
                    ],
                    logline: '融合剑道悟性与禁区香火规则的原创故事。',
                    worldRule: '香火与剑意共振方可撕开永夜禁区。',
                    goldenFinger: '剑道悟性面板',
                    protagonistCard: '陈渊，冷静果决的外门杂役。',
                    dialogueStyleGuide: ['短句对白'],
                    goldenThreeChapters: [
                      { chapterNo: 1, title: '第1章：开局', hook: '钩子', conflict: '冲突', payoff: '爽点', memeLine: '金句' },
                      { chapterNo: 2, title: '第2章：升级', hook: '钩子', conflict: '冲突', payoff: '爽点', memeLine: '金句' },
                      { chapterNo: 3, title: '第3章：破局', hook: '钩子', conflict: '冲突', payoff: '爽点', memeLine: '金句' },
                    ],
                    openingSample: '废丹房里炉灰滚烫，陈渊拍掉袖口药渣抬眼望向门口来人，指尖剑意微微一震，满室药鼎同时嗡鸣起来。'.repeat(3),
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const llmService = new FusionService(async () => ({
      providerPreset: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: 'sk-test-fusion-title-guard',
      model: 'gpt-4o-mini',
      temperature: 0.7,
      timeoutMs: 15000,
    }));
    const llmBp = await llmService.generateFusion(
      {
        sourceIds: [bookA.id, bookB.id],
        projectTitle: '',
        premise: '',
        styles: ['热血燃向'],
        weights: DEFAULT_FUSION_WEIGHTS,
        useLlm: true,
        genreFocus: 'auto',
        sourceDrivenOnly: true,
      },
      [bookA, bookB],
    );

    expect(llmBp.recommendedTitles.length).toBeGreaterThan(0);
    expect(llmBp.recommendedTitles.length).toBeLessThanOrEqual(6);
    expect(llmBp.recommendedTitles.every((idea) => !/反手|废丹房|满级/.test(idea.title))).toBe(true);
    for (const idea of llmBp.recommendedTitles) {
      expect(idea.title).not.toContain('惊鸿');
      expect(idea.title).not.toContain('长生万古');
    }
  });
});
