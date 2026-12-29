import type { ChapterItem, ForeshadowItem, FusionBlueprint } from '../../../shared/types';
import { stripBlueprintSpecLabels } from './blueprintDna';
import { formatChapterTitle } from '../../../shared/chapterTitle';

export function extractForeshadowsFromBlueprint(blueprint: FusionBlueprint): ForeshadowItem[] {
  const items: ForeshadowItem[] = [];
  if (blueprint.worldRule.trim().length > 0) {
    const cleanWorldDetail = stripBlueprintSpecLabels(blueprint.worldRule).slice(0, 140);
    if (cleanWorldDetail.length > 0) {
      items.push({
        id: `fs-bp-world-${Date.now()}`,
        title: '核心法则背后隐秘',
        detail: cleanWorldDetail,
        plantedChapter: 1,
        status: 'open',
      });
    }
  }
  const ch3 = blueprint.goldenThreeChapters[2] ?? blueprint.goldenThreeChapters[blueprint.goldenThreeChapters.length - 1];
  if (ch3 && ch3.payoff.trim().length > 0) {
    items.push({
      id: `fs-bp-hook-${Date.now() + 1}`,
      title: `前卷收网引线（源自第${ch3.chapterNo}章）`,
      detail: `${ch3.conflict.trim().slice(0, 60)} → ${ch3.payoff.trim().slice(0, 80)}`,
      plantedChapter: 1,
      status: 'open',
    });
  }
  return items;
}

export function buildChaptersFromBlueprint(blueprint: FusionBlueprint, now: string): ChapterItem[] {
  const beats = blueprint.goldenThreeChapters;
  if (beats.length === 0) {
    return [
      {
        id: `ch-bp-${Date.now()}-1`,
        chapterNo: 1,
        title: '第1章：危机开局与首轮破局',
        outlineHook: blueprint.logline.slice(0, 90),
        outlineConflict: '主角初入核心局势即遭遇高位施压与生死/利益危机。',
        outlinePayoff: `主角触发「${blueprint.goldenFinger.slice(0, 45)}」完成首次反杀立威。`,
        memeLine: '“先别急着判我出局，牌才刚发到一半。”',
        // U1：第 1 章只保留细纲，正文由 AI 现写；openingSample 仅作文风参考
        content: '',
        status: 'outline',
        updatedAt: now,
      },
    ];
  }

  return beats.map((beat, index) => {
    const chNo = index + 1;
    const formattedTitle = formatChapterTitle(chNo, beat.title);
    return {
      id: `ch-bp-${Date.now()}-${chNo}-${Math.random().toString(36).slice(2, 5)}`,
      chapterNo: chNo,
      title: formattedTitle,
      ...(beat.volumeName ? { volumeName: beat.volumeName } : {}),
      outlineHook: beat.hook.trim(),
      outlineConflict: beat.conflict.trim(),
      outlinePayoff: beat.payoff.trim(),
      memeLine: beat.memeLine.trim(),
      content: '',
      status: 'outline',
      updatedAt: now,
    };
  });
}
