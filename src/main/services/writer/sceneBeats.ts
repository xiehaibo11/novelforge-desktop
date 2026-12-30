import type { ChapterSceneBeat, PlanSceneBeatsRequest } from '../../../shared/types';
import { cleanStringArray, countChars, isRecord } from './textUtils';
import { extractTitleLocationAndKeywords } from './titleAnchors';

export function formatSceneBeatsOverview(beats: readonly ChapterSceneBeat[]): string {
  if (beats.length === 0) {
    return '';
  }
  return beats
    .map(
      (b) =>
        `第 ${b.actNo} 幕 [@${b.location}] 出场：${b.charactersPresent.join('、') || '主角与对手'}\n` +
        `  起点：${b.startState}\n` +
        `  必写节拍：${b.goal}\n` +
        `  感官/器物锚点：${b.sensoryAnchors.join('、') || '具体动作与环境声响'}\n` +
        `  终点边界（写到此即止）：${b.endState}`,
    )
    .join('\n');
}

const TEMPLATE_ANCHOR = '至少 4 轮短促锋利、带潜台词的人物对白交锋';

/** 是不是本地固定模板拼出来的分场：拿它给大模型写正文，每章都会写成同一个套路 */
export function isTemplateSceneBeats(beats: readonly ChapterSceneBeat[]): boolean {
  return beats.some((b) => b.sensoryAnchors.includes(TEMPLATE_ANCHOR));
}

export function buildLocalSceneBeats(req: PlanSceneBeatsRequest): ChapterSceneBeat[] {
  const { chapter, characters, storyLedger } = req;
  const anchors = extractTitleLocationAndKeywords(chapter.title, chapter.outlineHook);
  const protag = characters.find((c) => c.role === 'protagonist') ?? characters[0];
  const antag =
    characters.find((c) => c.role === 'antagonist') ??
    characters.find((c) => c.role !== 'protagonist');
  const ally = characters.find((c) => c.role === 'ally' || c.role === 'mentor');

  const protagName = protag?.name?.trim() || '主角';
  const antagName = antag?.name?.trim() || '对手';
  const mainLocation =
    anchors.primaryLocation ||
    storyLedger?.currentTimeLocation?.trim() ||
    '本章核心冲突现场';
  const secondaryLocation = anchors.locations[1] || `${mainLocation}外侧`;
  const hook = chapter.outlineHook.trim() || `围绕「${chapter.title}」切入突发危机`;
  const conflict = chapter.outlineConflict.trim() || `${antagName}仗势步步紧逼，压制${protagName}`;
  const payoff = chapter.outlinePayoff.trim() || `${protagName}亮出核心底牌当众破局反杀`;
  const memeLine = chapter.memeLine.trim();
  const titleHint = anchors.keywords.slice(0, 3).join('、') || chapter.title;

  const basePresent = [protagName, antagName, ...(ally ? [ally.name] : [])].filter(
    (n, i, arr) => n.length > 0 && arr.indexOf(n) === i,
  );

  return [
    {
      actNo: 1,
      location: mainLocation,
      charactersPresent: basePresent,
      startState: `紧扣标题「${chapter.title}」，在「${mainLocation}」直接落笔具体劳作/处境画面，切入：${hook}`,
      endState: `${antagName}正式发难堵死退路，场中气氛绷紧，尚未揭晓${protagName}底牌`,
      sensoryAnchors: [
        `${mainLocation}的环境气味、光线与地面/器物触感`,
        `与「${titleHint}」直接相关的 1 件具象物件特写`,
        '围观者的细碎哄笑或脚步挪动声',
      ],
      goal: `用具体画面立住「${mainLocation}」现场感，展现${protagName}所处劣势与不动声色的观察细节，禁止提前反杀。`,
    },
    {
      actNo: 2,
      location: mainLocation,
      charactersPresent: basePresent,
      startState: `${antagName}步步加码施压，展开核心冲突：${conflict}`,
      endState: `${antagName}亮出看似必杀的手段或苛刻条件，众人认定${protagName}已无翻盘可能`,
      sensoryAnchors: [
        TEMPLATE_ANCHOR,
        '器物碰撞/袖口拂风/指节发紧等肢体对抗微动作',
        `${protagName}暗中锁定对方致命破绽的 1 个具体视觉细节`,
      ],
      goal: `把压抑与信息差拉满，写实多轮语言和动作试探，绝不概括跳写，停在千钧一发的爆点前夕。`,
    },
    {
      actNo: 3,
      location: mainLocation,
      charactersPresent: basePresent,
      startState: `千钧一发之际，${protagName}精准抓住破绽启动底牌/金手指反击`,
      endState: `${antagName}当众破防失态，全场风向彻底逆转，${payoff}完全兑现`,
      sensoryAnchors: [
        `清晰展示破局原理或关键操作步骤（围绕「${titleHint}」）`,
        memeLine ? `在最解气节拍抛出金句：${memeLine}` : '一句贴合人设、短促有力的反杀台词',
        '对手与旁观者当场反应的 1 个具体细节，贴合本章场景',
      ],
      goal: `把打脸反转写足写透，用对手失态动作和围观者态度的剧烈对比放大爽感，严禁一笔带过。`,
    },
    {
      actNo: 4,
      location: secondaryLocation,
      charactersPresent: ally ? [protagName, ally.name] : [protagName, antagName],
      startState: `高潮余波未散，${protagName}清点刚落袋的筹码/战利品并收束现场`,
      endState: `埋下或呼应一条更大暗线，在最后 180 字落下强悬念断章钩`,
      sensoryAnchors: [
        '战利品或关键信物到手时的质感与细节特征',
        '对手狼狈退场或高层暗中变色的侧写镜头',
        '从本章已有的人和事里长出来的 1 个悬念细节',
      ],
      goal: `交代清楚本战实质收益与人物状态变化（供下章记账衔接），干脆利落收在让人想立刻翻下章的钩子上。`,
    },
  ];
}

