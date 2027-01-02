import type {
  ExtractLedgerRequest,
  ExtractLedgerResponse,
} from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import type { WriterDeps } from './deps';
import { preferFastCliJsonConfig } from './deps';
import { extractLocalChapterLedger } from './ledgerExtract';
import { mergeLlmExtractedLedger } from './ledgerMerge';
import { formatStoryLedgerContext } from './storyLedger';
import { buildWriterSkillBlock } from './skillBlock';
import { isGarbageOrTitleOnlyName, isRetiredCharacterState, rolePriority } from './characterFilter';
import { countChars, isRecord } from './textUtils';

function formatExistingCharacterDirectory(
  characters: ExtractLedgerRequest['characters'],
  bodyExcerpt: string,
  withState: boolean,
): string {
  const usable = characters.filter((c) => !isGarbageOrTitleOnlyName(c.name));
  if (usable.length === 0) return '暂无';
  const sorted = [...usable].sort((a, b) => {
    const aHit = bodyExcerpt.includes(a.name) ? 0 : 1;
    const bHit = bodyExcerpt.includes(b.name) ? 0 : 1;
    if (aHit !== bHit) return aHit - bHit;
    const aRet = isRetiredCharacterState(a.currentState) ? 1 : 0;
    const bRet = isRetiredCharacterState(b.currentState) ? 1 : 0;
    if (aRet !== bRet) return aRet - bRet;
    return rolePriority(a.role) - rolePriority(b.role);
  });
  return sorted
    .slice(0, 60)
    .map((c) => {
      const arch = c.archetype.trim().slice(0, 20);
      const state = withState && bodyExcerpt.includes(c.name) ? c.currentState.trim().slice(0, 120) : '';
      return `${c.name}(${c.role}${arch ? `｜${arch}` : ''})${state ? `[旧状态待核：${state}]` : ''}`;
    })
    .join('、');
}

