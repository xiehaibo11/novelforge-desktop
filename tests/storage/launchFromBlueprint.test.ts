import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { FusionBlueprint } from '@shared/types';
import { StorageService } from '../../src/main/services/storageService';

function makeBlueprint(id: string): FusionBlueprint {
  return {
    id,
    createdAt: '2026-12-15T12:00:00.000Z',
    mode: 'local',
    sourceBookTitles: ['《不存在的参考书》'],
    recommendedTitles: [
      {
        id: `${id}-t1`,
        title: '《新书立项测试》',
        angle: '测试角度',
        hookScore: 90,
        reason: '测试',
      },
    ],
    logline: '主角在测试世界中逆袭。',
    worldRule: '每个副本都遵循固定规则。',
    goldenFinger: '规则透视',
    protagonistCard: '测试主角，冷静果断。',
    dialogueStyleGuide: ['短句对峙'],
    goldenThreeChapters: [
      { chapterNo: 1, title: '开局危机', hook: '钩子一', conflict: '冲突一', payoff: '爽点一', memeLine: '台词一' },
      { chapterNo: 2, title: '第二轮', hook: '钩子二', conflict: '冲突二', payoff: '爽点二', memeLine: '台词二' },
      { chapterNo: 3, title: '真相', hook: '钩子三', conflict: '冲突三', payoff: '爽点三', memeLine: '台词三' },
    ],
    openingSample: '子夜十二点，灯笼齐刷刷转成了惨白，沈砚整了整衣领。',
  };
}

describe('launchFromBlueprint 样稿与覆盖保护', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  async function newDir(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-launch-'));
    tempDirs.push(dir);
    return dir;
  }

  it('旧蓝图查看时显示剧情短名，原记录保持不变，立项仍尊重作者手填名', async () => {
    const dir = await newDir();
    const storage = new StorageService(dir);
    const bp = makeBlueprint('historical');
    bp.logline = '海边的守塔人独自守护灯塔。';
    bp.recommendedTitles[0].id = 'title-llm-123-1';
    bp.recommendedTitles[0].title = '开局继承破灯塔，反手逆袭成首富';
    await storage.addFusionBlueprint(bp);
    const historyFile = path.join(dir, 'fusion-history.json');
    const initial = await fs.readFile(historyFile, 'utf8');
    const view = await storage.loadWorkspace();
    expect(view.fusionHistory[0].recommendedTitles[0].title).toBe('《守灯人》');
    expect(await fs.readFile(historyFile, 'utf8')).toBe(initial);
    const created = await storage.launchFromBlueprint({
      blueprintId: bp.id, mode: 'new-project', chosenTitle: '十月来信',
    });
    expect(created.project.title).toBe('《十月来信》');
    expect(await fs.readFile(historyFile, 'utf8')).toBe(initial);
  });

  it('U1：新开书第 1 章只保留细纲，不填入融书样稿，文风样稿仍保留在 storyLedger', async () => {
    const storage = new StorageService(await newDir());
    await storage.addFusionBlueprint(makeBlueprint('bp-u1'));
    const ws = await storage.launchFromBlueprint({ blueprintId: 'bp-u1', mode: 'new-project' });

    expect(ws.project.draftText).toBe('');
    expect(ws.chapters).toHaveLength(1);
    expect(ws.chapters[0].chapterNo).toBe(1);
    expect(ws.chapters.every((c) => c.content === '')).toBe(true);
    expect(ws.chapters[0].status).toBe('outline');
    expect(ws.storyLedger.styleSample).toContain('沈砚整了整衣领');
  });

  it('U1：apply-current 的 replace 模式同样只建第 1 章不填样稿，细纲全部为 outline', async () => {
    const storage = new StorageService(await newDir());
    await storage.addFusionBlueprint(makeBlueprint('bp-u1-replace'));
    const ws = await storage.launchFromBlueprint({
      blueprintId: 'bp-u1-replace',
      mode: 'apply-current',
      chapterMergeMode: 'replace',
    });
    expect(ws.project.draftText).toBe('');
    expect(ws.chapters).toHaveLength(1);
    expect(ws.chapters[0].chapterNo).toBe(1);
    expect(ws.chapters.every((c) => c.content === '' && c.status === 'outline')).toBe(true);
  });

  it('A3：replace 覆盖前把旧 assets 写成可恢复的备份文件', async () => {
    const dir = await newDir();
    const storage = new StorageService(dir);
    await storage.addFusionBlueprint(makeBlueprint('bp-a3'));
    const before = await storage.createProject({ title: '《旧书》' });
    await storage.saveChapters([
      { id: 'old-ch-1', chapterNo: 1, title: '旧第一章', outlineHook: '', outlineConflict: '', outlinePayoff: '', memeLine: '', content: '旧正文内容', status: 'draft', updatedAt: '2026-01-01T00:00:00.000Z' },
    ]);

    await storage.launchFromBlueprint({ blueprintId: 'bp-a3', mode: 'apply-current', chapterMergeMode: 'replace' });

    const names = (await fs.readdir(dir)).filter((n) =>
      new RegExp(`^project-assets-${before.project.id}\\.json\\.bak\\..+\\.json$`).test(n),
    );
    expect(names).toHaveLength(1);
    const backup = JSON.parse(await fs.readFile(path.join(dir, names[0]), 'utf8')) as {
      data: { chapters: Array<{ content: string }> };
    };
    expect(backup.data.chapters.some((c) => c.content === '旧正文内容')).toBe(true);
  });

  it('A9：append 保留当前书的前提与样稿，无新来源时清空旧 sourceBookIds', async () => {
    const storage = new StorageService(await newDir());
    await storage.createProject({ title: '《旧书》', premise: '旧前提', subtitle: '' });
    await storage.updateProject({ draftText: '旧样稿正文', sourceBookIds: ['src-old-1'] });
    await storage.addFusionBlueprint(makeBlueprint('bp-a9'));

    const ws = await storage.launchFromBlueprint({
      blueprintId: 'bp-a9',
      mode: 'apply-current',
      chapterMergeMode: 'append',
    });

    expect(ws.project.premise).toBe('旧前提');
    expect(ws.project.draftText).toBe('旧样稿正文');
    expect(ws.project.sourceBookIds ?? []).toEqual([]);
  });
});
