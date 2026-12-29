import type { ChapterGenerateRequest, ChapterSceneBeat } from '../../../shared/types';
import { sanitizeProseConcept } from './fusionDna';
import { extractTitleLocationAndKeywords } from './titleAnchors';

export interface ActSpec {
  readonly title: string;
  readonly ratio: number;
  readonly instruction: string;
}
export function buildActPlan(
  req: ChapterGenerateRequest,
  targetWords: number,
  sceneBeats?: readonly ChapterSceneBeat[],
): ActSpec[] {
  const { chapter, project } = req;
  const hook = chapter.outlineHook.trim() || '立刻用高冲突现场或异常变故抓牢读者注意力';
  const conflict = chapter.outlineConflict.trim() || '对手层层加码施压，主角看似陷入绝境';
  const payoff = chapter.outlinePayoff.trim() || '主角动用底牌与金手指逆风反杀，赢下关键筹码';
  const memeLine = chapter.memeLine.trim();
  const goldenFingerHint = project.goldenFinger.trim().slice(0, 120) || '主角核心金手指/底牌';
  const anchors = extractTitleLocationAndKeywords(chapter.title, hook);
  const titleLockLine = anchors.primaryLocation
    ? `【标题场景死约束】本章标题明确指定地点「${anchors.primaryLocation}」${
        anchors.keywords.length > 1 ? `与核心要素「${anchors.keywords.slice(0, 4).join('、')}」` : ''
      }，严禁擅自改换到演武场/酒楼等无关通用场景！`
    : '';
  const isOpeningChapter = chapter.chapterNo === 1;
  const cleanPremiseHint = sanitizeProseConcept(project.premise).slice(0, 220);
  const openingPremiseLine = isOpeningChapter
    ? [
        '【第 1 章开篇前提硬要求（先立背景因果，绝不无头无尾硬切打架！）】',
        '开篇前 250–450 字必须用具体动作、环境细节与简短心境闪回，自然交代清三大故事前提（严禁写成枯燥说明书，但绝不能省略前提！）：',
        `1) 主角身份与处境前提：交待主角原本来历/身份（如穿越、重生、落魄杂役、底层新人等）、如何落到眼下处境，以及眼前迫在眉睫的生存或利益倒计时；`,
        `2) 世界运转与阶层前提：结合核心设定（${cleanPremiseHint || '本书世界观与残酷规则'}），点明这个世界/宗门/行业/副本的基本规矩与弱肉强食现状，让读者一眼看懂为何常人无解；`,
        `3) 冲突因果前提：交代清楚对手为何盯上主角、背后靠山或规则偏袒是什么，再引出对手上门刁难，让后续底牌觉醒与反杀有根有据、酣畅淋漓。`,
      ].join('\n')
    : '';
  const dynamicCastDirective =
    '【群像与新角色自然生长要求】严禁整章只有 2 个人唱独角戏！在严格保留已有角色卡姓名的同时，结合当前场景自然安排 1–3 位有具体中文姓名、鲜明言行与立场的配角/见证人/同伙/上位人物（例如偏袒的执事、递消息的同门、推波助澜的旁观者、幕后靠山或新势力来使），禁用“路人甲/某执事”敷衍，让后续角色库随剧情自然扩充。';

  const formatBeatDirective = (actIndex: number): string => {
    const beat = sceneBeats?.[actIndex];
    if (!beat) return '';
    return [
      `【本幕锁定分场剧本】`,
      `- 精确场景地点：${beat.location}`,
      `- 本幕出场人物：${beat.charactersPresent.join('、') || '主角与对手'}（严禁给已命名人物改名或凭空换角）`,
      `- 本幕起点：${beat.startState}`,
      `- 必写细节与动作节拍：${beat.goal}`,
      `- 强制落地的感官/器物锚点（至少写实 2 项）：${beat.sensoryAnchors.join('；')}`,
      `- 本幕终点红线（写到此状态立即收笔，严禁越界写下一幕）：${beat.endState}`,
    ].join('\n');
  };

  if (targetWords < 2200) {
    return [
      {
        title: '整章一气呵成扩写',
        ratio: 1,
        instruction: [
          titleLockLine,
          openingPremiseLine,
          dynamicCastDirective,
          `完整写出本章全部起承转合：开篇切入「${hook}」，展开「${conflict}」，最终兑现「${payoff}」${memeLine ? `，自然融入台词：${memeLine}` : ''}，结尾留下下一章悬念钩子。`,
          formatBeatDirective(0),
        ]
          .filter((s) => s.length > 0)
          .join('\n'),
      },
    ];
  }

  if (targetWords < 3000) {
    return [
      {
        title: isOpeningChapter
          ? '第 1 幕 · 开篇前提立意与入场压迫'
          : '第 1 幕 · 开篇钩子与入场压迫',
        ratio: 1,
        instruction: [
          titleLockLine,
          openingPremiseLine,
          dynamicCastDirective,
          `聚焦开局入场与局势压迫：直接落笔具体场景与感官细节，切入「${hook}」，引出对峙双方的站位、具名旁观者反应与初步语言试探。注意：只写到矛盾正式激化前，严禁提前破局或写完本章！`,
          formatBeatDirective(0),
        ]
          .filter((s) => s.length > 0)
          .join('\n'),
      },
      {
        title: '第 2 幕 · 冲突升级与底牌反杀',
        ratio: 0.38,
        instruction: [
          `紧接上文无缝续写：重点展开「${conflict}」，写出多轮紧凑对话交锋与危急局势，随后主角顺势触发「${goldenFingerHint}」，完成「${payoff}」${memeLine ? `，并找准时机自然说出金句：${memeLine}` : ''}。细节要写足，把对手从嚣张到破防的反差写透。`,
          formatBeatDirective(1),
          formatBeatDirective(2),
        ]
          .filter((s) => s.length > 0)
          .join('\n'),
      },
      {
        title: '第 3 幕 · 战果兑现与章末断章钩',
        ratio: 0.28,
        instruction: [
          `紧接上文无缝续写：写清反杀后的全场震动、主角落袋的实质收益或身份跃迁，自然点题一项未回收伏笔（如有），并在最后 150–220 字抛出极具抓力的下一章悬念断章钩！`,
          formatBeatDirective(3),
        ]
          .filter((s) => s.length > 0)
          .join('\n'),
      },
    ];
  }

  const cliffhangerSource = req.nextChapterOutline?.trim()
    ? '顺着「下一章已定细纲」的开头，用本章已有的人和事'
    : '借一位新登场或幕后具名人物（如上位大佬、神秘来使或新势力代表）';

  // 标准 4000 字（3000–6000 字）四幕起承转合结构
  return [
    {
      title: isOpeningChapter
        ? '第 1 幕 · 开篇前提立意与入场压迫'
        : '第 1 幕 · 开篇钩子与入场压迫',
      ratio: 0.24,
      instruction: [
        titleLockLine,
        openingPremiseLine,
        dynamicCastDirective,
        `本幕负责“起”（约占全章 1/4）：从具体画面、器物、动作和声音直切现场，在自然立住背景前提与处境因果后落地开篇钩子「${hook}」。写活环境氛围、具名旁观人群态度与主角不动声色的观察细节，迅速建立压迫感与悬念。严禁在本幕提前揭露底牌或解决冲突！`,
        formatBeatDirective(0),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
    {
      title: '第 2 幕 · 矛盾升级与多轮博弈',
      ratio: 0.26,
      instruction: [
        `本幕负责“承”（紧接第 1 幕结尾无缝续写，严禁重复前文）：全力展开核心冲突「${conflict}」。写出对手步步紧逼的手段、至少 4–6 轮锋芒毕露带潜台词的人物对话、具名帮腔者/执事或旁观者的站队态度与主角暗中捕捉破绽的细节，把爽点前的压抑势能拉到最高。注意：本幕结尾停在对手放出杀招、众人以为主角必败的千钧一发瞬间，不要提前反杀！`,
        formatBeatDirective(1),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
    {
      title: '第 3 幕 · 底牌反杀与高燃爽点',
      ratio: 0.28,
      instruction: [
        `本幕负责“转”（紧接第 2 幕千钧一发处无缝爆发，严禁重复前文）：主角正式亮出「${goldenFingerHint}」或核心破局手段，把破局细节与操作一步步演给读者看，酣畅淋漓地兑现高燃爽点「${payoff}」${memeLine ? `，并在最解气的节拍上自然抛出一锤定音的金句：${memeLine}` : ''}。重点刻画局势骤然翻转的瞬间、对手难以置信的失态动作与具名见证者态度一百八十度大逆转！`,
        formatBeatDirective(2),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
    {
      title: '第 4 幕 · 战果兑现与章末断章钩',
      ratio: 0.22,
      instruction: [
        `本幕负责“合”（紧接第 3 幕高潮余波无缝收束，严禁重复前文）：写透主角拿到的实际好处/资源/声望变化、对手狼狈收场后的忌惮，顺手埋下或呼应一条未回收伏笔，并在最后 180–220 字${cliffhangerSource}落下令人忍不住立刻点下一章的强悬念断章钩！`,
        formatBeatDirective(3),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
  ];
}
