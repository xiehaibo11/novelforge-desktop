// 立项防低质与防同质化体检：对照番茄「80%经典框架 + 20%微创新 + 真实代价 + 开篇单主角精简」标准自动输出可改进预警。
import type { ProjectSettingProposal } from '../../../shared/types';
import { diagnoseChapterTitle } from '../../../shared/chapterTitle';
import { isClicheAiCharacterName, isGarbageOrTitleOnlyName } from '../writer/characterFilter';

const CLICHE_GOLDFINGER_RE =
  /签到|打卡|每日领取|抽奖|无限返利|无敌系统|挂机升级|呼吸就变强|开局满级|万倍返还|百倍暴击/;

const COST_OR_TRIGGER_RE =
  /代价|限制|冷却|反噬|扣除|消耗|风险|暴露|条件|必须|惩罚|失败|折损|绑定|门槛|次数|倒计时|上限|排异|寿命|寿元/;

const OPENING_CRISIS_RE =
  /绝境|危机|逼|欠|死|贬|冤|陷|赌|查|限|逃|救|压|考|案|夺|毁|退婚|除名|流放|问斩|灭门|倒计时|债|撤保|顶替/;

/** 番茄 2026 标签槽位上限（主分类 1 + 主题/角色/情节各最多 2 = 最多 7 个）与互斥标签对 */
const MAX_FANQIE_STYLE_TAGS = 7;
const MAX_FANQIE_TITLE_CHARS = 15;
const CONFLICTING_TAG_PAIRS: ReadonlyArray<readonly [RegExp, RegExp, string]> = [
  [/^穿越$/, /^重生$/, '「穿越」与「重生」'],
  [/^(?:历史古代|历史脑洞|古代)$/, /^未来$/, '「古代/历史」与「未来」'],
  [/^无女主$/, /^(?:单女主|多女主)$/, '「无女主」与「单/多女主」'],
  [/^无系统$/, /^(?:系统流|签到变强)$/, '「无系统」与「系统/签到」'],
];

/** 扫描立项提案的同质化与低质风险，返回面向作者的具体预警清单（空数组表示通过） */
export function inspectProposalQuality(proposal: ProjectSettingProposal): string[] {
  const warnings: string[] = [];
  const bareTitle = proposal.title.replace(/^《|》$/g, '').trim();
  const gf = proposal.goldenFinger.trim();
  const premise = proposal.premise.trim();
  const innovation = proposal.innovationHook?.trim() ?? '';

  if (bareTitle.length > MAX_FANQIE_TITLE_CHARS) {
    warnings.push(
      `书名含标点共 ${bareTitle.length} 字，超过番茄多书名实验 ${MAX_FANQIE_TITLE_CHARS} 字上限，建议精简至 8–15 字内。`,
    );
  }

  const cleanTags = Array.from(new Set((proposal.styles ?? []).map((s) => s.trim()).filter(Boolean)));
  if (cleanTags.length > MAX_FANQIE_STYLE_TAGS) {
    warnings.push(
      `作品标签共 ${cleanTags.length} 个，超出番茄 2026 标签上限（主分类 1 + 主题/角色/情节各最多 2 = 7 个），建议精简聚焦核心受众。`,
    );
  }
  for (const [aRe, bRe, pairLabel] of CONFLICTING_TAG_PAIRS) {
    if (cleanTags.some((t) => aRe.test(t)) && cleanTags.some((t) => bRe.test(t))) {
      warnings.push(`标签同时包含互斥项 ${pairLabel}，易导致番茄推荐算法受众错配，建议只保留符合正文的核心标签。`);
      break;
    }
  }

  if (gf.length < 24) {
    warnings.push('金手指设定过短，建议写清「触发条件 + 差异化能力 + 限制或代价」三要素，避免中后期写崩。');
  } else if (CLICHE_GOLDFINGER_RE.test(gf) && !COST_OR_TRIGGER_RE.test(gf)) {
    warnings.push(
      '金手指偏向常见「签到/系统/暴击」模板且缺少触发门槛或反噬代价，易落入同质化低质流：建议补充「必须解决什么冲突才能触发」及「失手/滥用的真实代价」。',
    );
  } else if (!COST_OR_TRIGGER_RE.test(gf)) {
    warnings.push('金手指未写明阶段上限、冷却或反噬代价，连载中后期容易无敌平推失去悬念。');
  }

  if (innovation.length < 10) {
    warnings.push('尚未提炼「微创新卖点」：建议明确写出一句比同类热门书多出的 20% 机制反转或人设反差。');
  }

  if (premise.length < 60 || !OPENING_CRISIS_RE.test(premise)) {
    warnings.push('核心脑洞缺少迫在眉睫的开局危机（300 字内必须面对的麻烦、要保住什么、谁在拦他），容易写慢热流水账。');
  }

  const chars = proposal.starterCharacters ?? [];
  const validChars = chars.filter((c) => !isGarbageOrTitleOnlyName(c.name));
  const hasProtagonist = validChars.some((c) => c.role === 'protagonist');
  if (!hasProtagonist) {
    warnings.push('尚未立住核心主角卡：开书至少明确 1 位真实姓名的主角及其核心诉求、软肋与行为底线。');
  }
  const clicheNames = validChars
    .map((c) => c.name.trim())
    .filter((name) => isClicheAiCharacterName(name));
  if (clicheNames.length > 0) {
    warnings.push(
      `初始角色「${clicheNames.join('、')}」属于 AI 网文高频撞车模板名，易触发同质化与拒签风险，建议换用贴合时代与阶层的接地气真名。`,
    );
  }
  if (validChars.length > 2) {
    warnings.push(
      `开书前预塞了 ${validChars.length} 个角色，番茄平台教程建议开篇精简人物（优先只立住 1 位主角，其余配角随剧情开写自然出场并自动建卡），避免提前堆积工具人。`,
    );
  }

  const chaps = proposal.starterChapters ?? [];
  if (chaps.length > 0) {
    const titleReasons = Array.from(new Set(chaps.flatMap((ch) => diagnoseChapterTitle(ch.title))));
    if (titleReasons.length > 0) {
      warnings.push(`初始章节标题不合规：${titleReasons.slice(0, 2).join('；')}。`);
    }
    const missingHook = chaps.some((ch) => !(ch.hook && ch.hook.trim().length >= 4));
    if (missingHook) {
      warnings.push('黄金开篇细纲有章节缺少明确的章末悬念钩子，建议每章兑现小爽点后抛出新麻烦或两难抉择。');
    }
  }

  return warnings.slice(0, 6);
}
