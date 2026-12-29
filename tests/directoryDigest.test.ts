import { describe, expect, it } from 'vitest';
import {
  buildDirectoryDeconstructFields,
  buildFullBookDirectoryDigest,
  extractChaptersFromPlainText,
  isFullBookUnlocked,
} from '../src/shared/directoryDigest';
import { buildLocalDeconstruction } from '../src/main/services/fusion/localDeconstruction';
import { buildLocalFusion, parseLlmChapterBeats } from '../src/main/services/fusion/localFusion';
import type { FanqieBookDirectoryResponse, FanqieChapterMeta } from '../src/shared/types';

function makeDirectory(totalChapters: number, freeCount: number): FanqieBookDirectoryResponse {
  const chapters: FanqieChapterMeta[] = Array.from({ length: totalChapters }, (_, idx) => {
    const order = idx + 1;
    const volumeName =
      order <= 100
        ? '第一卷：雾都诡局'
        : order <= 250
          ? '第二卷：深海禁区'
          : '第三卷：终焉神殿';
    return {
      itemId: `item-${order}`,
      order,
      title: `第${order}章 副本节点${order}`,
      volumeName,
      isFreeWebPreview: order <= freeCount,
      needPay: order > freeCount,
      readerUrl: `https://fanqienovel.com/reader/item-${order}`,
    };
  });

  return {
    bookId: 'fq-test-396',
    bookUrl: 'https://fanqienovel.com/page/fq-test-396',
    volumes: ['第一卷：雾都诡局', '第二卷：深海禁区', '第三卷：终焉神殿'],
    chapters,
    totalChapters,
    freePreviewCount: freeCount,
    latestChapterTitle: chapters[chapters.length - 1]?.title,
    source: 'live-api',
    fetchedAt: '2026-12-16T00:00:00.000Z',
  };
}

