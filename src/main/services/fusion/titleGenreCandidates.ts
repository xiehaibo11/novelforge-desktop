// 仅从当前蓝图取词。引号里的专名可跨题材使用，词表只能识别原文已有的词，不能凭分类添加设定。
import type { FusionBlueprint } from '../../../shared/types';
import { isShortBookTitle } from '../../../shared/bookTitle';
import { GENERIC_GENRE_TOKENS, TITLE_STOP_PHRASES } from './titleTokens';

export type TitlePlot = Pick<FusionBlueprint, 'logline' | 'goldenFinger' | 'worldRule' | 'goldenThreeChapters'> & {
  readonly protagonistCard?: string;
};
export interface PlotTerm { readonly word: string; readonly kind: string; readonly weight: number }

export function plotText(plot: TitlePlot): string {
  const opening = plot.goldenThreeChapters.slice(0, 3).flatMap((ch) => [ch.title, ch.hook, ch.conflict, ch.payoff]);
  return [plot.logline, plot.goldenFinger, plot.worldRule, plot.protagonistCard ?? '', ...opening]
    .map((s) => (typeof s === 'string' ? s : '').slice(0, 1600).replace(/《[^》]*》/g, ' ')
      .replace(/【[^】]*权重[^】]*】/g, (tag) => tag.replace(/^【|（.*$/g, ''))
      .replace(/【[^】]*(?:融合|题材|自由|机制|权重|规则|世界观|体系|专属)[^】]*】/g, ' ').replace(/第\d+章[：:]?/g, ''))
    .join('\n');
}

const vocabulary: readonly [string, string][] = [
  ['地点', '山门 试剑坪 执事堂 丹房 废丹房 药铺 武堂 剑阁 客栈 禁区 旧城 古城 边城 孤城 王城 渡口 老街 码头 孤岛 车站 灯塔 公寓 医院 纸扎铺 衙门 县库 朝堂 工坊 矿场 废土 星际 安全区 避难所'],
  ['异象', '灰雾 灰潮 黑雨 血月 永夜 雾潮 长夜 极夜 夜雨 天灾 寒潮 怪潮 回声 雷火 天劫 雷劫 灵潮 暗潮 潮汐 倒计时 暴雪 黄昏'],
  ['器物', '熔炉 丹炉 残鼎 药鼎 剑匣 剑谱 古剑 外放契 残卷 秘卷 大阵 残篇 灵脉 天道源码 源码终端 热更新终端 功法 秘术 残功 废丹 药渣 古碑 图鉴 禁书 契约 阴契 纸人 黄纸 守则 红笔 免死条款 门牌 住户证 账本 名册 档案 遗书 船票 车票 时钟 密室 支票 婚约 离婚协议 白银 盐铁 精盐 粮仓 星舰 机甲 芯片 矿脉 词条 面板 源码 补丁 暗箱 违约金 读心弹幕 移动堡垒 战甲 弹幕 秘境 废丹窑'],
  ['身份', '守夜人 摆渡人 赶尸人 赊刀人 巡夜人 观星师 掌灯人 剑客 剑修 术士 学徒 药师 刀客 女官 账房 师爷 庶子 寒门 掌门 魔尊 架构师 程序员 合伙人 继承人 房客 住户 证人 法医'],
  ['主线', '问剑 试剑 剑意 剑道 道骨 道脊 灵根 真罡 悟道 破境 香火 命格 煞气 雾煞 剑诀 心声 读心 错嫁 退婚 重逢 暗恋 旧梦 心动 退场 归来 失踪 归途 禁令 免死 归零 回档 读档 回滚 死循环 热更新 天道 数据化 资本 商战 破产 神格 商机 交易 愿力 剑道悟性 悟性 夜班 零点 末班 末日 旧世界 乱世 王朝'],
];

export function isSpecific(word: string): boolean {
  return isShortBookTitle(word) && !TITLE_STOP_PHRASES.has(word) && !GENERIC_GENRE_TOKENS.has(word) &&
    !/^(?:规则|主角|底牌|武者|世界|命运|力量|修炼|能力|成长|战斗|觉醒|危机|隐藏|高阶|提纯|真相|上限|天才|废材|无名|普通人|秘术|残篇|灵根|兵器|饭馆|生产环境|数据化|新世界|半夜|左肋漏气|退场|功法|白银|城市|商机|自动掉线|触发|降临|金句|升阶|成长线|逆天悟性|火毒反噬)$/.test(word) &&
    !/自动掉线|权重|密度|专属|底牌|世界法则|玩梗|自由融合|玄幻仙侠|悬疑规则怪谈|历史权谋|科幻末世|程序员穿书|独特|高概念|体系|设定|法则说明|主线|机制|简介|剧情|示例|话术|样本|核心|阶段|故事|等级|冲突|人设|背景|梗概|规则漏洞|角色|技能|诸天万界|不容|不得|不可|严禁|导致|触发|消耗/.test(word);
}