export function normalizeSceneBeats(
  raw: unknown,
  fallback: readonly ChapterSceneBeat[],
): ChapterSceneBeat[] {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.sceneBeats)
      ? raw.sceneBeats
      : isRecord(raw) && Array.isArray(raw.beats)
        ? raw.beats
        : null;

  if (!list || list.length === 0) {
    return fallback.map((b) => ({ ...b, charactersPresent: [...b.charactersPresent], sensoryAnchors: [...b.sensoryAnchors] }));
  }

  const parsed: ChapterSceneBeat[] = [];
  for (let i = 0; i < Math.min(4, list.length); i += 1) {
    const item = list[i];
    const fb = fallback[Math.min(i, fallback.length - 1)];
    if (!isRecord(item)) {
      if (fb) parsed.push({ ...fb });
      continue;
    }
    const location =
      typeof item.location === 'string' && item.location.trim().length > 0
        ? item.location.trim().slice(0, 48)
        : fb?.location ?? '本章核心场景';
    const charactersPresent = cleanStringArray(item.charactersPresent, 6, 20);
    const startState =
      typeof item.startState === 'string' && item.startState.trim().length > 0
        ? item.startState.trim().slice(0, 140)
        : fb?.startState ?? '';
    const endState =
      typeof item.endState === 'string' && item.endState.trim().length > 0
        ? item.endState.trim().slice(0, 140)
        : fb?.endState ?? '';
    const sensoryAnchors = cleanStringArray(item.sensoryAnchors, 4, 64);
    const goal =
      typeof item.goal === 'string' && item.goal.trim().length > 0
        ? item.goal.trim().slice(0, 180)
        : fb?.goal ?? '';

    parsed.push({
      actNo: i + 1,
      location,
      charactersPresent: charactersPresent.length > 0 ? charactersPresent : fb?.charactersPresent ?? [],
      startState,
      endState,
      sensoryAnchors: sensoryAnchors.length > 0 ? sensoryAnchors : fb?.sensoryAnchors ?? [],
      goal,
    });
  }

  // 补齐到 4 幕，保证四幕接力完整
  while (parsed.length < fallback.length) {
    const fb = fallback[parsed.length];
    parsed.push({
      ...fb,
      actNo: parsed.length + 1,
      charactersPresent: [...fb.charactersPresent],
      sensoryAnchors: [...fb.sensoryAnchors],
    });
  }
  return parsed;
}

export function buildPriorActsDigest(
  segments: readonly string[],
  beats?: readonly ChapterSceneBeat[],
): string {
  if (segments.length === 0) {
    return '';
  }
  const lines = segments.map((seg, i) => {
    const paras = seg
      .split(/\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    const first = (paras[0] ?? '').slice(0, 72);
    const last = (paras[paras.length - 1] ?? '').slice(-72);
    const loc = beats?.[i]?.location ? `[@${beats[i].location}]` : '';
    return `- 第${i + 1}幕已写（${countChars(seg)}字）${loc}：起于「${first}」→ 止于「${last}」`;
  });
  return `【前幕已落定事实（严禁推翻地点、人名或重复重写）】\n${lines.join('\n')}`;
}
