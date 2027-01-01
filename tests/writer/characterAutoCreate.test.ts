import { describe, expect, it } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import type { CharacterCard, ExtractLedgerRequest } from '@shared/types';
import { formatCharacterSummary } from '../../src/main/services/writer/characters';
import {
  isClicheAiCharacterName,
  isGarbageOrTitleOnlyName,
  resolveExistingCharacterName,
} from '../../src/main/services/writer/characterFilter';
import { extractLocalChapterLedger } from '../../src/main/services/writer/ledgerExtract';
import { mergeLlmExtractedLedger } from '../../src/main/services/writer/ledgerMerge';
import { createEmptyStoryLedger } from '../../src/main/services/writer/storyLedger';
import { SAMPLE_CHAPTER } from './fixtures';

const EXISTING: CharacterCard[] = [
  {
    id: 'c-protag',
    name: '顾行舟',
    role: 'protagonist',
    archetype: '赤炉少堂主',
    traits: ['护短', '算细账'],
    catchphrase: '欠债要还',
    currentState: '在武堂后院',
    notes: '诉求：护住姐姐与武堂｜软肋：家人安危',
  },
  {
    id: 'c-antag',
    name: '赵虎',
    role: 'antagonist',
    archetype: '黑石堂执事',
    traits: ['爱立威'],
    catchphrase: '摘牌收地',
    currentState: '逼债失败退走',
    notes: '',
  },
  {
    id: 'c-ally',
    name: '聂沧',
    role: 'ally',
    archetype: '府城司内闸监押，人称聂大人',
    traits: ['沉冷'],
    catchphrase: '按规矩办',
    currentState: '坐镇内闸',
    notes: '',
  },
  {
    id: 'c-dead',
    name: '陈屠',
    role: 'antagonist',
    archetype: '夜袭刺客',
    traits: ['狠辣'],
    catchphrase: '',
    currentState: '【已身亡】夜袭药房被反杀',
    notes: '',
  },
];

function makeReq(): ExtractLedgerRequest {
  return {
    project: DEFAULT_PROJECT,
    chapter: { ...SAMPLE_CHAPTER, chapterNo: 5, content: '顾行舟迎战对手。'.repeat(20) },
    characters: EXISTING,
    openForeshadows: [],
    currentLedger: createEmptyStoryLedger(),
  };
}

describe('写书自动建人物卡规范（按番茄课堂精简立体人设标准）', () => {
  it('拦住正文碎词、非人物件与无名泛称，并将官职别称归并到已有真名', () => {
    for (const bad of ['冷冷', '闻言', '左手', '古炉', '黑衣人', '守门弟子', '掌柜', '京都副堂主', '强撑着']) {
      expect(isGarbageOrTitleOnlyName(bad)).toBe(true);
    }
    expect(isGarbageOrTitleOnlyName('沈知微')).toBe(false);
    expect(isGarbageOrTitleOnlyName('晏姑娘')).toBe(false);
    expect(resolveExistingCharacterName('赵执事', EXISTING)).toBe('赵虎');
    expect(resolveExistingCharacterName('聂大人', EXISTING)).toBe('聂沧');
    expect(resolveExistingCharacterName('晏姑娘', EXISTING)).toBeNull();
  });

  it('过滤一次性炮灰与别称重复，单章限建 2 张核心卡并沉淀诉求/软肋/关系', () => {
    const req = makeReq();
    const fallback = extractLocalChapterLedger(req);
    const merged = mergeLlmExtractedLedger(
      {
        chapterSummary: '顾行舟赴百草司议价，结识沈知微并遇贺坤发难。',
        currentTimeLocation: '午时·百草司',
        protagonistState: '淬骨一重',
        inventory: ['劈薪刀'],
        keyChanges: ['签下供药长约'],
        newCharacters: [
          { name: '赵执事', role: 'antagonist', archetype: '黑石堂执事', currentState: '在门外偷看' },
          { name: '黑衣人', role: 'antagonist', archetype: '刺客', currentState: '逃走' },
          { name: '钱掌柜', role: 'other', archetype: '见风使舵的掌柜', currentState: '围观起哄' },
          { name: '马炮灰', role: 'antagonist', archetype: '暗杀杂兵', currentState: '一招斩杀当场毙命' },
          {
            name: '沈知微',
            role: 'ally',
            archetype: '百草司主验｜外冷内热',
            traits: ['指节青白', '爱用银针试药'],
            motivation: '借赤炉纯阳药汤压制陈年骨寒',
            weakness: '受制于百草司旧规',
            relation: '供药盟友',
            catchphrase: '你那炉子，改天借我闻闻。',
            currentState: '签下五五分成契约',
          },
          {
            name: '贺坤',
            role: 'antagonist',
            archetype: '黑石堂刑执事｜笑面算账',
            traits: ['搓铁算珠', '记仇'],
            motivation: '吞并赤炉药田立功晋升',
            weakness: '怕堂会作弊败露被问责',
            relation: '首卷核心对头',
            catchphrase: '规矩是给活人定的。',
            currentState: '暗中换走考场香签',
          },
          {
            name: '路边甲',
            role: 'other',
            archetype: '街坊',
            currentState: '在巷口聊天',
          },
        ],
        characterStateUpdates: [
          { name: '赵执事', currentState: '被贺坤夺权后退居二线' },
          { name: '聂大人', currentState: '已收到府城司密报' },
        ],
        resolvedForeshadowIds: [],
        newForeshadows: [],
      },
      req,
      fallback,
    );

    expect(merged.newCharacters.map((c) => c.name)).toEqual(['沈知微', '贺坤']);
    expect(merged.newCharacters[0]?.notes).toContain('诉求：借赤炉纯阳药汤压制陈年骨寒');
    expect(merged.newCharacters[0]?.notes).toContain('软肋：受制于百草司旧规');
    expect(merged.newCharacters[0]?.notes).toContain('关系：供药盟友');
    expect(merged.characterStateUpdates).toEqual([
      { name: '赵虎', currentState: '被贺坤夺权后退居二线' },
      { name: '聂沧', currentState: '已收到府城司密报' },
    ]);
  });

  it('角色召回把动机/软肋喂进写作上下文，并避免已身亡角色挤占默认补位', () => {
    const prompt = formatCharacterSummary(EXISTING, '顾行舟与聂沧商议内闸账目');
    expect(prompt).toContain('动机/背景：诉求：护住姐姐与武堂｜软肋：家人安危');
    expect(prompt).toContain('聂沧');
    expect(prompt).not.toContain('陈屠');

    // 当正文明确提到死去的旧敌名时，仍允许按点名召回以防吃书
    const recallMentioned = formatCharacterSummary(EXISTING, '顾行舟回忆起陈屠留下的令牌');
    expect(recallMentioned).toContain('陈屠');

    // 单主角轻启动模式提示词：引导随正文自然出角并避开 AI 高频撞车名
    const singlePrompt = formatCharacterSummary([
      { ...EXISTING[0], name: '陈书白', archetype: '寒门童生' },
    ], '县试放榜点名');
    expect(singlePrompt).toContain('单主角轻启动模式');
    expect(singlePrompt).toContain('严禁使用 AI 网文高频重名');
    expect(isClicheAiCharacterName('陆沉舟')).toBe(true);
    expect(isClicheAiCharacterName('苏明月')).toBe(true);
    expect(isClicheAiCharacterName('沈砚之')).toBe(true);
    expect(isClicheAiCharacterName('陈书白')).toBe(false);
  });
});