export function collectPlotTerms(text: string): PlotTerm[] {
  const terms = new Map<string, PlotTerm>();
  const lead = text.split('\n')[0];
  function add(word: string, kind: string, base: number): void {
    if (!isSpecific(word) || !text.includes(word)) return;
    const weight = base + (lead.includes(word) ? 6 : 0) + Math.min(5, text.split(word).length - 2);
    if ((terms.get(word)?.weight ?? -1) < weight) terms.set(word, { word, kind, weight });
  }
  for (const m of text.matchAll(/[「【“『]([\p{Script=Han}0-9]{2,8})[」】”』]/gu)) {
    const word = m[1].replace(/^[半一两三][枚颗把座间]/, '');
    if (/毁天灭地|禁止|不准|你|我|他|她|是|了|怎么|什么|必须|不许|的|不要|^最|^神级/.test(word)) continue;
    const strippedTool = word.replace(/(?:图鉴|图谱|系统|面板|手册|档案)$/, '');
    if (strippedTool !== word && strippedTool.length >= 2) {
      // 仅对明确带「图鉴/系统/面板/手册/档案」后缀的外挂本体标为「核心器物」，严禁把任意 5 字状态词或俗语误标成器物
      add(strippedTool, '核心器物', 18);
    } else if (word.length <= 5) {
      // 6–8 字带引号短语多为口诀、规矩或说明词，不直接抓取充当书名
      add(word, '专名', 13);
    }
  }
  // 明确标注名称的设定也能识别词表之外的专名。
  for (const m of text.matchAll(/(?:名叫|名为|称作|唤作|人称|号称)([\p{Script=Han}]{2,6})(?=的|[，。；\s]|$)/gu)) {
    add(m[1].replace(/的.+$/, ''), '专名', 14);
  }
  // 对未加引号的地名、堂号、法器等，要求有词首边界和重复出现的证据。
  for (const m of text.matchAll(/(?:^|[，。；、：\s的在入到从于由去回往或与和被守住赴])([\p{Script=Han}]{2,3}?(?:武堂|渡口|书院|药铺|剑宗|王朝|公寓|残鼎|熔炉|小院|城|镇|界|堂|阁|寨|村|寺|窑|馆|楼|坊|宗|山|铺|港|门|河|局|殿|陵|宫|岛|谷|丸|弹|诀|剑|鼎|塔|符|刀|印|阵))/gu)) {
    const word = m[1].replace(/^[半一两三][枚颗把座间]/, '');
    if (/^[为让随靠能一这那有使是上下把将天地内外所]|[世界道各诸]界|门派|[出修通进入]门|上山|穿越|出现|城市|当场|眼前|自己|[第的了在着]|破局|^.+[来打卖改取炼搓靠凭]$/.test(word)) continue;
    if (text.indexOf(word) !== text.lastIndexOf(word) || /^[一二三四五六七八九十]+品/.test(word)) add(word, '故事专名', 12);
  }
  for (const [kind, words] of vocabulary) for (const word of words.split(' ')) add(word, kind, 5);
  return [...terms.values()].sort((a, b) => b.weight - a.weight).slice(0, 32);
}

// 离线组合按语义匹配，两个词都必须实际出现在同一份蓝图。优先选能表达设定的搭配。
const pairs: readonly [string, string][] = [
  ['灰潮|黑雨|永夜|极夜|末日|长夜|血月|灰雾|废土|旧城|孤岛', '公寓|渡口|守夜人|摆渡人|灯塔|档案|禁区|守则|熔炉|矿场|账本|列车|避难所|堡垒'],
  ['雷火|赤铁|天道|星火|剑意', '熔炉|丹炉|残鼎|剑谱|秘卷|残篇'],
  ['山门|外门|禁区', '试剑|问剑|秘术|破境'], ['香火', '愿力|神格|破境'], ['剑道', '残篇|秘术'],
  ['禁区', '香火'], ['永夜', '禁区|剑意|守则'], ['香火', '剑意'], ['剑道', '悟性'],
  ['天道|灵脉|宗门|魔尊|修仙界', '回滚|源码|补丁|死循环|热更新'],
  ['乱世|寒门|边城', '账本|工坊|庶子|师爷'], ['盐铁|县库', '账本'], ['盐铁', '王朝'],
  ['公寓|禁区|住户', '守则|档案|名册|禁令'],
  ['末班|零点|午夜|最后一班', '渡船|船票|渡口|列车|车站|来信|倒计时|禁区|堡垒|战甲'],
  ['退婚|离婚', '协议|账单|剧本'],
  ['听见', '心声'], ['读心', '契约|剧本'], ['重逢', '倒计时'],
  ['双界|跨界', '商战|交易|账本|资本|矿脉'],
  ['资产|阶层', '跃迁'], ['财富', '阶梯'], ['隐藏|神级|矿脉', '词条'], ['数据', '神格|矿脉'], ['地下', '交易|矿脉|账本'],
  ['资本|职场', '暗箱|筹码|合伙人'], ['暗箱', '交易'], ['双倍', '违约金|补偿'],
  ['超凡', '评级|面板'], ['最后的', '筹码|合伙人|守夜人'],
];

export function plotPairs(text: string): string[][] {
  const results: string[][] = [];
  for (const [first, second] of pairs) {
    for (const a of first.split('|').filter((w) => text.includes(w))) {
      for (const b of second.split('|').filter((w) => text.includes(w))) {
        if (a !== b && a.at(-1) !== b[0]) results.push([a, b]);
      }
    }
  }
  return results;
}
