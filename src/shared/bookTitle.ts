import type { TitleIdea, TitleUniquenessReport } from './schema/title';

// 番茄作家课堂 7186865162572267580 建议 15 字以内。4–6 字黄金档（限 2–8 字）是本应用的 IP / 国漫品牌短名标准，
// 仅用于自动候选，不限制作者手填的作品名，也不影响章节标题。
export const SHORT_BOOK_TITLE_RULES =
  '书名在故事设定和细纲完成后再拟，严格按【可打造长线大 IP、国漫动画番剧、手办/文创周边】的顶级品牌标准命名，必须有“营养”（一眼看出主角命运、核心反差、世界氛围或国漫海报画面，绝不能像干瘪的说明书词条）。' +
  '【字数黄金档】优先 4–6 字（如《诡秘之主》《道诡异仙》《十日终焉》《大奉打更人》《灵境行者》《深空彼岸》《夜的命名术》《凡人修仙传》《我不是戏神》），极强动词或高概念才用 2–3 字（如《斩神》《灵笼》《剑来》《遮天》），最多不超 8 字，不带标点、副标题或书名号，无生僻怪字、3 秒记住。' +
  '【四大高营养构名维度（每组候选须覆盖不同角度）】① 主角宿命身份 + 世界反差（看名就能想出主角手办与番剧人设，如《大奉打更人》《灵境行者》）；② 强反差高概念 / 冲突词组（把两个极具张力的意象撞出悬念，如《道诡异仙》《十日终焉》《诡秘之主》）；③ 强动词破局 / 国漫大片画面（自带片头动画气势，如《斗破苍穹》《吞噬星空》《斩神》《潮起墨渊》）；④ 有命运重量的核心图腾器物（如《黎明之剑》《灵笼》《宿命之环》）。' +
  '【四大“没营养废名”一票否决】① 严禁裸抛干瘪 2 字设定词、零件词或物理机制词（如“气轮”“镇潮”“异气叠压”“灵脉”——毫无情绪与画面感）；' +
  '② 严禁偷懒批量套壳「两字设定词 + 录/图/志/纪/印/传/诀」（如“叠潮录”“墨渊图”“叠潮印”——烂大街 AI 味假古风模板，整组候选最多允许 0–1 个，严禁连出）；' +
  '③ 严禁副作用冷却期（“焦脆反噬期”）、一次性消耗丹药（“纯阳灰纹丹”）、俗语判词改编（“一骨不容二火”）、脏臭残破词（“合炉骸”）；' +
  '④ 严禁广告口号/开局反手/我靠无敌体，严禁照搬参考原书名或堆题材标签。最多 6 个，宁缺毋滥。';

export function bookTitleBody(title: string): string {
  return title.trim().replace(/^《([^《》]+)》$/u, '$1').trim();
}

const SLOGAN = /开局|开挂|反手|竟是|逆天|称霸|碾压|全城|炸翻|杀疯|出世|封神|掀翻|崛起|争霸|登顶|觉醒后|秒杀|我靠|我用|我在|我竟|我把|我的|只有我|唯我|唯有我|别人|嫌我|别跟|让你|谁让|居然|竟然|连夜|震惊|全网|全员|排长队|哭了|打脸|打爆|逆袭|无敌|爆款|暴富|最强|满级|吊打|横推|镇八荒|掀桌|一路|直接|成神|成巨擘|爽文|金手指|^从.+到|^靠|^重生之|^第.+章/;

/** 拦截无法作为国漫/动画/周边 IP 的没营养碎片：副作用阶段、一次性消耗丹药、物理零件机制词、俗语判词、脏臭残破词 */
const NON_IP_TITLE_NOISE =
  /(?:反噬|冷却|虚弱|失控|衰退|副作用|后遗症|症状|隐患|阈值|周期|状态|机制|条件|限制|概率|占比|数值|倍率|叠压|加压|泄压|气压|压强|压差|气轮|气流|频次|效率|损耗|配比|参数)|(?:期|态|值|率|上限|下限)$|(?:糖丸|药丸|汤药|药膏|散剂|药渣|废丹|纹丹|灰丹|草药|丹药)$|(?:焦脆|溃烂|腐臭|脓血|尸斑|碎骸|炉骸|抽搐|痉挛|发黑|流脓|皮屑|呕吐|臭味|腥臭)|^一[\p{Script=Han}]不容二[\p{Script=Han}]$|^宁[\p{Script=Han}]不[\p{Script=Han}]$|^不[\p{Script=Han}]不[\p{Script=Han}]$/u;

export function isShortBookTitle(title: string): boolean {
  const text = bookTitleBody(title);
  return /^[\p{Script=Han}0-9]{2,8}$/u.test(text) && /\p{Script=Han}/u.test(text) &&
    !SLOGAN.test(text) && !NON_IP_TITLE_NOISE.test(text) && !/^(.{1,4})\1+$/u.test(text);
}

// 已通过番茄查重的建议优先，待查的其次，已知冲突留在末尾供换名。
export function orderTitleIdeas(
  ideas: readonly TitleIdea[], reportFor: (idea: TitleIdea) => TitleUniquenessReport | undefined,
): TitleIdea[] {
  const priority = (idea: TitleIdea): number => {
    const report = reportFor(idea);
    if (report?.status === 'duplicate' || report?.status === 'similar') return 2;
    return report?.status === 'unique' && report.checkedSources.some((s) => s.source === 'fanqie' && s.ok) ? 0 : 1;
  };
  return [...ideas].sort((a, b) => priority(a) - priority(b));
}
