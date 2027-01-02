import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import type { ProjectSettingProposal } from '@shared/types';
import { inspectProposalQuality } from '../../src/main/services/projectAgent/qualityGuard';
import { WriterService } from '../../src/main/services/writerService';
import { SAMPLE_CHAPTER, createConfiguredLlm } from '../writer/fixtures';

describe('防低质与防同质化全链路护栏（立项体检 + 细纲/审稿近章对照）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('无代价站桩签到、缺微创新、缺开局危机与 AI 高频重名/预塞工具人的低质提案会被精准拦截预警', () => {
    const weakProposal: ProjectSettingProposal = {
      creationMode: 'original',
      title: '《开局签到无敌》',
      subtitle: '每日签到变强',
      targetPlatform: 'fanqie',
      styles: ['爽文'],
      premise: '主角穿越古代每天签到变强。',
      goldenFinger: '每日打卡签到系统，每天自动领取神功和银两，一路无敌。',
      starterCharacters: [
        { name: '陆沉舟', role: 'protagonist', persona: '书生' },
        { name: '苏明月', role: 'ally', persona: '掌柜' },
        { name: '沈砚之', role: 'mentor', persona: '御史' },
      ],
      starterChapters: [{ chapterNo: 1, title: '第1章 签到开始', outline: '打卡领奖励' }],
    };

    const warnings = inspectProposalQuality(weakProposal);
    expect(warnings.length).toBeGreaterThanOrEqual(4);
    expect(warnings.some((w) => w.includes('同质化'))).toBe(true);
    expect(warnings.some((w) => w.includes('微创新'))).toBe(true);
    expect(warnings.some((w) => w.includes('高频撞车模板名'))).toBe(true);
    expect(warnings.some((w) => w.includes('开篇精简人物'))).toBe(true);
  });

  it('单主角零 AI 重名、具备主动触发条件与真实代价、微创新卖点与章末钩子的提案零预警通过', () => {
    const strongProposal: ProjectSettingProposal = {
      creationMode: 'original',
      title: '《大雍寒门状元，开局签到千年国运》',
      subtitle: '以寒门之身查伪史破弊案，签国运逆改大雍命运',
      targetPlatform: 'fanqie',
      styles: ['历史', '悬疑', '权谋正剧', '爽文'],
      innovationHook: '把传统站桩签到改造成「必须亲手揭穿一桩真实弊案才能兑现国运，纵奸或错判反噬寿元」的朝堂悬疑博弈。',
      premise:
        '大雍县试放榜点名当场，寒门灶户童生陈书白遭五童生互保撤保陷害，礼房当众要划去其考籍贬回盐场。他在绝境中凭律例与账目漏洞反查私盐黑账，唤醒《国运青史》签到未来实学，在朝堂与世家围剿中一路护民破局、逆改百年国运。',
      goldenFinger:
        '《国运青史》：①主动触发条件：必须亲身查明并兑现一桩真实民怨或朝堂弊案，方可签到一页国运青史；②核心能力：预见局部未来史评与暗账线索；③真实代价与限制：若屈服权贵纵奸或误判冤案，青史反噬扣除自身寿元并暴露气机引来钦天监追查。',
      starterCharacters: [
        { name: '陈书白', role: 'protagonist', persona: '寒门灶户童生｜前世财税政策研究员，沉静精算、守底线' },
      ],
      starterChapters: [
        {
          chapterNo: 1,
          title: '第1章：县试当场遭撤保',
          outline: '县试放榜点名遭同窗临阵撤保除籍，当堂拆穿礼房篡改保结日期破绽保住考籍。',
          hook: '走出县学大门触及照壁碑文，青史签到碑激活，同时县衙师爷拦路递来一张陌生名帖。',
        },
      ],
    };

    expect(inspectProposalQuality(strongProposal)).toEqual([]);

    // 初始章节标题含违规问号/口水反问或琐碎短语会被拦截
    const badTitleProposal: ProjectSettingProposal = {
      ...strongProposal,
      starterChapters: [
        {
          ...strongProposal.starterChapters![0],
          title: '第1章：半夜凿船带钱了吗？',
        },
      ],
    };
    expect(inspectProposalQuality(badTitleProposal).some((w) => w.includes('初始章节标题不合规'))).toBe(true);

    // 番茄 2026 书名 15 字上限 + 7 标签上限 + 互斥标签拦截
    const tagAndTitleBad: ProjectSettingProposal = {
      ...strongProposal,
      title: '《大雍寒门状元，开局签到千年国运并逆改山河》',
      styles: ['历史古代', '寒门科举', '穿越', '重生', '签到变强', '权谋正剧', '悬疑', '未来'],
    };
    const badWarnings = inspectProposalQuality(tagAndTitleBad);
    expect(badWarnings.some((w) => w.includes('15 字上限'))).toBe(true);
    expect(badWarnings.some((w) => w.includes('7 个'))).toBe(true);
    expect(badWarnings.some((w) => w.includes('互斥项'))).toBe(true);
  });

  it('AI 主编审稿注入近 3 章摘要做防同质化比对，细纲规划带入防套路撞车铁律', async () => {
    const prompts: string[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      const req = JSON.parse(String(init.body)) as { messages: { content: string }[] };
      prompts.push(req.messages.map((m) => m.content).join('\n'));
      const isReview = req.messages.some((m) => m.content.includes('待审查正文'));
      const reply = isReview
        ? JSON.stringify({
            overallScore: 86,
            titleAlignmentScore: 90,
            detailRichnessScore: 84,
            consistencyScore: 85,
            verdict: '节奏紧凑，无套路重复',
            issues: [],
          })
        : JSON.stringify({
            check: '接上章牢狱悬念，换用智斗谈判避开前两章打脸套路',
            title: '借火印反将一军，礼部当堂露马脚',
            outlineHook: '诏狱提审马车刚到牢门，沈砚亮出誊录房封蜡底单。',
            outlineConflict: '谢承礼心腹欲强行毁证，大理寺与礼部当场对峙。',
            outlinePayoff: '借火印墨差反锁对方私改卷宗铁证，逼停提审并换得三日彻查权。',
            memeLine: '大人要烧的是供词，还是礼部自己盖错的那半枚印？',
          });
      return Response.json({ choices: [{ message: { content: reply } }] });
    });

    const bookChapters = [
      { ...SAMPLE_CHAPTER, id: 'c1', chapterNo: 1, title: '第1章：死牢验墨', chapterSummary: '沈砚在死牢验出假墨逼停问斩。' },
      { ...SAMPLE_CHAPTER, id: 'c2', chapterNo: 2, title: '第2章：公堂对账', chapterSummary: '沈砚翻出誊录房底单反咬主考。' },
      { ...SAMPLE_CHAPTER, id: 'c3', chapterNo: 3, title: '第3章：夜审证人', content: '沈砚提灯走入暗廊对峙。'.repeat(50) },
    ];
    const writer = new WriterService(async () => createConfiguredLlm());

    await writer.reviewChapter(
      {
        project: {
          ...DEFAULT_PROJECT,
          styles: ['历史脑洞', '寒门科举', '权谋正剧'],
          premise: '寒门童生陈书白在县试核保绝境反杀，开启青史签到碑改大雍国运。',
          goldenFinger: '青史签到碑：破真实弊案续大雍国运，纵奸反噬。',
        },
        chapter: {
          ...bookChapters[2],
          content: '陈书白指节轻敲案沿三下，冷眼看着案卷。'.repeat(12) + '\n\n' + '陈书白指节轻敲案沿三下，再次发问。',
        },
        characters: [],
        openForeshadows: [],
      },
      bookChapters,
    );
    await writer.generateNextChapterOutline(
      {
        nextChapterNo: 4,
        project: {
          ...DEFAULT_PROJECT,
          styles: ['历史脑洞', '寒门科举'],
          goldenFinger: '青史签到碑：破真实弊案续国运。',
        },
        recentChapters: bookChapters,
        characters: [],
        openForeshadows: [],
      },
      bookChapters,
    );

    expect(prompts[0]).toContain('近 3 章剧情与爽点参照');
    expect(prompts[0]).toContain('第1章：死牢验墨');
    expect(prompts[0]).toContain('商业毒点一票否决');
    expect(prompts[0]).toContain('核心脑洞与主线');
    expect(prompts[0]).toContain('硬核金手指规则');
    expect(prompts[0]).toContain('程序客观体检数据');
    expect(prompts[0]).toContain('指节敲案/敲木');
    expect(prompts[0]).toContain('历史权谋 / 历史脑洞实战纪律');
    expect(prompts[1]).toContain('防低质与反套路撞车铁律');
    expect(prompts[1]).toContain('每 2–3 章必须紧扣书名核心脑洞');
    expect(prompts[1]).toContain('第1章：死牢验墨');
  });
});
