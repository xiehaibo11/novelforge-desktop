import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_FUSION_WEIGHTS, DEFAULT_PROJECT } from '@shared/constants';
import {
  normalizeWritingWeightConfig,
  resolveEffectiveWritingWeights,
  WRITING_WEIGHT_PRESETS,
} from '@shared/writingWeights';
import { parseProjectPatch } from '../../src/main/ipc/validators/project';
import { parseChapterGenerateRequest } from '../../src/main/ipc/validators/writerGenerate';
import { parseNextChapterOutlineRequest } from '../../src/main/ipc/validators/writerPipeline';
import { StorageService } from '../../src/main/services/storageService';
import { buildChapterSharedContextLines } from '../../src/main/services/writer/chapterPrompt';
import { buildWritingWeightDirective } from '../../src/main/services/writer/writingWeightPrompt';
import { SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

const tempDirs: string[] = [];
afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('全书分阶段动态写作权重引擎', () => {
  it('auto-stage 模式下前 15 章沿用融书设定，第 16/61/151 章起自动提世界观、降外挂防后期崩盘', () => {
    const customOpening = {
      mode: 'auto-stage' as const,
      weights: { worldBuilding: 55, goldenFinger: 95, pacingAndCoolPoints: 90, comedyAndMemes: 85 },
    };

    const ch1 = resolveEffectiveWritingWeights(1, customOpening);
    const ch15 = resolveEffectiveWritingWeights(15, customOpening);
    const ch16 = resolveEffectiveWritingWeights(16, customOpening);
    const ch80 = resolveEffectiveWritingWeights(80, customOpening);
    const ch180 = resolveEffectiveWritingWeights(180, customOpening);

    expect(ch1.stage.id).toBe('opening');
    expect(ch1.usingCustomOpening).toBe(true);
    expect(ch1.weights).toEqual(customOpening.weights);
    expect(ch15.weights).toEqual(customOpening.weights);

    expect(ch16.stage.id).toBe('mid');
    expect(ch16.weights).toEqual({ worldBuilding: 70, goldenFinger: 65, pacingAndCoolPoints: 75, comedyAndMemes: 70 });

    expect(ch80.stage.id).toBe('late');
    expect(ch80.weights.worldBuilding).toBeGreaterThan(ch16.weights.worldBuilding);
    expect(ch80.weights.goldenFinger).toBeLessThan(ch16.weights.goldenFinger);

    expect(ch180.stage.id).toBe('finale');
    expect(ch180.weights.worldBuilding).toBe(90);
    expect(ch180.weights.goldenFinger).toBe(45);
  });

  it('manual 模式严格锁定作者手动四维权重，即使写到第 120 章也不被阶段曲线覆盖', () => {
    const breather = WRITING_WEIGHT_PRESETS.find((p) => p.id === 'breather')!;
    const manual = { mode: 'manual' as const, weights: breather.weights };
    const resolved = resolveEffectiveWritingWeights(120, manual);
    expect(resolved.mode).toBe('manual');
    expect(resolved.weights).toEqual(breather.weights);

    const reviewText = buildWritingWeightDirective('review', 120, manual);
    expect(reviewText).toContain('慢档呼吸章容忍度');
    expect(reviewText).toContain('勿以“没有打脸高潮”误判扣分');
  });

  it('提示词指令随章号切换：前期禁倒设定墙，后期禁外挂降维秒杀与低级打脸套娃', () => {
    const early = buildWritingWeightDirective('chapter', 2);
    const late = buildWritingWeightDirective('chapter', 90);
    const finale = buildWritingWeightDirective('outline', 170);

    expect(early).toContain('开篇留存期');
    expect(early).toContain('严禁倒设定墙');
    expect(early).toContain('金手指（重）');

    expect(late).toContain('后期大局期');
    expect(late).toContain('大局规则、势力博弈');
    expect(late).toContain('严禁重复低级装逼打脸套娃');
    expect(late).toContain('真实代价、冷却或局限');

    expect(finale).toContain('终局收束期');
    expect(finale).toContain('严禁靠外挂降维秒杀');

    const sharedLate = buildChapterSharedContextLines({
      mode: 'expand',
      chapter: { ...SAMPLE_CHAPTER, chapterNo: 90 },
      project: { ...DEFAULT_PROJECT, styles: ['玄幻升级'] },
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
    }).join('\n');
    expect(sharedLate).toContain('当前写作阶段与四维权重重心（第 90 章 · 后期大局期');
  });

  it('IPC 校验、项目更新与蓝图立项全程保留并持久化 writingWeights', async () => {
    const manual = {
      mode: 'manual' as const,
      weights: { worldBuilding: 85, goldenFinger: 45, pacingAndCoolPoints: 70, comedyAndMemes: 55 },
    };
    expect(parseProjectPatch({ writingWeights: manual })?.writingWeights).toEqual(manual);
    expect(parseProjectPatch({ writingWeights: null })?.writingWeights).toBeNull();
    expect(normalizeWritingWeightConfig({ mode: 'manual', weights: { worldBuilding: 999, goldenFinger: 1, pacingAndCoolPoints: 50, comedyAndMemes: 60 } })?.weights).toEqual({
      worldBuilding: 100,
      goldenFinger: 10,
      pacingAndCoolPoints: 50,
      comedyAndMemes: 60,
    });

    const genReq = parseChapterGenerateRequest({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: {
        title: '测试书',
        premise: '核心前提',
        goldenFinger: '灰炉',
        styles: ['玄幻升级'],
        writingWeights: manual,
      },
      characters: [],
      openForeshadows: [],
    });
    expect(genReq?.project.writingWeights).toEqual(manual);

    const outlineReq = parseNextChapterOutlineRequest({
      nextChapterNo: 65,
      project: {
        title: '测试书',
        premise: '核心前提',
        goldenFinger: '灰炉',
        styles: ['玄幻升级'],
        writingWeights: manual,
      },
      recentChapters: [],
      characters: [],
      openForeshadows: [],
    });
    expect(outlineReq?.project.writingWeights).toEqual(manual);

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-weights-'));
    tempDirs.push(dir);
    const storage = new StorageService(dir);
    const updated = await storage.updateProject({ writingWeights: manual });
    expect(updated.writingWeights).toEqual(manual);
    const reset = await storage.updateProject({ writingWeights: null });
    expect(reset.writingWeights).toBeUndefined();

    // 默认融书权重应符合轻设定墙开篇基调
    expect(DEFAULT_FUSION_WEIGHTS).toEqual({
      worldBuilding: 45,
      goldenFinger: 85,
      pacingAndCoolPoints: 85,
      comedyAndMemes: 80,
    });
  });
});
