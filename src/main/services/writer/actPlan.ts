import type { ChapterGenerateRequest, ChapterSceneBeat } from '../../../shared/types';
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
  const { chapter } = req;
  const anchors = extractTitleLocationAndKeywords(chapter.title, chapter.outlineHook);
  const titleLockLine = anchors.primaryLocation
    ? `【标题场景死约束】本章标题明确指定地点「${anchors.primaryLocation}」${
        anchors.keywords.length > 1 ? `与核心要素「${anchors.keywords.slice(0, 4).join('、')}」` : ''
      }，严禁擅自改换到演武场/酒楼等无关通用场景！`
    : '';
  const isOpeningChapter = chapter.chapterNo === 1;
  const openingPremiseLine = isOpeningChapter
    ? '【第 1 章开篇前提硬要求】三句内让人做事。可直切危机，若用暖场制造情绪温差，约 200–350 字，最迟 450–550 字内发生变故。让读者知道主角要保什么、谁在拦他。'
    : '';
  const openingClosingLine = isOpeningChapter
    ? '【第 1 章收尾硬底线】让主角亲手兑现一次金手指/底牌小爽点。用它造成的新麻烦作动态感官/事件悬念钩，别空喊决心。'
    : '';
  const dynamicCastDirective =
    '遵照角色圣经，不改名、不编冲突年龄。优先用已出场人物，一章最多新添 1 个有名字的，其他人按身份称呼。';

  const formatBeatDirective = (actIndex: number, lastInCall = true): string => {
    const beat = sceneBeats?.[actIndex];
    if (!beat) return '';
    return [
      `【第 ${actIndex + 1} 幕锁定分场剧本】`,
      `- 精确场景地点：${beat.location}`,
      `- 本幕出场人物：${beat.charactersPresent.join('、') || '主角与对手'}（严禁给已命名人物改名或凭空换角）`,
      beat.startState ? `- 本幕起点：${beat.startState}` : '',
      beat.goal ? `- 必写细节与动作节拍：${beat.goal}` : '',
      beat.sensoryAnchors.length > 0
        ? `- 可用的器物锚点（最多挑 1–2 项，只写接下来派得上用场的，一笔带过）：${beat.sensoryAnchors.join('；')}`
        : '',
      beat.endState ? `- 本幕终点（${lastInCall ? '到此收笔' : '接着写下一幕'}）：${beat.endState}` : '',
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
          openingClosingLine,
          dynamicCastDirective,
          `依照上方细纲写完整章，聚焦一个目标，写出阻力、人物选择和具体后果。台词只在合乎当场身份时使用，收束后留一个待解问题。`,
          ...(sceneBeats?.map((_, i) => formatBeatDirective(i, i === sceneBeats.length - 1)) ?? []),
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
        ratio: 0.34,
        instruction: [
          titleLockLine,
          openingPremiseLine,
          dynamicCastDirective,
          `从细纲开场动作切入，明确谁在拦、想拿到什么，停在局面将变时，不提前解题。`,
          formatBeatDirective(0),
        ]
          .filter((s) => s.length > 0)
          .join('\n'),
      },
      {
        title: '第 2 幕 · 冲突与关键抉择',
        ratio: 0.38,
        instruction: [
          `沿上幕的压力展开冲突，先让对手做出合理应对，再由主角利用已经出现的条件作出取舍，兑现本章转折。`,
          formatBeatDirective(1, false),
          formatBeatDirective(2),
        ]
          .filter((s) => s.length > 0)
          .join('\n'),
      },
      {
        title: '第 3 幕 · 战果兑现与章末断章钩',
        ratio: 0.28,
        instruction: [
          openingClosingLine,
          `从刚才的转折接着写，交代实际得失和关系变化。让一件未了的事引出下一章，不预告解法。`,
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
        `本幕负责“起”。从细纲开场动作或一句话切入，写清眼前阻力，让主角留意一处有用的异常。先不说明用途。`,
        formatBeatDirective(0),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
    {
      title: '第 2 幕 · 矛盾升级与应对',
      ratio: 0.26,
      instruction: [
        `本幕负责“承”。接着上幕最后的动作写。对手用已掌握的线索改变局面，迫使主角调整选择。对白不凑轮次，不换人复述威胁，停在关键选择前。`,
        formatBeatDirective(1),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
    {
      title: '第 3 幕 · 关键抉择与转折',
      ratio: 0.28,
      instruction: [
        `本幕负责“转”。实际演出主角的选择、使它奏效的前因和付出的代价。若有援手，写出他凭什么介入，又改变了哪一步。日常/呼吸期/查案/感情推进可落在发现、取舍或关系变化上。`,
        formatBeatDirective(2),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
    {
      title: '第 4 幕 · 战果兑现与章末断章钩',
      ratio: 0.22,
      instruction: [
        openingClosingLine,
        `本幕负责“合”。只写转折带来的新后果，输赢按细纲，不强求对手认输或他人喝彩。${cliffhangerSource}留下一个具体疑问，不另切视角讲完后续部署。`,
        formatBeatDirective(3),
      ]
        .filter((s) => s.length > 0)
        .join('\n'),
    },
  ];
}