/** 章节记忆账本提取：本地提取器兜底，大模型结果经合并后同步 */
export async function extractChapterLedger(
  deps: WriterDeps,
  req: ExtractLedgerRequest,
): Promise<ExtractLedgerResponse> {
  // 空章保留原接口返回。非空章只接收 AI 核对过的正文事实。
  const fallback = extractLocalChapterLedger(req);
  if (countChars(req.chapter.content) === 0) {
    return fallback;
  }

  const llmConfig = await deps.getLlmConfig();
  requireLlm(llmConfig);

  const chapterNo = req.chapter.chapterNo;
  const historical = req.currentLedger.chapterEvents.some((event) => event.chapterNo > chapterNo);
  const priorLedger = {
    ...req.currentLedger,
    chapterEvents: req.currentLedger.chapterEvents.filter((event) => event.chapterNo < chapterNo),
    ...(historical ? { currentTimeLocation: '', protagonistState: '', inventory: [], irreversibleFacts: [] } : {}),
  };
  const trimmed = req.chapter.content.trim();
  const bodyExcerpt =
    trimmed.length > 12000
      ? `${trimmed.slice(0, 6000)}\n…（中段省略，不推断未提供的情节）…\n${trimmed.slice(-6000)}`
      : trimmed;

  try {
    const raw = await callLlmChat(
      { ...preferFastCliJsonConfig(llmConfig), cliEffort: 'low' },
      [
        {
          role: 'system',
          content:
            '你是长篇小说连载数据管理员，负责在每章写完后精准抽取全书状态账本、新出场具名人物、角色最新处境、获得/消耗的道具以及伏笔变化，彻底防止后续章节吃设定或忘人名。严格只输出单个 JSON 对象。',
        },
        {
          role: 'user',
          content: [
            `书名：《${req.project.title.replace(/^《|》$/g, '').trim()}》`,
            buildWriterSkillBlock(req.project, 'ledger', req.chapter.chapterNo),
            '只记录正文有证据的事实，不能为满足创作建议而推演未来剧情。',
            `刚刚完成的章节：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
            `已有角色卡（遇到官职/称谓简称如“赵执事/聂大人”请直接对应已有真名更新状态，严禁重复新建卡）：${formatExistingCharacterDirectory(req.characters, bodyExcerpt, !historical)}`,
            `当前待回收伏笔：\n${
              req.openForeshadows
                .filter((f) => f.status === 'open' && f.plantedChapter <= chapterNo)
                .map((f) => `- id=${f.id} | ${f.title}：${f.detail}`)
                .join('\n') || '无'
            }`,
            `现有记忆账本：\n${formatStoryLedgerContext(priorLedger) || '空账本'}`,
            '本章正文优先于旧记录。逐一核对出现过的角色和旧伏笔。伤势、所在位置、持有物、知情人或立场有变化时更新原条目。已兑现的线索报原 id，尚未兑现但发生变化的线索沿用原 id 写清未解部分。未发生的计划不得记成已发生。',
            `本章正文：\n${bodyExcerpt}`,
            `【新人物建卡铁律（严格对照番茄课堂人设与精简群像规范）】\n` +
              `1. 宁缺毋滥，本章没有真正重要且后文还会再出场的新人物时，newCharacters 直接返回空数组 []；最多新建 2 人。\n` +
              `2. 四类绝不建卡：① 一次性炮灰、龙套、围观群众、传话跑腿、本章即死或彻底退场的反派杂兵；② 普通无名功能龙套（掌柜、差役、守卫、黑衣人、老仆、杂兵）；③ 已有角色卡的别称或官职简称（请写入 characterStateUpdates 对应原名）；④ 器物、功法、地点、身体部位或动作词。（例外：跨多章反复出场的顶级核心反派/幕后大佬若尚未揭露真名，如「玄鸟督办」，可先用该专属职衔建卡并在 currentState 记清其左右手伤残与状态，防止后文吃书。）\n` +
              `3. 凡建卡者必须立住人设四要素：身份反差(archetype)、2-3个具体可演出的习惯/底线(traits，不用“冷酷傲慢”等空词)、核心诉求(motivation，想要什么)、软肋/忌惮(weakness，怕失去什么)、与主角关系(relation)及贴合身份的口吻样例(catchphrase)。\n` +
              `4. 已有角色若在本章身亡、永久退场或留下永久伤残（如右臂垂废、左腿打断），必须在 characterStateUpdates 中写明并加「【已身亡】」「【已退场】」或具体左右手伤残标注，避免后续诈尸或左右手写反。`,
            `请输出严格 JSON：\n` +
              `{\n` +
              `  "chapterSummary": "60-120字精准剧情摘要（写明地点、核心事件、结果）",\n` +
              `  "currentTimeLocation": "本章结束时的精确故事日期/季节/时辰与地点（对照前文时间线与行程耗时，严禁日期倒流）",\n` +
              `  "protagonistState": "主角本章结束时的境界/伤势/身份/处境与金手指反噬/冷却状态",\n` +
              `  "inventory": ["本章结束时主角仍持有的全部关键道具/灵石/功法（最多12项，已交出、用尽的删去，确实没有才填空数组）"],\n` +
              `  "keyChanges": ["本章最关键的2-4项事实变动"],\n` +
              `  "irreversibleFacts": ["本章新确立且全书不可逆的铁账（0-3条，无则[]；严禁重复「现有记忆账本·不可逆铁账」里已记录的条目；只记：已考完/已完结的大事件、已彻底耗尽或归还他人的关键物品、重要角色永久伤残/死亡/收押）"],\n` +
              `  "newCharacters": [{"name":"后文还会出场的重要新人物真名（0-2人，无则[]）","role":"antagonist|ally|mentor|other","archetype":"身份与核心反差标签","traits":["具体习惯或底线1","特征2"],"motivation":"核心诉求（想要什么）","weakness":"软肋或忌惮（怕什么）","relation":"与主角当前关系","catchphrase":"贴合身份的短句口吻样例","currentState":"本章结尾真实处境"}],\n` +
              `  "characterStateUpdates": [{"name":"已有角色真名","currentState":"本章结束后最新状态（身亡/退场加【已身亡】/【已退场】前缀，永久伤残写清左右手/部位）"}],\n` +
              `  "resolvedForeshadowIds": ["若已有待回收伏笔在本章已明确回收则填其id"],\n` +
              `  "newForeshadows": [{"id":"更新旧伏笔填原 id，新增省略 id","title":"伏笔标题","detail":"最新位置、知情人、证据与未解悬念"}]\n` +
              `}`,
          ].join('\n\n'),
        },
      ],
      2400,
      deps.signal,
    );

    const parsed = extractJsonFromLlmResponse(raw);
    if (!isRecord(parsed) || typeof parsed.chapterSummary !== 'string' || !parsed.chapterSummary.trim()) {
      throw new Error('AI 返回的账本缺章节摘要');
    }
    const merged = mergeLlmExtractedLedger(parsed, req, fallback);
    const protagonist = req.characters.find((c) => c.role === 'protagonist');
    if (historical || !protagonist || typeof parsed.protagonistState !== 'string' ||
        !parsed.protagonistState.trim() || merged.characterStateUpdates.some((u) => u.name === protagonist.name)) {
      return merged;
    }
    // 模型通常只填主角总状态，别让对应的角色卡永远停留在建卡章。
    return {
      ...merged,
      characterStateUpdates: [...merged.characterStateUpdates, {
        name: protagonist.name, currentState: merged.updatedLedger.protagonistState,
      }],
    };
  } catch (err: unknown) {
    // 点了停止就不记账：存下本地粗略摘要的话，下次就不会再让大模型补记了
    if (deps.signal?.aborted) throw err;
    const reason = err instanceof Error ? err.message : '请求失败';
    throw new Error(`AI 记账没记成（${reason}），账本没有改动`);
  }
}
