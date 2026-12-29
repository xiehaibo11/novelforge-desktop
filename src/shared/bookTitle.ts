import type { TitleIdea, TitleUniquenessReport } from './schema/title';

// 番茄作家课堂 7186865162572267580 建议 15 字以内。2–8 字是本应用的短书名偏好，
// 仅用于自动候选，不限制作者手填的作品名，也不影响章节标题。
export const SHORT_BOOK_TITLE_RULES =
  '书名在故事设定和细纲完成后再拟。优先3–6字，限2–8字，不带标点、副标题或书名号。' +
  '从本书主线提炼一个有记忆点的专名、关键器物、地点、身份或核心矛盾，读起来像书名。' +
  '优先考虑能贯穿结局的主角身份、反复出现的关键物或世界专名。把主角在做的事凝练成称谓。' +
  '用梗概、世界规则、能力中的词组合意象。不要用只出现一次的消耗品、招式、首章事件概括整本书。' +
  '不要广告口号、对仗文案、台词、反问、开局反手、我靠…无敌等句式。不要借原书名、虚构战绩或堆题材标签。' +
  '候选之间换角度，不做同词换后缀。只交有剧情依据的名字，最多6个，宁缺毋滥。';

export function bookTitleBody(title: string): string {
  return title.trim().replace(/^《([^《》]+)》$/u, '$1').trim();
}

const SLOGAN = /开局|开挂|反手|竟是|逆天|称霸|碾压|全城|炸翻|杀疯|出世|封神|掀翻|崛起|争霸|登顶|觉醒后|秒杀|我靠|我用|我在|我竟|我把|我的|只有我|唯我|唯有我|别人|嫌我|别跟|让你|谁让|居然|竟然|连夜|震惊|全网|全员|排长队|哭了|打脸|打爆|逆袭|无敌|爆款|暴富|最强|满级|吊打|横推|镇八荒|掀桌|一路|直接|成神|成巨擘|爽文|金手指|^从.+到|^靠|^重生之|^第.+章/;
export function isShortBookTitle(title: string): boolean {
  const text = bookTitleBody(title);
  return /^[\p{Script=Han}0-9]{2,8}$/u.test(text) && /\p{Script=Han}/u.test(text) &&
    !SLOGAN.test(text) && !/^(.{1,4})\1+$/u.test(text);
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
