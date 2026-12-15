import type { ChapterBeat } from '../../../shared/types';

export function buildExtendedChapters(
  baseThree: readonly ChapterBeat[],
  targetCount: number,
  genreLabel: string,
  worldTitle: string,
  gfSourceTitle: string,
): ChapterBeat[] {
  const result = baseThree.slice(0, 3).map((ch) => ({ ...ch }));
  if (targetCount <= 3) {
    return result;
  }

  const extraTemplates: Omit<ChapterBeat, 'chapterNo'>[] = [
    {
      title: `第4章：首战余波扩散，高层势力连夜下场试探`,
      hook: `前三章的骚操作彻底传开，原本高高在上的上位势力派出心腹前来“礼貌”摸底。`,
      conflict: `来者明面递橄榄枝、暗地设鸿门宴，试图摸清主角底牌并顺手吞掉刚到手的筹码。`,
      payoff: `主角将计就计，用${gfSourceTitle ? `融合自《${gfSourceTitle}》的` : ''}信息差外挂反套出对方底线，当众反客为主拿到更高权限与稀缺资源。`,
      memeLine: `“谈合作可以，先把你藏袖子里的杀招收一收——价格我按双倍算。”`,
    },
    {
      title: `第5章：新副本/试炼开启，小反派组团送经验`,
      hook: `主线第一个大型舞台（大比/副本/竞标/秘境）正式开启，赌注直接拉满。`,
      conflict: `各方天才与旧怨反派联手针对主角，在规则边缘疯狂使绊子，试图把主角踢出局。`,
      payoff: `主角精准卡住规则漏洞，一波逆向操作让全员看傻，不仅稳居第一，还顺手截胡了原本属于原反派的核心机缘。`,
      memeLine: `“规则里只写了不能破坏场地，可没写不能把你们全员打包送出场外吧？”`,
    },
    {
      title: `第6章：隐藏危机浮出水面，金手指解锁二阶形态`,
      hook: `就在主角以为稳拿奖励时，舞台深处突然异变，超出所有人预料的幕后黑手留下的后手启动。`,
      conflict: `常规战力全部失效，先前嘲讽主角的精英们瞬间崩盘求救，局势濒临失控。`,
      payoff: `主角凭借前置伏笔触发外挂二阶升级，用极低代价反向接管核心机制，在绝境中打出一场碾压级翻盘。`,
      memeLine: `“急什么？这玩意儿的说明书，刚好就在我脑子里。”`,
    },
    {
      title: `第7章：幕后大佬误判局势，反向脑补推高主角地位`,
      hook: `危机平息后，更高位阶的神秘人物复盘现场痕迹，误以为主角背后站着隐世级存在。`,
      conflict: `昔日轻视主角的家族/宗门/上级试图强行摘桃子，却撞上大佬亲自登门示好。`,
      payoff: `主角不费吹灰之力完成身份跃迁，摘桃者当场社死被清算，主角拿到进入下一张大地图的通行证。`,
      memeLine: `“误会？不，他们既然乐意脑补，那就按最高规格把礼单收下。”`,
    },
    {
      title: `第8章：旧地图清算与伙伴集结，立稳核心班底`,
      hook: `离开新手区前，开篇埋下的核心恩怨终于迎来总清算。`,
      conflict: `幕后推手不甘失败，孤注一掷动用底牌反扑，同时牵连到主角身边关键配角。`,
      payoff: `主角亮出完整组合技彻底碾碎对手布局，既护住自己人，又收服强力配角加入阵营，爽感与情绪价值双满。`,
      memeLine: `“动我的人之前，你至少该先打听一下我的报复清单排到第几页了。”`,
    },
    {
      title: `第9章：跨出新手区，新世界法则下的首次降维反杀`,
      hook: `踏入更广阔的${genreLabel}主舞台，原本的常识被彻底刷新，新对手自带降维优越感。`,
      conflict: `新地盘的“地头蛇”把主角当成乡下来的土包子，试图拿本地潜规则立下马威。`,
      payoff: `主角反手掀桌，用对方最引以为傲的规则完成教科书式反打脸，一夜之间在新地图打响名号。`,
      memeLine: `“你们这儿的规矩挺讲究，可惜从今晚起，得改按我的版本来。”`,
    },
    {
      title: `第10章：第一卷小高潮收网，抛出世界观终极悬念`,
      hook: `第一卷核心矛盾迎来阶段性总爆发，围绕《${worldTitle}》的核心秘密首次揭开一角。`,
      conflict: `多方势力同时入场角力，真正的幕后大Boss首次投下阴影，给出无法拒绝的生死抉择。`,
      payoff: `主角用一场极具想象力的破局拿下第一卷大胜，并锁定贯穿全书的终极目标，强力拉高后续追读留存。`,
      memeLine: `“原来真正的棋盘才刚铺开——挺好，正好手痒了。”`,
    },
  ];

  const needed = Math.min(10, Math.max(3, targetCount)) - 3;
  for (let i = 0; i < needed && i < extraTemplates.length; i += 1) {
    result.push({
      chapterNo: i + 4,
      ...extraTemplates[i],
    });
  }
  return result;
}
