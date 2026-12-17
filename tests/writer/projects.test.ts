import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FusionBlueprint } from '@shared/types';
import { StorageService } from '../../src/main/services/storageService';
import { SAMPLE_CHAPTER, SAMPLE_CHARACTERS } from './fixtures';

describe('WriterService 多项目存储与设置', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('isolates chapters, characters, and foreshadows per project across multi-project create/switch/delete', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-multi-'));
    tempDirs.push(tmpDir);
    const storage = new StorageService(tmpDir);

    const initial = await storage.loadWorkspace();
    expect(initial.projects).toHaveLength(1);
    expect(initial.chapters).toHaveLength(1);
    expect(initial.characters).toHaveLength(2);
    expect(initial.foreshadows).toHaveLength(2);

    // Cannot delete the last remaining project
    await expect(storage.deleteProject(initial.project.id)).rejects.toThrow(/至少需要保留 1 个/);

    // Create a second independent project
    const afterCreate = await storage.createProject({
      title: '《永夜公寓：我拿红笔批改了守则》',
      subtitle: '悬疑规则怪谈新作',
      styles: ['规则怪谈', '智斗'],
    });
    expect(afterCreate.projects).toHaveLength(2);
    expect(afterCreate.project.title).toBe('《永夜公寓：我拿红笔批改了守则》');
    expect(afterCreate.characters).toHaveLength(0);

    // Save project-specific chapter and character
    await storage.saveChapters([
      { ...SAMPLE_CHAPTER, id: 'susp-ch-1', title: '第1章：半夜敲门声', content: '走廊灯灭了。' },
    ]);
    await storage.saveCharacters([
      { ...SAMPLE_CHARACTERS[0], id: 'susp-char-1', name: '沈砚' },
    ]);

    // Switch back to first project and verify complete isolation
    const switchedBack = await storage.switchProject(initial.project.id);
    expect(switchedBack.project.id).toBe(initial.project.id);
    expect(switchedBack.characters.map((c) => c.name)).toContain('林默');
    expect(switchedBack.characters.map((c) => c.name)).not.toContain('沈砚');

    // Delete second project cleanly
    const afterDelete = await storage.deleteProject(afterCreate.project.id);
    expect(afterDelete.projects).toHaveLength(1);
    expect(afterDelete.project.id).toBe(initial.project.id);
  });

  it('defaults appearance to daylight light theme and persists custom theme & accent choices', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-theme-'));
    tempDirs.push(tmpDir);
    const storage = new StorageService(tmpDir);

    const defaults = await storage.getSettings();
    expect(defaults.appearance).toEqual({
      theme: 'daylight',
      accent: 'theme-default',
    });

    const saved = await storage.saveSettings({
      ...defaults,
      appearance: {
        theme: 'mint-eye',
        accent: 'violet',
      },
    });
    expect(saved.appearance).toEqual({
      theme: 'mint-eye',
      accent: 'violet',
    });

    // Reload from a fresh StorageService instance to confirm disk persistence
    const reloaded = await new StorageService(tmpDir).getSettings();
    expect(reloaded.appearance).toEqual({
      theme: 'mint-eye',
      accent: 'violet',
    });
  });

  it('completely clears old book memory on apply-current replace launch and isolates projectId-scoped saves', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-re-fusion-clean-'));
    tempDirs.push(tmpDir);
    const storage = new StorageService(tmpDir);

    // Seed Book A into active project with custom ledger event & drama episode
    const initial = await storage.loadWorkspace();
    const projectAId = initial.project.id;
    await storage.saveStoryLedger(
      {
        ...initial.storyLedger,
        currentTimeLocation: '旧书青云宗废丹房',
        styleSample: '旧书陈渊演武场样本文字',
        chapterEvents: [
          {
            chapterNo: 1,
            title: '旧书第1章',
            summary: '旧书事件记忆',
            location: '旧书地点',
            keyChanges: ['旧书变动'],
          },
        ],
      },
      projectAId,
    );
    await storage.upsertDramaEpisode({
      id: 'ep-old-book',
      projectId: projectAId,
      title: '旧书短剧',
      aspectRatio: '9:16',
      visualStyle: 'cinematic-live',
      renderEngine: 'local-storyboard',
      hookLine: '旧钩子',
      characterBible: [],
      shots: [],
      totalDurationSec: 12,
      createdAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-15T00:00:00.000Z',
    });

    // Generate & launch a completely different Book B blueprint using apply-current + replace
    const bpNew: FusionBlueprint = {
      id: 'bp-brand-new-urban',
      createdAt: '2026-12-16T01:00:00.000Z',
      mode: 'llm',
      genreApplied: 'urban',
      sourceBookIds: ['book-urban-only-1'],
      stylesApplied: ['都市商战', '爽利反转'],
      sourceDrivenOnly: true,
      sourceBookTitles: ['《首富从大学宿舍开始》'],
      recommendedTitles: [
        {
          id: 't-urban-1',
          title: '《大四退学那天，我买下了整条金融街》',
          angle: '都市商战',
          hookScore: 96,
          reason: '全新商战书名',
        },
      ],
      logline: '陆野靠信息差商业推演在大学毕业前登顶资本之巅。',
      worldRule: '全球资本市场每晚刷新次日风口与隐藏并购窗口。',
      goldenFinger: '未来行情沙盘',
      protagonistCard: '陆野，清醒克制的顶级资本操盘手。',
      dialogueStyleGuide: ['短句压迫', '数据打脸'],
      goldenThreeChapters: [
        {
          chapterNo: 1,
          title: '第1章：毕业答辩被卡，我反手买下评委公司控股权',
          hook: '陆野刚进礼堂就被恶意刁难。',
          conflict: '评委联合富二代当众逼退陆野。',
          payoff: '股权交割函当场送达，全场鸦雀无声。',
          memeLine: '“抱歉，现在我是你们董事会主席。”',
        },
      ],
      openingSample: '阶梯教室的冷气开得很足，陆野把收购协议轻轻推到了讲台边缘。',
    };
    await storage.addFusionBlueprint(bpNew);

    const replaced = await storage.launchFromBlueprint({
      blueprintId: bpNew.id,
      mode: 'apply-current',
      chapterMergeMode: 'replace',
      targetChapterWords: 4000,
    });

    // Old title, chapters, characters, foreshadows, ledger events, styleSample, and drama episodes MUST be 100% cleared
    expect(replaced.project.title).toBe('《大四退学那天，我买下了整条金融街》');
    expect(replaced.project.sourceBlueprintId).toBe(bpNew.id);
    expect(replaced.project.fusionDna?.blueprintId).toBe(bpNew.id);
    expect(replaced.project.fusionDna?.sourceBookIds).toEqual(['book-urban-only-1']);
    expect(replaced.chapters).toHaveLength(1);
    expect(replaced.chapters[0].title).toContain('毕业答辩被卡');
    expect(replaced.characters.some((c) => c.name === '陆野')).toBe(true);
    expect(replaced.characters.some((c) => c.name === '林默' || c.name === '陈渊' || c.name === '赵明轩')).toBe(false);
    expect(replaced.storyLedger.chapterEvents).toHaveLength(0);
    expect(replaced.storyLedger.styleSample).not.toContain('旧书陈渊');
    expect(replaced.dramaEpisodes).toHaveLength(0);

    // Verify projectId-scoped save cannot overwrite newly switched Project B
    const createdB = await storage.createProject({
      title: '《独立新书B》',
      styles: ['悬疑'],
    });
    expect(createdB.project.id).not.toBe(projectAId);
    // Simulate a late debounced ledger save originating from Project A after switching to Project B
    await storage.saveStoryLedger(
      { ...replaced.storyLedger, currentTimeLocation: '仅属于项目A的迟到写入' },
      projectAId,
    );
    const reloadedB = await storage.loadWorkspace();
    expect(reloadedB.project.id).toBe(createdB.project.id);
    expect(reloadedB.storyLedger.currentTimeLocation).not.toContain('项目A');
  });

});
