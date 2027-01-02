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

  it('IP/国漫/周边命名门禁：封杀副作用期、零件词与套壳刷屏，放行有冲突画面的 4–6 字高营养 IP 书名', () => {
    for (const bad of ['《焦脆反噬期》', '《纯阳灰纹丹》', '《一骨不容二火》', '《合炉骸》', '《白玉糖丸》', '《气轮》', '《异气叠压》']) {
      expect(isShortBookTitle(bad), bad).toBe(false);
    }
    const noisyPlot = {
      logline: '少年在「墨渊」以凡骨对抗「叠潮」异变，凭「镇潮」古法逆转命运。',
      worldRule: '墨渊深处每逢叠潮便吞噬人间城池，世人以气轮与异气叠压维系生机。',
      goldenFinger: '以凡骨接引墨渊暗火，逆转叠潮潮汐。',
      protagonistCard: '陈野：守炉杂役，凡骨逆命。',
      goldenThreeChapters: [],
    };
    const ideas = buildPlotTitles(noisyPlot, {
      sources: [],
      proposals: [
        { title: '气轮', angle: '零件', hook: '设定里的气轮' },
        { title: '异气叠压', angle: '机制', hook: '设定里的机制' },
        { title: '叠潮录', angle: '套壳', hook: '普通记录' },
        { title: '墨渊图', angle: '套壳', hook: '普通图谱' },
        { title: '叠潮印', angle: '套壳', hook: '普通印记' },
        { title: '潮起墨渊', angle: '史诗画面', hook: '暗潮冲破深渊的国漫大片意象，一眼立住世界压迫感' },
        { title: '凡骨逆潮者', angle: '身份反差', hook: '底层杂役以凡骨逆抗墨渊暗潮，自带主角手办站姿与宿命感' },
        { title: '墨渊之上', angle: '高概念冲突', hook: '压迫与超脱并置，既有世界观纵深又朗朗上口' },
      ],
    });
    const titles = ideas.map((t) => t.title);
    expect(titles.slice(0, 3)).toEqual(expect.arrayContaining(['《潮起墨渊》', '《凡骨逆潮者》', '《墨渊之上》']));
    expect(titles.join()).not.toMatch(/气轮|异气叠压/);
    // 「3字 + 录/图/印」套壳名整组最多只允许出现 1 个，彻底杜绝满屏无营养水名
    const lazyCount = titles.filter((t) => /^《..[录图志纪印谱]》$/u.test(t)).length;
    expect(lazyCount).toBeLessThanOrEqual(1);
    expect(ideas.find((i) => i.title === '《凡骨逆潮者》')?.reason).toContain('凡骨逆抗墨渊暗潮');
  });
});
