import fs from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_FUSION_WEIGHTS,
  DEFAULT_PROJECT,
  DEFAULT_STYLE_TAGS,
} from '@shared/constants';
import type { DeconstructedBook } from '@shared/types';
import { FusionService } from '../../src/main/services/fusionService';
import { createConfiguredLlm, createUnconfiguredLlm } from './fixtures';

describe('FusionService', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('generates a complete fusion blueprint locally and attaches warning when LLM is requested but unconfigured', async () => {
    const service = new FusionService(async () => createUnconfiguredLlm());
    const sourceA: DeconstructedBook = await service.deconstructBook({
      book: {
        bookId: 'src-a',
        title: '《开局给天道提PR》',
        author: '作者A',
        category: '玄幻脑洞',
        tags: ['程序员', '热更新', '爽文'],
        abstract: '程序员用源码热更新终端修仙打脸。',
      },
      useLlm: false,
    });
    const sourceB: DeconstructedBook = await service.deconstructBook({
      book: {
        bookId: 'src-b',
        title: '《魔尊每天都在帮我做代码评审》',
        author: '作者B',
        category: '搞笑迪化',
        tags: ['迪化流', '吐槽役', '搞笑'],
        abstract: '反派把主角随口吐槽当无上大道疯狂脑补。',
      },
      useLlm: false,
    });

    const blueprint = await service.generateFusion(
      {
        sourceIds: [sourceA.id, sourceB.id],
        projectTitle: DEFAULT_PROJECT.title,
        premise: DEFAULT_PROJECT.premise,
        styles: DEFAULT_STYLE_TAGS,
        weights: DEFAULT_FUSION_WEIGHTS,
        useLlm: true,
      },
      [sourceA, sourceB],
    );

    expect(blueprint.mode).toBe('local');
    expect(blueprint.warning).toBeTruthy();
    expect(blueprint.sourceBookTitles).toEqual([sourceA.title, sourceB.title]);
    expect(blueprint.recommendedTitles.length).toBeGreaterThanOrEqual(5);
    expect(blueprint.goldenThreeChapters).toHaveLength(3);
    expect(blueprint.goldenThreeChapters.map((c) => c.chapterNo)).toEqual([1, 2, 3]);
    expect(blueprint.openingSample.length).toBeGreaterThanOrEqual(240);
    expect(blueprint.dialogueStyleGuide.length).toBeGreaterThanOrEqual(3);
  });

  it('upgrades fusion generation to LLM mode when configured and valid JSON is returned', async () => {
    const mockedBlueprint = {
      recommendedTitles: [
        {
          title: '《穿进屎山大纲，我把天道改成了开源项目》',
          angle: '硬核开源梗',
          hookScore: 98,
          reason: '反差强烈，极客与网文读者双杀。',
        },
      ],
      logline: '程序员林默穿进自己烂尾的修仙草稿，用热更新终端把修仙界改成开源生态。',
      worldRule: '灵气即算力，功法即遗留代码，雷劫即上线压测。',
      goldenFinger: '天道源码热更新终端，支持查看注释与一键回滚。',
      protagonistCard: '林默：嘴毒务实的架构师，重度代码洁癖。',
      dialogueStyleGuide: ['三句话必出一个跨界吐槽', '动作打断反派放狠话'],
      goldenThreeChapters: [
        {
          chapterNo: 1,
          title: '第1章：穿进大殿先修死循环',
          hook: '跪在大殿被指控篡改天道',
          conflict: '护山大阵马上内存溢出炸山',
          payoff: '塞入空指针校验直接让大阵蓝屏熄火',
          memeLine: '“掌门，你这阵法居然没写退出条件？”',
        },
        {
          chapterNo: 2,
          title: '第2章：热更新救宗门顺手收技术债',
          hook: '魔道趁机突袭',
          conflict: '长老死不认账乱重启',
          payoff: '三行限流补丁把敌人反伤弹飞',
          memeLine: '“记得结五万灵石技术债，不开发票。”',
        },
        {
          chapterNo: 3,
          title: '第3章：魔尊上门惨遭定时重启',
          hook: '灭世魔尊降临',
          conflict: '全宗门腿软求饶',
          payoff: '魔剑触发周二定时重启直接黑屏，魔尊当场迪化',
          memeLine: '“三、二、一，哥们你剑蓝屏了。”',
        },
      ],
      openingSample:
        '大殿里静得连根针掉地上都听得见。林默揉了揉脖子爬起身，盯着头顶直冒黑烟的诛仙阵乐了。“掌门，你这阵法是我上周加班随手糊弄的死循环，再灌灵力整座山头就得内存溢出炸上天。”掌门玄霄子刚要拍案怒骂，半空轰地弹出红字：NullPointerException，灵石不足请尽快热更新。',
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: `\`\`\`json\n${JSON.stringify(mockedBlueprint)}\n\`\`\`` } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const service = new FusionService(async () => createConfiguredLlm());
    const result = await service.generateFusion(
      {
        sourceIds: [],
        projectTitle: DEFAULT_PROJECT.title,
        premise: DEFAULT_PROJECT.premise,
        styles: DEFAULT_STYLE_TAGS,
        weights: DEFAULT_FUSION_WEIGHTS,
        useLlm: true,
      },
      [],
    );

    expect(result.mode).toBe('llm');
    expect(result.warning).toBeUndefined();
    expect(result.recommendedTitles.length).toBeGreaterThan(0);
    expect(result.recommendedTitles.map((t) => t.title)).not.toContain(mockedBlueprint.recommendedTitles[0].title);
    expect(result.recommendedTitles.every((t) => /^《[\p{Script=Han}]{2,8}》$/u.test(t.title))).toBe(true);
    expect(result.goldenThreeChapters).toHaveLength(3);
  });
});
