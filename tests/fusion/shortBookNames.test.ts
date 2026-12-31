import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FUSION_WEIGHTS } from '@shared/constants';
import { isShortBookTitle } from '@shared/bookTitle';
import { buildPlotTitles } from '../../src/main/services/fusion/titleIdeas';
import { FusionService } from '../../src/main/services/fusionService';
import { createConfiguredLlm } from './fixtures';

const plot = {
  logline: '赤铁堂烧火杂役在灰雾中捡到【万象熔炉图鉴】，靠提纯雾煞修补道脊。',
  worldRule: '玄烬界的武堂靠道脊吸纳真罡。灰潮逼近赤铁堂。',
  goldenFinger: '万象熔炉能把废丹和药渣制成赤阳弹。',
  goldenThreeChapters: [],
};
const slogans = [
  '嫌我道脊太残次？反手搓出焚天雷', '废料提纯成至宝，满城宗师排长队',
  '开局接手破武堂，靠卖猛药成巨擘', '别跟爷讲规矩，先尝尝这颗赤阳弹',
  '灰雾降临百族哭，唯我提刀刷满级', '真罡不够煞气凑，九品小院镇八荒',
];

describe('从融书剧情拟短书名', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('拒绝宣传句、截断、凭空出现的专名和模型自评分，保留有依据的二字书名', () => {
    for (const title of [...slogans, '开局赤铁堂', '灰潮，逆袭', '反手炼丹', '我靠道脊无敌']) {
      expect(isShortBookTitle(title)).toBe(false);
    }
    const ideas = buildPlotTitles(plot, {
      sources: ['神通者'],
      proposals: [...slogans, '焚天雷', '灰雾神通者', '灰雾太空船', '神通者', '月光旅店',
        { title: '《雾煞》', angle: '爆款爽点', reason: '营销文案', hookScore: 100 }, '雾煞', '赤铁堂'],
    });
    const names = ideas.map((t) => t.title);
    expect(names).toContain('《雾煞》');
    expect(names).toContain('《赤铁堂》');
    expect(names).toContain('《万象熔炉》');
    expect(names.join()).not.toMatch(/焚天雷|太空船|神通者|月光|嫌我|开局/);
    expect(new Set(names).size).toBe(names.length);
    expect(ideas.every((t) => isShortBookTitle(t.title) && t.hookScore < 100)).toBe(true);
    expect(JSON.stringify(ideas)).not.toMatch(/营销文案|爆款爽点/);
  });

  it('保留合法组合，拒绝对照书、重复变体及与本书无关的补位词', () => {
    const titles = buildPlotTitles({ ...plot, worldRule: '玄烬界中禁止提及惊鸿。' }, {
      sources: ['《惊鸿》'], proposals: ['惊鸿', '惊鸿之夜', '玄烬熔炉', '万象熔炉图鉴', '万象熔炉'],
      avoid: ['《赤铁堂》'],
    }).map((i) => i.title);
    expect(titles).toContain('《玄烬熔炉》');
    expect(titles.join()).not.toMatch(/惊鸿|赤铁堂/);
    expect(titles.filter((name) => name.includes('万象熔炉')).length).toBeLessThanOrEqual(1);
    expect(buildPlotTitles({ logline: '', goldenFinger: '', worldRule: '', goldenThreeChapters: [] },
      { sources: [], proposals: ['无关内容'] })).toEqual([]);
  });

  it('模型只返回错误书名时用新剧情补位，换名沿用同一蓝图而非旧项目', async () => {
    const response = {
      ...plot,
      protagonistCard: '秦野：赤铁堂杂役',
      goldenThreeChapters: [{ title: '灰雾里的图鉴', hook: '杂役在灰雾里捡到图鉴', conflict: '管事要收走药渣', payoff: '药渣炼成赤阳弹' }],
      recommendedTitles: slogans,
    };
    vi.stubGlobal('fetch', vi.fn(async () =>
      Response.json({ choices: [{ message: { content: JSON.stringify(response) } }] })));
    const service = new FusionService(async () => createConfiguredLlm());
    const blueprint = await service.generateFusion({
      projectTitle: '旧书', premise: '旧梦灯塔', sourceIds: [], styles: ['星际'],
      genreFocus: 'scifi', weights: DEFAULT_FUSION_WEIGHTS,
    }, []);
    expect(blueprint.mode).toBe('llm');
    expect(blueprint.recommendedTitles[0].title).toBe('《万象熔炉》');
    const other = service.generateReplacementCandidates({
      blueprint, premise: '旧梦灯塔', sources: [], styles: ['星际'], avoidTitles: ['《万象熔炉》'],
    });
    expect(other.length).toBeGreaterThan(0);
    expect(other.map((t) => t.title).join()).not.toMatch(/万象熔炉|星际|倒计时|战甲|旧梦|灯塔|怪潮/);
  });
});
