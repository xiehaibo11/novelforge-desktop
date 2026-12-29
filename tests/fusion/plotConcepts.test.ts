import { describe, expect, it } from 'vitest';
import { orderTitleIdeas } from '@shared/bookTitle';
import type { FusionBlueprint, TitleUniquenessReport } from '@shared/types';
import { buildPlotTitles } from '../../src/main/services/fusion/titleIdeas';
import { withShortNames } from '../../src/main/services/fusion/legacyTitles';

const base: FusionBlueprint = {
  id: 'bp-demo', createdAt: '', mode: 'llm', sourceBookTitles: ['神通者'],
  logline: '玄烬界的赤铁堂杂役陈野把药渣与雾煞提纯，逐步修补受损的道脊。',
  worldRule: '灰潮之夜，雾煞攻城。', goldenFinger: '【万象熔炉图鉴】提纯雾煞以重铸道脊。',
  protagonistCard: '陈野', dialogueStyleGuide: [], openingSample: '',
  goldenThreeChapters: [{ chapterNo: 1, title: '买糖', hook: '药铺卖糖', conflict: '毒糖', payoff: '【白玉糖丸】', memeLine: '' }],
  recommendedTitles: ['开局接手破武堂，靠卖猛药成巨擘', '别人练武我称霸', '灰雾降临百族哭，唯我提刀刷满级'].map((title, i) => ({
    id: 'title-llm-123-' + i, title, reason: '高点击', angle: '营销', hookScore: 99,
    uniqueness: { title, normalizedTitle: title, status: 'unique', maxSimilarity: 0, checkedSources: [],
      exactMatches: [], similarMatches: [], checkedAt: '', summary: '旧名通过' },
  })),
};

describe('以人物和主线命名', () => {
  it('按动作与对象提炼职业，优先于只在一章出现的道具', () => {
    const names = buildPlotTitles(base, { sources: base.sourceBookTitles, proposals: ['白玉糖丸'] });
    expect(names.slice(0, 3).map((t) => t.title)).toContain('《炼煞人》');
    expect(names.find((t) => t.title === '《炼煞人》')?.reason).toContain('提纯雾煞');
    expect(names[0].title).not.toBe('《白玉糖丸》');
  });

  it('不把书名、反派或否定句当作主角本事，也不跨句拼词', () => {
    const name = (logline: string) => buildPlotTitles({ ...base, logline, goldenFinger: '' }, { sources: [] }).map(t => t.title);
    expect(name('她替客人修补破碎的梦境。')).toContain('《补梦人》');
    for (const line of ['《修补梦境》', '反派修补梦境。', '无法修补梦境。', '他负责修补渔网。梦境很长。']) {
      expect(name(line)).not.toContain('《补梦人》');
    }
  });

  it('历史长候选自动换成短建议，沿用 ID，丢弃旧查重且不改原始蓝图', () => {
    const before = JSON.stringify(base);
    const view = withShortNames(base);
    expect(view.recommendedTitles.map(t => t.id)).toEqual(base.recommendedTitles.map(t => t.id));
    expect(view.recommendedTitles.every(t => !t.uniqueness)).toBe(true);
    expect(view.recommendedTitles.map(t => t.title)).toContain('《炼煞人》');
    expect(JSON.stringify(base)).toBe(before);
    expect(withShortNames(view)).toEqual(view);
    const manual = { ...base, recommendedTitles: [{ ...base.recommendedTitles[0], id: 'manual' }] };
    expect(withShortNames(manual)).toBe(manual);
  });

  it('已查通过的名称排在待查和冲突之前', () => {
    const names = withShortNames(base).recommendedTitles;
    const report: TitleUniquenessReport = { ...base.recommendedTitles[0].uniqueness!,
      checkedSources: [{ source: 'fanqie', label: '番茄', ok: true, hitCount: 0 }] };
    const ranked = orderTitleIdeas(names, (item) => item === names[0] ? { ...report, status: 'duplicate' }
      : item === names[2] ? report : undefined);
    expect(ranked).toEqual([names[2], names[1], names[0]]);
  });
});
