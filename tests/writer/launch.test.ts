import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FusionBlueprint } from '@shared/types';
import { StorageService } from '../../src/main/services/storageService';

describe('WriterService 融书开书', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('launches a complete writing project from a fusion blueprint with characters, foreshadows, and chapters', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-launch-bp-'));
    tempDirs.push(tmpDir);
    const storage = new StorageService(tmpDir);

    const blueprint: FusionBlueprint = {
      id: 'bp-suspense-launch-1',
      createdAt: '2026-12-15T12:00:00.000Z',
      mode: 'llm',
      genreApplied: 'suspense',
      sourceBookTitles: ['《死亡游戏：开局欺诈师》', '《北派盗墓笔记》'],
      recommendedTitles: [
        {
          id: 't-1',
          title: '《诡境伪神：我靠地下古墓规律骗过死亡游戏》',
          angle: '悬疑欺诈 + 探墓破局',
          hookScore: 95,
          reason: '辨识度极高且全网唯一',
          uniqueness: {
            title: '《诡境伪神：我靠地下古墓规律骗过死亡游戏》',
            normalizedTitle: '诡境伪神我靠地下古墓规律骗过死亡游戏',
            status: 'unique',
            maxSimilarity: 0.1,
            exactMatches: [],
            similarMatches: [],
            checkedSources: [],
            checkedAt: '2026-12-15T12:00:00.000Z',
            summary: '全网唯一',
          },
        },
      ],
      logline: '沈砚卷入致命规则游戏，凭地下探墓经验伪装成幕后神明反控诡异副本。',
      worldRule: '每座诡境副本底层都遵循古墓机关与禁忌守则，只要找到规则漏洞就能逆转主客。',
      goldenFinger: '规则漏洞透视 + 伪神信仰值面板',
      protagonistCard: '沈砚，表面温和守礼的文物修复师，实则心狠手辣的顶级欺诈布局者。',
      dialogueStyleGuide: ['短句对峙', '冷幽默反转'],
      goldenThreeChapters: [
        {
          chapterNo: 1,
          title: '第1章：子夜鬼市，我给守墓灵立了新规矩',
          hook: '红灯笼亮起，沈砚刚进副本就撞上必死考题。',
          conflict: '副本裁判官宣判全员淘汰，黑影逼近。',
          payoff: '沈砚掏出伪造神谕反客为主，当场让鬼市守卫下跪。',
          memeLine: '“规则是我定的，你刚才好像漏读了第三条。”',
        },
        {
          chapterNo: 2,
          title: '第2章：青铜棺开，谁说神明不能收过路费',
          hook: '棺盖微响，第二轮淘汰倒计时启动。',
          conflict: '资深玩家试图把沈砚当替死鬼推入墓室。',
          payoff: '沈砚反手夺取青铜印玺，收获首笔巨额信仰值。',
          memeLine: '“借你人头一用，回头给你烧炷高香。”',
        },
        {
          chapterNo: 3,
          title: '第3章：真相一角，真正的神明在门外敲门',
          hook: '走廊尽头响起三长两短的诡异叩门声。',
          conflict: '副本真正的主人苏醒，企图拆穿沈砚伪装。',
          payoff: '沈砚借势签下对等契约，反把对方拉进自己的规则网。',
          memeLine: '“既然都是同行，那就按规矩分成吧。”',
        },
      ],
      openingSample: '子夜十二点，青石板街上的灯笼齐刷刷转成了惨白。沈砚抬手整了整衣领，笑得像刚来赴宴的贵客。',
    };

    await storage.addFusionBlueprint(blueprint);
    const launched = await storage.launchFromBlueprint({
      blueprintId: blueprint.id,
      mode: 'new-project',
      targetChapterWords: 4000,
    });

    expect(launched.projects.length).toBeGreaterThanOrEqual(2);
    expect(launched.project.title).toBe('《诡境伪神：我靠地下古墓规律骗过死亡游戏》');
    expect(launched.project.goldenFinger).toContain('规则漏洞透视');
    expect(launched.chapters).toHaveLength(1);
    expect(launched.chapters[0].chapterNo).toBe(1);
    expect(launched.chapters[0].volumeName).toBe('第一卷 · 初入破局');
    // U1：第 1 章只保留细纲，正文由 AI 现写，样稿不再填入
    expect(launched.chapters[0].content).toBe('');
    expect(launched.chapters[0].status).toBe('outline');
    expect(launched.project.draftText).toBe('');
    expect(launched.characters).toHaveLength(1);
    expect(launched.characters.some((c) => c.name === '沈砚' && c.role === 'protagonist')).toBe(true);
    expect(launched.characters.some((c) => c.name === '林小满' || c.name === '周先生' || c.name === '苏青禾')).toBe(false);
    expect(launched.storyLedger.worldRules.length).toBeGreaterThanOrEqual(1);
    expect(launched.foreshadows.length).toBeGreaterThanOrEqual(1);

    // 换到别的书后，书库里仍看得出蓝图已经用过，写作页才不会再提示「尚未载入」
    const other = await storage.createProject({ title: '《另一本书》' });
    expect(other.project.sourceBlueprintId).toBeUndefined();
    expect(other.projects.find((p) => p.id === launched.project.id)?.sourceBlueprintId).toBe(blueprint.id);
  });

});