describe('directoryDigest full-book unlock & structural extraction', () => {
  it('detects full-book VIP/free unlock accurately', () => {
    expect(isFullBookUnlocked(null)).toBe(false);
    expect(isFullBookUnlocked(makeDirectory(396, 10))).toBe(false);
    expect(isFullBookUnlocked(makeDirectory(396, 396))).toBe(true);
  });

  it('extracts full 396-chapter multi-volume structure beyond the old 10-chapter cap', () => {
    const dir = makeDirectory(396, 396);
    const digest = buildFullBookDirectoryDigest({
      book: { title: '《骇夜：我在恐怖游戏里暴富》' },
      directory: dir,
      userNotes: '- #148 守墓人的相机：12张胶卷制造倒计时压迫感，反杀逻辑很紧凑',
      updateCadence: '日均约 2.0 章',
    });

    expect(digest).toContain('【全书目录架构总览】共 396 章');
    expect(digest).toContain('全本已解锁 396/396 章');
    expect(digest).toContain('第一卷：雾都诡局（第1-100章，共100章）');
    expect(digest).toContain('第二卷：深海禁区（第101-250章，共150章）');
    expect(digest).toContain('第三卷：终焉神殿（第251-396章，共146章）');
    // Opening 20 chapters included (far beyond old 10-chapter cap)
    expect(digest).toContain('20. 第20章 副本节点20');
    // Mid-book and latest chapters sampled across the entire 396-chapter arc
    expect(digest).toContain('【中后期全书脉络均匀抽样');
    expect(digest).toContain('396. 第396章 副本节点396');
    // User personal notes preserved intact
    expect(digest).toContain('【作者个人边读边拆笔记】');
    expect(digest).toContain('12张胶卷制造倒计时压迫感');
    expect(digest.length).toBeLessThanOrEqual(4800);
  });

  it('feeds full-book chapter scale and user notes into local deconstruction without distorting dialogue ratio', () => {
    const dir = makeDirectory(396, 396);
    const digest = buildFullBookDirectoryDigest({
      book: { title: '《骇夜：我在恐怖游戏里暴富》' },
      directory: dir,
      userNotes: '每20章一个规则怪谈新副本，靠反向卡Bug赚钱反杀',
    });

    const decon = buildLocalDeconstruction({
      book: {
        bookId: 'fq-test-396',
        title: '骇夜：我在恐怖游戏里暴富',
        author: '测试作者',
        category: '悬疑脑洞',
        tags: ['规则怪谈', '恐怖游戏'],
        abstract: '进入恐怖游戏后冷静破解规则反杀并暴富。',
        sampleText: digest,
      },
      useLlm: false,
    });

    expect(decon.pacingBeats[3]).toContain('396 章');
    expect(decon.tags).toContain('全书396章脉络');
    expect(decon.tags).toContain('含个人拆书笔记');
    expect(decon.comedyAndMemeTechniques[0]).toContain('个人边读边拆核心笔记提炼');
    // Directory digest without quotes should keep realistic baseline dialogue ratio (>= 40)
    expect(decon.dialogueRatio).toBeGreaterThanOrEqual(40);
    expect(decon.sourceChapterCount).toBe(396);
  });

  it('extracts multi-volume chapters from plain text novels and builds full-book single-source blueprints beyond 10 chapters', () => {
    const plainBook = [
      '第一卷 雾都初启',
      '第1章 深夜来电',
      '正文内容略',
      '第2章 守则考核',
      '正文内容略',
      '第二卷 禁区反杀',
      '第3章 地下拍卖会',
      '第4章 绝境突围',
      '第5章 幕后真相',
    ].join('\n');

    const extracted = extractChaptersFromPlainText(plainBook);
    expect(extracted.chapters).toHaveLength(5);
    expect(extracted.volumes).toEqual(['第一卷 雾都初启', '第二卷 禁区反杀']);
    expect(extracted.chapters[2]?.volumeName).toBe('第二卷 禁区反杀');

    const dir = makeDirectory(120, 120);
    const decon = buildLocalDeconstruction({
      book: {
        bookId: 'fq-test-120',
        title: '骇夜：我在恐怖游戏里暴富',
        author: '测试作者',
        category: '悬疑脑洞',
        tags: ['规则怪谈', '恐怖游戏'],
        abstract: '进入恐怖游戏后冷静破解规则反杀并暴富。',
        sourceChapterCount: dir.totalChapters,
        sourceVolumes: [...dir.volumes],
        sourceChapters: dir.chapters.map((c) => ({
          order: c.order,
          title: c.title,
          volumeName: c.volumeName,
        })),
      },
      useLlm: false,
    });

    expect(decon.sourceChapterCount).toBe(120);
    expect(decon.sourceChapters).toHaveLength(120);

    // 1. 单书「整书全章参考」模式：直接按该书全书 120 章完整排布原创分卷细纲
    const fullBp = buildLocalFusion(
      {
        sourceIds: [decon.id],
        projectTitle: '',
        premise: '',
        styles: ['悬疑暗黑'],
        weights: {
          worldBuilding: 85,
          goldenFinger: 80,
          pacingAndCoolPoints: 90,
          comedyAndMemes: 60,
        },
        useLlm: false,
        genreFocus: 'auto',
        chapterCount: 3,
        fullBookReference: true,
        referenceBookId: decon.id,
        sourceDrivenOnly: true,
      },
      [decon],
    );

    expect(fullBp.fullBookReference).toBe(true);
    expect(fullBp.referenceBookTitle).toBe(decon.title);
    expect(fullBp.totalPlannedChapters).toBe(120);
    expect(fullBp.goldenThreeChapters).toHaveLength(120);
    // 跨卷边界对齐（第 100 章属第一卷，第 101 章自动切入第二卷，且不照搬原卷名与原章名）
    expect(fullBp.goldenThreeChapters[99]?.volumeName).toContain('第一卷');
    expect(fullBp.goldenThreeChapters[100]?.volumeName).toContain('第二卷');
    expect(fullBp.goldenThreeChapters[50]?.title).not.toContain('副本节点51');
    expect(fullBp.goldenThreeChapters[50]?.referenceHint).toContain('对标参考书第 51 章');

    // 2. 自定义任意章数（45 章），突破旧版 10 章上限
    const customBp = buildLocalFusion(
      {
        sourceIds: [decon.id],
        projectTitle: '',
        premise: '',
        styles: [],
        weights: {
          worldBuilding: 75,
          goldenFinger: 75,
          pacingAndCoolPoints: 80,
          comedyAndMemes: 55,
        },
        useLlm: false,
        genreFocus: 'auto',
        chapterCount: 45,
        fullBookReference: false,
        sourceDrivenOnly: true,
      },
      [decon],
    );
    expect(customBp.goldenThreeChapters).toHaveLength(45);

    // 3. LLM 精写前 12 章后与 120 章全书底稿无损融合
    const llmFirst12 = Array.from({ length: 12 }, (_, idx) => ({
      chapterNo: idx + 1,
      title: `第${idx + 1}章：LLM精修原创标题${idx + 1}`,
      hook: `LLM钩子${idx + 1}`,
      conflict: `LLM冲突${idx + 1}`,
      payoff: `LLM爽点${idx + 1}`,
      memeLine: `“LLM台词${idx + 1}”`,
    }));
    const merged = parseLlmChapterBeats(llmFirst12, fullBp.goldenThreeChapters);
    expect(merged).toHaveLength(120);
    expect(merged[0]?.title).toBe('第1章：LLM精修原创标题1');
    expect(merged[11]?.title).toBe('第12章：LLM精修原创标题12');
    expect(merged[11]?.volumeName).toBe(fullBp.goldenThreeChapters[11]?.volumeName);
    expect(merged[11]?.referenceHint).toBe(fullBp.goldenThreeChapters[11]?.referenceHint);
    expect(merged[119]?.chapterNo).toBe(120);
  });
});

describe('buildDirectoryDeconstructFields', () => {
  it('真实目录带章节资产，离线快照目录不进拆书资产', () => {
    const book = { title: '《测试书》', sampleText: '简介' };
    const live = buildDirectoryDeconstructFields({ book, directory: makeDirectory(300, 300) });
    expect(live.sourceChapterCount).toBe(300);
    expect(live.sourceChapters).toHaveLength(300);
    const offline = buildDirectoryDeconstructFields({
      book,
      directory: { ...makeDirectory(300, 300), source: 'offline-snapshot' },
    });
    expect(offline.sourceChapterCount).toBeUndefined();
    expect(offline.sourceChapters).toBeUndefined();
    expect(buildDirectoryDeconstructFields({ book, directory: null }).sampleText).toContain('简介');
  });
});
