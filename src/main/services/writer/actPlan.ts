import type { ChapterGenerateRequest, ChapterSceneBeat } from '../../../shared/types';
import { CLICHE_AI_NAMING_PROMPT_RULE } from './characterFilter';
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
        '【第 1 章开篇前提硬要求（先讲事，背景跟着事走）】',
        '开头三句之内主角就得碰上眼前的麻烦。下面三样前提不许单独写成一段介绍，拆成一句一句放进人物的对话和动作里，分散在本幕各处带出，只交代本章用得上的：',
        `1) 主角身份与处境前提：交待主角原本来历/身份（如穿越、重生、落魄杂役、底层新人等）、如何落到眼下处境，以及眼前迫在眉睫的生存或利益倒计时；`,
        `2) 世界运转与阶层前提：结合核心设定（${cleanPremiseHint || '本书世界观与残酷规则'}），点明这个世界/宗门/行业/副本的基本规矩与弱肉强食现状，让读者一眼看懂为何常人无解；`,
        `3) 冲突因果前提：交代清楚对手为何盯上主角、背后靠山或规则偏袒是什么，再引出对手上门刁难，让后续破局与反击有根有据。`,
      ].join('\n')
    : '';
  const dynamicCastDirective =
    `【群像与命名要求】别让整章只有 2 个人对话：让在场的第三个人有立场、有动作（偏袒的书吏/执事、旁观同窗、各怀算盘的利益相关方）。已有角色卡的姓名照用，优先用角色卡和前文已经出场的人；确实要新人物时，一章最多新添 1 个有名字的，其余用身份称呼就够（掌柜、差役、书吏），不为凑群像硬起名字。${CLICHE_AI_NAMING_PROMPT_RULE}`;

  const formatBeatDirective = (actIndex: number): string => {
    const beat = sceneBeats?.[actIndex];
    if (!beat) return '';
    return [
      `【本幕锁定分场剧本】`,
      `- 精确场景地点：${beat.location}`,
      `- 本幕出场人物：${beat.charactersPresent.join('、') || '主角与对手'}（严禁给已命名人物改名或凭空换角）`,
      beat.startState ? `- 本幕起点：${beat.startState}` : '',
      beat.goal ? `- 必写细节与动作节拍：${beat.goal}` : '',
      beat.sensoryAnchors.length > 0
        ? `- 可用的器物锚点（最多挑 1–2 项，只写接下来派得上用场的，一笔带过）：${beat.sensoryAnchors.join('；')}`
        : '',
      beat.endState ? `- 本幕终点红线（写到此状态立即收笔，严禁越界写下一幕）：${beat.endState}` : '',
    ]
      .filter((s) => s.length > 0)
      .join('\n');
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
          `聚焦开局入场与局势压迫：直接从人物的一个动作或一句话切入「${hook}」，引出对峙双方的站位、具名旁观者反应与初步语言试探。注意：只写到矛盾正式激化前，严禁提前破局或写完本章！`,
          formatBeatDirective(0),
        ]
          .filter((s) => s.length > 0)
          .join('\n'),
      },
      {
        title: '第 2 幕 · 冲突升级与底牌反杀',
        ratio: 0.38,
        instruction: [
          `紧接上文无缝续写：重点展开「${conflict}」，写出多轮紧凑对话交锋与危急局势，随后主角顺势动用「${goldenFingerHint}」，一步步演实「${payoff}」${memeLine ? `，并找准时机自然说出这句台词：${memeLine}` : ''}。用具体失态动作和改口写出对手从嚣张到措手不及的反差。`,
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
          `紧接上文无缝续写：写清破局后在场具体人物的反应与改口、主角拿到手的实质好处，自然呼应一项未回收伏笔（如有），并在最后 150–220 字用一件具体变故或半句没说完的话引出下一章悬念，不做旁白总结！`,
          formatBeatDirective(3),
        ]
          .filter((s) => s.length > 0)
          .join('\n'),
      },
    ];
  }

  const cliffhangerSource = req.nextChapterOutline?.trim()
    ? '顺着「下一章已定细纲」的开头，用本章已有的人和事'
    : '借一位已经出场或提到过的人物，或一件刚露头的具体的事';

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
        `本幕负责“起”（约占全章 1/4）：从人物的一个动作或一句话直切现场，尽快落地开篇钩子「${hook}」，背景前提跟着对话和动作带出。写清具名旁观者的态度和主角留意的破绽，把局面压力立起来。严禁在本幕提前揭露底牌或解决冲突，幕尾不要写总结句！`,
        formatBeatDirective(0),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
    {
      title: '第 2 幕 · 矛盾升级与多轮博弈',
      ratio: 0.26,
      instruction: [
        `本幕负责“承”（紧接第 1 幕结尾无缝续写，严禁重复前文）：全力展开核心冲突「${conflict}」。写出对手步步紧逼的具体手段、至少 4–6 轮带潜台词的短句对白、具名帮腔者/执事或旁观者的站队态度，以及主角暗中记下的破绽细节。注意：本幕停在对手摊牌施压、眼看要压死主角的那一下，不要提前翻盘，也不要写旁白总结！`,
        formatBeatDirective(1),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
    {
      title: '第 3 幕 · 底牌反杀与高燃爽点',
      ratio: 0.28,
      instruction: [
        `本幕负责“转”（紧接第 2 幕紧要关头无缝展开，严禁重复前文）：主角正式亮出「${goldenFingerHint}」或核心破局手段，把破局的每一步操作和依据演实给读者看，兑现爽点「${payoff}」${memeLine ? `，并在最贴合的节拍上自然说出这句台词：${memeLine}` : ''}。重点通过对手打翻物件、语塞失态和具名见证者改口退步等具体动作呈现局势翻转，不写「全场震动」「倒吸凉气」一类泛泛反应！`,
        formatBeatDirective(2),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
    {
      title: '第 4 幕 · 战果兑现与章末断章钩',
      ratio: 0.22,
      instruction: [
        `本幕负责“合”（紧接第 3 幕余波无缝收束，严禁重复前文）：写透主角拿到手的实际好处、资源或账目变化，以及对手灰头土脸离场后的忌惮，顺手埋下或呼应一条未回收伏笔；最后 180–220 字${cliffhangerSource}，用一件具体变故、露面的物件或半句没说完的话引出下一章悬念，绝不写旁白升华或装深沉短句收尾！`,
        formatBeatDirective(3),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
  ];
}
