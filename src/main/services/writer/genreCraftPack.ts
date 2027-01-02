// 按题材自动匹配的网文实战技巧与竖屏体检工具（融合番茄官方教程与 oh-story 细分题材规则）。

interface CraftRuleSet {
  readonly match: RegExp;
  readonly label: string;
  readonly guidance: string;
}

const GENRE_CRAFT_PACKS: readonly CraftRuleSet[] = [
  {
    match: /历史|科举|权谋|朝堂|架空|三国|明|清|宋|唐|秦|汉/,
    label: '历史权谋 / 历史脑洞实战纪律',
    guidance:
      '1) 每场只抓 1–2 个定胜负的致命实数，别把查案写成像会计流水账单，多留市井活人感与各派脾气；2) 靠实物耗比、原卷印泥、水陆脚程与本朝律条反制，严禁喊现代口号或背百科科普官制；3) 关键破局后适时切上位对手（主官/权臣）冷静复盘并调整部署，拉满权谋压迫感；4) 若书名含签到/国运/天幕等脑洞卖点，每 2–3 章必给一次可见实效、判词变化或未来实学反差反馈，绝不让核心脑洞在中段隐身。',
  },
  {
    match: /玄幻|仙侠|高武|修仙|武侠|系统|升级/,
    label: '玄幻升级 / 系统脑洞实战纪律',
    guidance:
      '1) 严格守住境界差距、灵材稀缺与能力代价，靠信息差、底牌藏锋与实招破局；2) 换地图必换新规则压力与新资源门槛，忌数值平推失悬念；3) 每 2–3 章让核心脑洞或外挂规则触发新变化、新权限或新代价约束。',
  },
  {
    match: /都市|商战|职场|神豪|年代|重生|日常/,
    label: '都市逆袭 / 现实商战实战纪律',
    guidance:
      '1) 落回烟火气生活语境与真实行业流程门槛，靠时代信息差、规则漏洞与成本实利翻身；2) 对话短脆见血、利益落袋为安，忌长篇说教和霸总油腻标签。',
  },
  {
    match: /悬疑|推理|探案|惊悚|怪谈|刑侦/,
    label: '悬疑推理 / 规则探案实战纪律',
    guidance:
      '1) 线索前期先给正常态再显异常，把角色推测与已证实物证严格分开；2) 对质与揭底拆成“抛一条线索→对方反驳→追击”的短问答，严禁结尾整段演讲一次性倒空真相。',
  },
  {
    match: /言情|古言|现言|宅斗|宫斗|甜宠|双强|CP/,
    label: '言情双强 / 宅斗情感实战纪律',
    guidance:
      '1) 守住主角清醒底线与平视边界，去油腻而不磨平锋芒与张力；2) 感情与博弈并进，用具体行动选择和克制失态写心动，禁旁白直白播报感情进展。',
  },
];

/** 按本书风格标签与金手指拼出精简题材实战技巧块 */
export function buildGenreCraftBlock(styles: readonly string[], goldenFinger = ''): string {
  const haystack = `${styles.join(' ')} ${goldenFinger}`.trim();
  if (!haystack) return '';
  const picked = GENRE_CRAFT_PACKS.filter((p) => p.match.test(haystack)).slice(0, 2);
  if (picked.length === 0) return '';
  return [
    '【题材实战与脑洞兑现纪律】',
    ...picked.map((p) => `- ${p.label}：${p.guidance}`),
  ].join('\n');
}

const TIC_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
  ['指节敲案/敲木', /指节[^\n。！？]{0,10}敲/g],
  ['没抬头/头也不抬', /没抬头|头也不抬/g],
  ['顿了半拍/停了半拍', /(?:顿|停)了半拍/g],
  ['声音不高/语气平淡', /声音不高|语气平淡/g],
  ['深不见底/深邃眼眸', /深不见底|深邃的眼眸/g],
  ['深吸一口气', /深吸了?一口[^\n。！？]{0,6}气/g],
  ['嘴角勾起/微微上扬', /嘴角(?:微微)?(?:勾起|上扬)/g],
  ['指甲掐进掌心', /指甲[^\n。！？]{0,8}(?:刺破|掐进|嵌进|陷进)[^\n。！？]{0,6}掌心/g],
  ['惊出冷汗', /惊出[^\n。！？]{0,6}冷汗/g],
  ['茶盏歪泼', /(?:茶盏|茶碗|茶杯)[^\n。！？]{0,8}(?:一歪|泼湿|摔碎|滑落)/g],
];

/** 审稿前客观体检：统计手机竖屏段落厚度与高频招牌动作复读，供 AI 主编精准指正 */
export function inspectChapterStyleHealth(content: string): string {
  const paras = content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  if (paras.length === 0) return '';
  const totalChars = paras.reduce((s, p) => s + p.length, 0);
  const avgPara = Math.round(totalChars / paras.length);
  const thickParas = paras.filter((p) => p.length >= 120).length;
  const thickPct = Math.round((thickParas / paras.length) * 100);

  const ticHits: string[] = [];
  for (const [label, re] of TIC_PATTERNS) {
    const count = (content.match(re) || []).length;
    if (count >= 2) ticHits.push(`${label}×${count}`);
  }

  const notes: string[] = [
    `段落体检：共 ${paras.length} 段，段均 ${avgPara} 字，≥120 字大段 ${thickParas} 段（${thickPct}%）${avgPara >= 65 || thickPct >= 15 ? '【偏厚，手机竖屏易发闷，建议拆成 1–2 句短段】' : '【竖屏节奏良好】'}`,
  ];
  if (ticHits.length > 0) {
    notes.push(`高频小动作/套语复读：${ticHits.join('、')}（同一招牌动作不可章章或单章反复刷，避免读感机械）`);
  }
  return `【程序客观体检数据】\n- ${notes.join('\n- ')}`;
}
