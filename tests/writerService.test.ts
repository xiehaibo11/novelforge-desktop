import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT, DEFAULT_SAMPLE_DRAFT, DEFAULT_SETTINGS } from '@shared/constants';
import type { ChapterItem, CharacterCard, ForeshadowItem, LlmConfig } from '@shared/types';
import { DeAiService } from '../src/main/services/deAiService';
import { StorageService } from '../src/main/services/storageService';
import { WriterService } from '../src/main/services/writerService';

function createUnconfiguredLlm(): LlmConfig {
  return { ...DEFAULT_SETTINGS.llm, apiKey: '' };
}

function createConfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: 'sk-writer-test-9999',
    baseUrl: 'https://api.example.com/v1',
    model: 'deepseek-chat',
    timeoutMs: 5000,
  };
}

const SAMPLE_CHAPTER: ChapterItem = {
  id: 'ch-test-1',
  chapterNo: 1,
  title: '第1章：开局直面死循环大阵',
  outlineHook: '林默一睁眼正跪在诛仙大殿，四周杀机四伏。',
  outlineConflict: '掌门玄霄子强行催动护山大阵准备当场炼化他。',
  outlinePayoff: '林默塞入半块缺角灵石触发空指针校验，大阵瞬间蓝屏熄火。',
  memeLine: '“掌门，你这阵法居然没写退出条件？”',
  content: '',
  status: 'outline',
  updatedAt: '2026-12-15T00:00:00.000Z',
};

const SAMPLE_CHARACTERS: CharacterCard[] = [
  {
    id: 'c-1',
    name: '林默',
    role: 'protagonist',
    archetype: '毒舌架构师',
    traits: ['冷静', '护短'],
    catchphrase: '“上线前谁批的？”',
    currentState: '大殿受审',
    notes: '',
  },
  {
    id: 'c-2',
    name: '玄霄子',
    role: 'antagonist',
    archetype: '迪化掌门',
    traits: ['爱面子'],
    catchphrase: '“狂徒休得放肆！”',
    currentState: '催动阵法',
    notes: '',
  },
];

const SAMPLE_FORESHADOWS: ForeshadowItem[] = [
  {
    id: 'f-1',
    title: '周二定时重启后门',
    detail: '魔尊本命魔剑周二午时自动黑屏',
    plantedChapter: 1,
    status: 'open',
  },
];

describe('WriterService & Multi-Project Storage', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('expands a chapter outline locally weaving character cards and open foreshadows, and supports all 4 continuation directions', async () => {
    const deAi = new DeAiService(async () => createUnconfiguredLlm());
    const writer = new WriterService(async () => createUnconfiguredLlm(), deAi);

    const expanded = await writer.generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      useLlm: false,
    });

    expect(expanded.modeUsed).toBe('local');
    expect(expanded.addedChars).toBeGreaterThan(200);
    expect(expanded.text).toContain('林默');
    expect(expanded.text).toContain('玄霄子');
    expect(expanded.text).toContain('周二定时重启后门');

    for (const direction of ['conflict', 'comedy', 'cliffhanger', 'twist'] as const) {
      const cont = await writer.generateChapterText({
        mode: 'continue',
        direction,
        chapter: { ...SAMPLE_CHAPTER, content: expanded.text },
        project: DEFAULT_PROJECT,
        characters: SAMPLE_CHARACTERS,
        openForeshadows: SAMPLE_FORESHADOWS,
        useLlm: false,
      });
      expect(cont.modeUsed).toBe('local');
      expect(cont.addedChars).toBeGreaterThan(80);
    }
  });

  it('uses LLM mode when configured and falls back cleanly when unconfigured', async () => {
    const deAi = new DeAiService(async () => createUnconfiguredLlm());
    const unconfiguredWriter = new WriterService(async () => createUnconfiguredLlm(), deAi);
    const fallback = await unconfiguredWriter.generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      useLlm: true,
    });
    expect(fallback.modeUsed).toBe('local');
    expect(fallback.warning).toBeTruthy();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    '大殿石砖冰冷。林默拍了拍膝盖起身，抬手指着头顶冒黑烟的剑阵乐了：“掌门，你这阵法再跑两秒就内存溢出了。”玄霄子刚想拍案怒骂，阵盘啪地弹出红字告警，满殿修士瞬间鸦雀无声。',
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    const llmWriter = new WriterService(async () => createConfiguredLlm(), deAi);
    const llmOut = await llmWriter.generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      useLlm: true,
    });
    expect(llmOut.modeUsed).toBe('llm');
    expect(llmOut.text).toContain('内存溢出');
  });

  it('scans whole-book chapter AI health accurately across empty, AI-heavy, and clean chapters', () => {
    const deAi = new DeAiService(async () => createUnconfiguredLlm());
    const writer = new WriterService(async () => createUnconfiguredLlm(), deAi);

    const chapters: ChapterItem[] = [
      { ...SAMPLE_CHAPTER, id: 'c1', chapterNo: 1, title: '第1章：空章', content: '' },
      { ...SAMPLE_CHAPTER, id: 'c2', chapterNo: 2, title: '第2章：AI重灾章', content: DEFAULT_SAMPLE_DRAFT },
      {
        ...SAMPLE_CHAPTER,
        id: 'c3',
        chapterNo: 3,
        title: '第3章：网感顺滑章',
        content:
          '大殿静得连根针掉地上都听得见。林默揉着脖子起身，拍掉裤腿灰尘乐了：“掌门，先别拍桌子，你这阵法是我熬夜糊弄的，压根没写退出条件。”玄霄子胡子一翘，阵盘啪地炸出一片蓝火花。',
      },
    ];

    const report = writer.scanBookAiHealth(chapters);
    expect(report).toHaveLength(3);
    expect(report[0].charCount).toBe(0);
    expect(report[1].riskLevel).toBe('high');
    expect(report[1].overallScore).toBeGreaterThanOrEqual(65);
    expect(report[2].riskLevel).toBe('low');
    expect(report[2].overallScore).toBeLessThan(35);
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
});
