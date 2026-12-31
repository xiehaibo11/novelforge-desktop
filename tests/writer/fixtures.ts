// 写作服务测试共享夹具（配置/未配置的 LLM、样例章节、角色与伏笔）
import type { ChapterItem, CharacterCard, ForeshadowItem, LlmConfig } from '@shared/types';
import { DEFAULT_SETTINGS } from '@shared/constants';

export function createUnconfiguredLlm(): LlmConfig {
  return { ...DEFAULT_SETTINGS.llm, apiKey: '' };
}

export function createConfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: 'sk-writer-test-9999',
    baseUrl: 'https://api.example.com/v1',
    model: 'deepseek-chat',
    timeoutMs: 5000,
  };
}

export const SAMPLE_CHAPTER: ChapterItem = {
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

export const SAMPLE_CHARACTERS: CharacterCard[] = [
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

export const SAMPLE_FORESHADOWS: ForeshadowItem[] = [
  {
    id: 'f-1',
    title: '周二定时重启后门',
    detail: '魔尊本命魔剑周二午时自动黑屏',
    plantedChapter: 1,
    status: 'open',
  },
];

/** 同时过得了细纲、分场、融书蓝图校验的一份 AI 回复，给只核对提示词的测试用 */
export const AI_PLAN_REPLY = JSON.stringify({
  title: '门后有人', outlineHook: '门自己开了', outlineConflict: '两人抢钥匙', outlinePayoff: '钥匙是假的',
  sceneBeats: [1, 2, 3, 4].map((n) => ({ location: `走廊${n}`, goal: '抢钥匙' })),
  logline: '失踪案', worldRule: '夜里不能开门', goldenFinger: '听得见锁芯', protagonistCard: '陆沉：守夜修锁匠',
  goldenThreeChapters: [{ title: '第1章：门', hook: '钩', conflict: '冲', payoff: '爽' }],
});
