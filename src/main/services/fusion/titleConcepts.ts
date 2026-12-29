// 从同一句中确认主角做什么、作用于什么。允许缩写出原文没有连写的职业名。
import type { TitlePlot } from './titleGenreCandidates';

interface Craft {
  readonly action: RegExp;
  readonly object: RegExp;
  readonly verb: string;
  readonly noun: string;
}

const crafts: readonly Craft[] = [
  { action: /提纯|炼化|熔炼|淬炼/, object: /雾煞|妖煞|煞气|阴煞|邪煞/, verb: '炼', noun: '煞' },
  { action: /收集|采集|拾取|回收/, object: /梦境|梦碎片|残梦|旧梦/, verb: '拾', noun: '梦' },
  { action: /修补|缝补|修复/, object: /梦境|残梦|噩梦/, verb: '补', noun: '梦' },
  { action: /修补|修复|重缝/, object: /旧照片|老照片|相片|底片/, verb: '修', noun: '影' },
  { action: /看守|守护|值守/, object: /灯塔|长明灯|引魂灯|命灯/, verb: '守', noun: '灯' },
  { action: /打捞|捞取/, object: /尸体|遗体|浮尸/, verb: '捞', noun: '尸' },
  { action: /运送|押送|护送/, object: /官盐|私盐|盐船/, verb: '运', noun: '盐' },
  { action: /锻造|铸造|重铸/, object: /断剑|残剑|古剑|长剑|剑胚/, verb: '铸', noun: '剑' },
  { action: /追踪|追捕|追逐/, object: /风暴|龙卷风|台风/, verb: '追', noun: '风' },
  { action: /测绘|绘制|绘出/, object: /星图|星轨|星空/, verb: '绘', noun: '星' },
];

export interface TitleConcept {
  readonly name: string;
  readonly evidence: string[];
  readonly reason: string;
}

export function signatureCrafts(plot: TitlePlot): TitleConcept[] {
  const clauses = [plot.logline, plot.goldenFinger].flatMap((s) =>
    s.slice(0, 1600).replace(/《[^》]*》/g, '').split(/[。！？；，、\n]/u));
  const result: TitleConcept[] = [];
  for (const { action, object, verb, noun } of crafts) {
    for (const clause of clauses) {
      const act = action.exec(clause);
      const target = object.exec(clause);
      if (!act || !target || Math.abs(act.index - target.index) > 10) continue;
      if (/禁止|不再|无法|不能|不会|拒绝|严禁|从未|传说|试图|反派|敌人|对手|未能/.test(clause)) continue;
      // 倒装限定为“把…提纯”“雾煞经炼化”等，避免把环境误认作加工对象。
      if (act.index > target.index && !/(把|将|用|对|经|被|拿|以)/.test(clause.slice(0, act.index))) continue;
      result.push({
        name: verb + noun + '人', evidence: [act[0], target[0]],
        reason: '从主角“' + act[0] + target[0] + '”的本事取名，点出人物身份。',
      });
      break;
    }
  }
  return result;
}
