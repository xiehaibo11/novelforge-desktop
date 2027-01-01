// 写书自动建卡人物过滤与别称归并纯函数：落实番茄课堂「精简群像、立体配角、不把炮灰/称谓建卡」规范。
import type { CharacterCard, CharacterRole } from '../../../shared/types';
import { isPlaceholderCharacterName } from './titleAnchors';

/** 单章自动沉淀新角色卡上限（与正文提示词「一章最多新添 1 个具名人物」对齐，留 1 个余量给开篇/换卷双人物登场） */
export const MAX_AUTO_NEW_CHARACTERS_PER_CHAPTER = 2;

/** AI 网文超高频撞车模板人名黑名单（易被平台审核与读者一眼判为同质化套壳） */
export const CLICHE_AI_CHARACTER_NAMES = new Set([
  '陆沉舟', '顾行舟', '陆行舟', '沈沉舟', '傅沉舟',
  '沈砚之', '沈砚', '沈观澜', '沈知微', '沈长老', '沈清秋', '沈少卿', '沈玉衡',
  '苏明月', '苏青禾', '苏清浅', '苏清寒', '苏晚晴', '苏沐橙', '苏婉儿',
  '林默', '林清寒', '林知夏', '林婉儿', '林尘', '林枫',
  '叶枫', '叶辰', '叶凡', '叶尘',
  '萧炎', '萧尘', '萧寒', '楚河', '楚尘',
  '顾清寒', '顾长风', '顾渊', '顾景辰', '傅砚深', '温知意',
  '墨渊', '墨渊老祖', '陆承泽', '赵虎', '周正明', '陆崇礼',
]);

/** 跨模块共用的去 AI 重名与反工具人命名规则 */
export const CLICHE_AI_NAMING_PROMPT_RULE =
  '严禁使用 AI 网文高频重名（如陆沉舟、顾行舟、沈砚之、沈长老、苏明月、苏青禾、苏清浅、林默、林婉儿、叶辰、叶枫、顾清寒、傅砚深等），禁止套用“姓苏女搭档 + 姓沈护短大佬”固定模板；新人物按时代与阶层起接地气、有生活气息的真名，并避免复用前作角色名。';

/** 判断姓名是否命中 AI 高频烂大街模板人名 */
export function isClicheAiCharacterName(rawName: string): boolean {
  return CLICHE_AI_CHARACTER_NAMES.has(rawName.trim());
}

/** 常见非人名正文碎片、器物或动作副词（旧正则与模型偶发误抽） */
const NON_PERSON_WORDS = new Set([
  '冷冷', '闻言', '左手', '右手', '左掌', '右掌', '双手', '沙哑', '强撑着', '干瘪的', '阴狠',
  '古炉', '余烬', '封骨印', '石壁', '车厢', '姜汤味', '连她', '连他', '都要', '那尊炉', '师姐',
  '众人', '旁人', '路人', '黑影', '人影', '来人', '那人', '此人', '老者', '少年', '少女', '男子', '女子',
]);

/** 泛称身份/职业后缀：前面若只是修饰词而非真实姓名，绝不建角色卡 */
const GENERIC_ROLE_ONLY_RE =
  /^(?:(?:黑衣|白衣|灰袍|青袍|红衣|紫衣|锦衣|白甲|玄甲|守门|看门|值夜|账房|巡城|官府|京都|外门|内门|东厢|西市|巷口|街坊|酒楼|茶楼|青柳堂|铁拳堂|黑石堂|赤霄)?(?:男|女|老|小|大|副|总|首席|领头)?(?:掌柜|店小二|小二|差役|衙役|官差|护卫|护院|暗卫|死士|士兵|卫兵|甲士|侍女|丫鬟|老仆|仆役|家丁|杂役|门童|弟子|管事|执事|长老|堂主|少主|宗主|掌门|师兄|师姐|师弟|师妹|太监|狱卒|驿卒|船夫|纤夫|小贩|摊主|书办|录事|库书|伙计|轿夫|镖师|将军|统领|副官|哨官|旗官|伍长|什长|百户|千户|巡察使|主簿|同知|大夫|郎中|药师|首领|头目|刺客|杀手|贼人|强盗|路人甲|路人乙|龙套|炮灰|老板|经理|总监|秘书|助理|保安|司机|房东|医生|护士|老师|先生|老人|老者|老头|老妇|婆婆|大汉|汉子|壮汉|青年|少年|少女|女子|男子|黑衣人|神秘人))$/;

/** 正文碎词特征（如「干瘪的」「强撑着」「戚六从」「石头比」「印收回」） */
const PROSE_FRAGMENT_RE =
  /[的着了呢吗吧呀嘛从往比摇]|^(?:连|都|那尊|这尊|那块|这块|一把|一只|一根|一道|半个|几个)|^(?:左|右|双|单)(?:手|掌|脚|臂|肩|眼|耳)$/;

