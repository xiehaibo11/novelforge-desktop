import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_FUSION_WEIGHTS,
  DEFAULT_PROJECT,
  DEFAULT_SETTINGS,
  DEFAULT_STYLE_TAGS,
} from '@shared/constants';
import type { DeconstructedBook, LlmConfig } from '@shared/types';
import { FusionService } from '../src/main/services/fusionService';
import { extractJsonFromLlmResponse } from '../src/main/services/llmClient';
import { StorageService } from '../src/main/services/storageService';
import type { SecretCipher } from '../src/main/services/storageService';

function createUnconfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: '',
  };
}

function createConfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: 'sk-test-secret-key-9999',
    baseUrl: 'https://api.example.com/v1',
    model: 'deepseek-chat',
    timeoutMs: 5000,
  };
}

describe('FusionService', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('generates 6-8 punchy coder-isekai titles locally with hook scores and reasons', async () => {
    const service = new FusionService(async () => createUnconfiguredLlm());
    const ideas = await service.generateTitles({
      premise: DEFAULT_PROJECT.premise,
      styles: DEFAULT_STYLE_TAGS,
      keywords: ['热更新', '天道PR', '屎山代码'],
      count: 8,
      useLlm: false,
    });

    expect(ideas).toHaveLength(8);
    expect(ideas[0].hookScore).toBeGreaterThanOrEqual(ideas[ideas.length - 1].hookScore);
    expect(ideas.every((item) => item.title.length > 6 && item.reason.length > 6)).toBe(true);
  });

  it('deconstructs a web novel locally with 4 pacing beats and bounded metrics', async () => {
    const service = new FusionService(async () => createUnconfiguredLlm());
    const result = await service.deconstructBook({
      book: {
        bookId: 'fq-test-001',
        title: '《让你写网文，没让你拿代码重构修仙界》',
        author: '键盘侠客',
        category: '玄幻脑洞',
        tags: ['程序员', '穿书', '搞笑'],
        abstract:
          '程序员穿进自己烂尾的修仙草稿，发现护山大阵是死循环，反手给天道提交热更新补丁，把高傲魔尊整到当场迪化。',
        sampleText:
          '“掌门，你这阵法内存泄漏了！”林默拍掉袖口灰尘，指着冒黑烟的阵盘乐了，“再跑两秒天道就得把你们宗门进程直接Kill掉！”',
      },
      useLlm: false,
    });

    expect(result.mode).toBe('local');
    expect(result.bookId).toBe('fq-test-001');
    expect(result.pacingBeats).toHaveLength(4);
    expect(result.comedyAndMemeTechniques.length).toBeGreaterThanOrEqual(3);
    expect(result.coreHook.length).toBeGreaterThan(20);
    expect(result.goldenFingerPattern.length).toBeGreaterThan(15);
    expect(result.dialogueRatio).toBeGreaterThanOrEqual(18);
    expect(result.dialogueRatio).toBeLessThanOrEqual(78);
    expect(result.conflictDensity).toBeGreaterThanOrEqual(48);
    expect(result.conflictDensity).toBeLessThanOrEqual(96);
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
    expect(result.recommendedTitles[0].title).toBe('《穿进屎山大纲，我把天道改成了开源项目》');
    expect(result.goldenThreeChapters).toHaveLength(3);
  });

  it('auto-seeds workspace defaults and 2 starter benchmark cards in StorageService with atomic schemaVersion writes', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-storage-'));
    tempDirs.push(tmpDir);

    const storage = new StorageService(tmpDir);
    const workspace = await storage.loadWorkspace();

    expect(workspace.dataDir).toBe(path.resolve(tmpDir));
    expect(workspace.project.title).toBe(DEFAULT_PROJECT.title);
    expect(workspace.deconstructedBooks).toHaveLength(2);
    expect(workspace.settings.fanqie.enableOfflineFallback).toBe(true);

    const rawProject = JSON.parse(await fs.readFile(path.join(tmpDir, 'project.json'), 'utf8')) as {
      schemaVersion: number;
    };
    expect(rawProject.schemaVersion).toBe(1);

    const updated = await storage.updateProject({ title: '《热更新修仙实录》' });
    expect(updated.title).toBe('《热更新修仙实录》');

    const afterRemove = await storage.removeDeconstructedBook(workspace.deconstructedBooks[0].id);
    expect(afterRemove).toHaveLength(1);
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

  it('encrypts API keys via SecretCipher in StorageService, migrates legacy plaintext, and handles bracketed prefixes in extractJsonFromLlmResponse', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-cipher-'));
    tempDirs.push(tmpDir);

    const mockCipher: SecretCipher = {
      isAvailable: () => true,
      encrypt: (plain) => Buffer.from(`enc:${plain}`, 'utf8').toString('base64'),
      decrypt: (cipher) => Buffer.from(cipher, 'base64').toString('utf8').replace(/^enc:/, ''),
    };

    // 1. Encrypt on save and decrypt on read
    const storage = new StorageService(tmpDir, mockCipher);
    await storage.saveSettings({
      ...DEFAULT_SETTINGS,
      llm: { ...DEFAULT_SETTINGS.llm, apiKey: 'sk-top-secret-8888' },
    });

    const rawDiskText = await fs.readFile(path.join(tmpDir, 'settings.json'), 'utf8');
    expect(rawDiskText).not.toContain('sk-top-secret-8888');
    expect(rawDiskText).toContain('apiKeyEncrypted');

    const reloaded = await storage.getSettings();
    expect(reloaded.llm.apiKey).toBe('sk-top-secret-8888');

    // 2. Legacy plaintext migration on read
    const legacyDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-legacy-'));
    tempDirs.push(legacyDir);
    await fs.writeFile(
      path.join(legacyDir, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        data: {
          ...DEFAULT_SETTINGS,
          llm: { ...DEFAULT_SETTINGS.llm, apiKey: 'sk-legacy-plain-1234' },
        },
      }),
      'utf8',
    );
    const migratedStorage = new StorageService(legacyDir, mockCipher);
    const migratedSettings = await migratedStorage.getSettings();
    expect(migratedSettings.llm.apiKey).toBe('sk-legacy-plain-1234');
    const migratedDisk = await fs.readFile(path.join(legacyDir, 'settings.json'), 'utf8');
    expect(migratedDisk).not.toContain('sk-legacy-plain-1234');
    expect(migratedDisk).toContain('apiKeyEncrypted');

    // 3. LLM JSON extraction with leading [note] before JSON object
    const extracted = extractJsonFromLlmResponse('[提示] 以下是结果：{"ok": true, "title": "测试"}');
    expect(extracted).toEqual({ ok: true, title: '测试' });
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
});