/** 姓氏 + 官职/身份敬称（如「赵执事」「聂大人」「陈师兄」「钱掌柜」） */
const SURNAME_HONORIFIC_RE =
  /^([\u4e00-\u9fa5])(执事|大人|先生|师兄|师姐|师弟|师妹|管事|掌柜|少爷|小姐|公子|姑娘|长老|堂主|副堂主|少主|主事|主验|主簿|同知|统领|副官|什长|百户|千户|护法|护院|护卫|差役|小二|伙计|药师|大夫|郎中|老头|老者|婆婆|老妇|老板|经理|总|董|叔|伯|姨|婶|婆|哥|姐|爷|奶)$/;

/** 一次性炮灰 / 围观龙套 / 当章退场特征 */
const DISPOSABLE_OTHER_RE =
  /已死|身亡|被杀|斩杀|伏诛|毙命|气绝|围观|起哄|路过|旁观|传话|报信|跑腿|炮灰|龙套|本章无台词|再无戏份|溜走|逃窜/;
const INSTANT_DEAD_ANTAGONIST_RE =
  /当场毙命|一招斩杀|已身亡|被斩杀|当场伏诛|气绝身亡|已死|身死当场/;

/** 角色已身亡或永久退场标记：用于召回排序降权，避免死人挤占活跃槽位 */
const RETIRED_STATE_RE =
  /【已退场】|【已身亡】|已身亡|气绝身亡|被斩杀|当场伏诛|永久下线|彻底退场|彻底下线|已死/;

const AUTO_NOTES_NOISE_RE =
  /(?:由第\d+章记忆账本自动抽取沉淀。?|由融书蓝图[^。]*。?|由写作工坊自动[^。]*。?|（立项生成于[^）]*）|（第\d+章自动建卡）)/g;

/** 判断名字是否为占位词、正文碎片或纯身份泛称（绝不入角色卡） */
export function isGarbageOrTitleOnlyName(rawName: string): boolean {
  const name = rawName.trim();
  if (name.length < 2 || name.length > 8) return true;
  if (isPlaceholderCharacterName(name)) return true;
  if (/[\d\s，,。！？!?：:；;“”"'《》【】()（）·—…\-]/.test(name)) return true;
  if (NON_PERSON_WORDS.has(name)) return true;
  if (PROSE_FRAGMENT_RE.test(name)) return true;
  if (GENERIC_ROLE_ONLY_RE.test(name)) return true;
  return false;
}

/** 将「赵执事」「聂大人」「陈师兄」等称谓别称归并到已有完整姓名角色卡 */
export function resolveExistingCharacterName(
  rawName: string,
  existing: readonly CharacterCard[],
): string | null {
  const name = rawName.trim();
  if (!name) return null;
  const exact = existing.find((c) => c.name.trim() === name);
  if (exact) return exact.name;

  const match = name.match(SURNAME_HONORIFIC_RE);
  if (!match) return null;
  const [, surname, honorific] = match;
  const fullNameCandidates = existing.filter((c) => {
    const cn = c.name.trim();
    return cn.startsWith(surname) && cn.length >= 2 && cn.length <= 4 && !SURNAME_HONORIFIC_RE.test(cn);
  });
  if (fullNameCandidates.length === 1) {
    return fullNameCandidates[0].name;
  }
  if (fullNameCandidates.length > 1) {
    const titleMatched = fullNameCandidates.filter((c) =>
      `${c.archetype} ${c.notes}`.includes(honorific),
    );
    if (titleMatched.length === 1) return titleMatched[0].name;
  }
  return null;
}

export interface AutoCharacterCandidate {
  readonly name: string;
  readonly role: CharacterRole;
  readonly archetype: string;
  readonly currentState: string;
}

/** 自动建卡准入拦截：拦住伪人名、别称重复、泛称龙套与当章炮灰 */
export function isBlockedAutoCharacter(
  candidate: AutoCharacterCandidate,
  existing: readonly CharacterCard[],
): boolean {
  const name = candidate.name.trim();
  if (isGarbageOrTitleOnlyName(name)) return true;
  if (resolveExistingCharacterName(name, existing) !== null) return true;

  // 仅带姓氏+称谓的「配角/other」（如 钱掌柜、王护院、孙师兄）视为普通功能龙套，不污染角色库；
  // 重要 mentor/ally/antagonist（如 顾伯、沈长老、晏姑娘）在无重姓全名冲突时允许建卡。
  if (candidate.role === 'other' && SURNAME_HONORIFIC_RE.test(name)) return true;

  const combined = `${candidate.archetype} ${candidate.currentState}`;
  if (candidate.role === 'other' && DISPOSABLE_OTHER_RE.test(combined)) return true;
  if (candidate.role === 'antagonist' && INSTANT_DEAD_ANTAGONIST_RE.test(combined)) return true;
  return false;
}

export function isRetiredCharacterState(currentState: string): boolean {
  return RETIRED_STATE_RE.test(currentState);
}

/** 从角色备注中提取真实动机/软肋/关系摘要，去掉系统自动生成的模板后缀 */
export function formatCharacterBioSnippet(notes: string, maxLen = 96): string {
  const cleaned = notes.replace(AUTO_NOTES_NOISE_RE, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length < 4) return '';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}…` : cleaned;
}

export function rolePriority(role: CharacterRole): number {
  switch (role) {
    case 'protagonist':
      return 0;
    case 'ally':
      return 1;
    case 'mentor':
      return 2;
    case 'antagonist':
      return 3;
    default:
      return 4;
  }
}
