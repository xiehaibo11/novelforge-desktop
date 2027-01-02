import type { FusionBlueprint } from '../../../shared/types';

const COMPOUND_SURNAME_LIST =
  '司马|欧阳|慕容|上官|诸葛|独孤|南宫|东方|西门|皇甫|尉迟|公孙|长孙|夏侯|宇文|轩辕|令狐|百里|端木|赫连|钟离|闻人|澹台';
const SINGLE_SURNAME_LIST =
  '林陈陆顾沈江周秦苏叶萧楚季程白宁许唐韩魏宋谢何罗梁郑冯于董曹袁邓傅曾彭吕卢蒋蔡贾丁薛阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金郝孔崔康毛邱史侯邵孟龙万段雷钱汤尹黎易常武乔贺赖龚文纪裴晏祁温景厉霍殷穆凌齐李王张刘赵杨吴孙徐郭柳颜胡高马朱';

const COMPOUND_SURNAME_RE = new RegExp(`^(?:${COMPOUND_SURNAME_LIST})`);
const SINGLE_SURNAME_RE = new RegExp(`^[${SINGLE_SURNAME_LIST}]`);

const NON_NAME_PREFIX =
  /^(?:核心|人设|性格|表面|外冷|冷静|主角|普通|全栈|毒舌|神秘|低调|重生|穿越|腹黑|高冷|咸鱼|反套路|天才|废柴|少年|少女|青年|男主|女主|档案|设定|身份|目标|风格|未知|暂无|待定|开局|导入|蓝图|背景|简介|测试|悬疑|玄幻|仙侠|都市|历史|科幻|末世|无限|高燃|杀伐|爽文|种田|权谋|无敌|系统|面板|金手指|真名|本名|姓名|名字|护短|笑面|狠辣|隐忍|底层|寒门|落魄|补船|船坞|账目|老柏|九曲|赤江|绑定|灵兽|齐声|齐刷|厉声|温热|温度|景物|白雾|白浪|江风|石墩|石桌|石块|金光|叶落|周遭|方才|常人|武者|夏夜|马车|马上|马蹄|高声|高台|高人|朱门|朱砂|胡言|胡说|胡乱|人群|众人|老者|大汉|妇人|女子|男子|书生|小工|赘婿|反派|对手|师父|掌柜|管事|船工|匠人|狠人|杀手|战神|杀神|世子|皇子|少主|公子|小姐)/;

const NON_NAME_SUFFIX =
  /(?:主角|人设|档案|设定|导入|蓝图|学徒|杂役|弟子|修士|反派|对手|角色|人物|模板|风格|规则|系统|面板|小工|书生|杀手|掌柜|管事|少主|公子|小姐|赘婿|皇子|世子|战神|杀神|狠人|老头|船工|匠人|小人物|账目控|船坞|码头|酒楼|客栈|宗门|长老|执事|灵兽|老龟|书吏|差役|护卫|侍卫|记仇|果断|果决|腹黑|逆袭|真名|本名|姓名|名字|剑客|刀客|剑修|刀修|散修|道士|和尚|乞丐|打工人|打工仔|老实人|女配|男配|配角|秀才|书童|孤儿|船夫|渔夫|渔民|镖师|木匠|铁匠|郎中|大夫|捕快|衙役|县令|知府|账房|农夫|猎户|车夫|伙计|小二|厨子|屠夫|医女|才女|侠客|刺客|游侠|控)$/;

const NON_NAME_EXACT = new Set([
  '白雾', '白浪', '白衣', '白发', '白骨', '白纸',
  '江风', '江面', '江水', '江边', '江岸',
  '石墩', '石桌', '石块', '石阶', '石门', '石板', '石柱', '石头',
  '金光', '金丹', '金银', '金牌', '叶落', '叶片',
  '周遭', '周围', '四周', '方才', '方向', '方式', '方法',
  '常人', '常态', '常规', '武者', '武功', '武道', '武器',
  '夏夜', '夏日', '夏天', '齐刷刷', '齐声', '厉声',
  '温热', '温度', '温柔', '温和', '温暖', '景物', '景色', '景象',
  '马车', '马上', '马蹄', '高声', '高台', '高手', '高层', '高冷', '高人',
  '朱门', '朱砂', '文书', '文件', '文字', '文章',
  '林子', '林间', '林中', '陆地', '陆续', '唐突', '胡言', '胡说', '胡乱', '胡须', '胡子',
  '冷笑', '轻笑', '大笑', '赤江', '青壳', '老龟',
  '曾经', '常常', '万一', '许多', '任何', '任意', '何必', '何况', '何尝', '何时',
  '江湖', '龙套', '王爷', '王朝', '王子', '王府', '侯府', '侯爷',
  '陈旧', '陈年', '苏醒', '程序', '程度', '宁愿', '宁可', '郑重', '钟声', '钟鼓', '凌晨', '凌乱', '凌厉',
  '真名', '本名', '姓名', '名字', '绰号', '外号', '代号', '称号',
  '赘婿', '狠人', '小工', '书生', '学徒', '杂役', '掌柜', '管事', '船工', '匠人', '方丈', '张嘴',
]);

const EXCLUDED_BRACKET_HEADER_RE =
  /(?:风格|目标|卖点|亮点|世界|规则|金手指|标签|人设|性格|定位|特点|背景|开局|卷|灵兽|绑定|伙伴|配角|反派|师父|外挂|简介|职业|宗门)/;

const EXPLICIT_KEY_RE =
  /(?:(?:主角)?(?:姓名|真名|本名)|主角名字|主角名)[：:·•・\-—–－｜| \t\u3000]+([\u4e00-\u9fa5]{2,4})(?=[（(，,。、；;：:·•・\-—–－｜|/\s】\]\d]|$)/g;

const BRACKET_PROTAG_RE =
  /【(?:主角(?:人设卡|人设|档案|卡)?|主人公|男主|女主)(?:[：:·•・\-—–－｜| \t\u3000]+([^】\r\n]+))?】[ \t\u3000]*/g;

const INLINE_PROTAG_RE =
  /(?:主角(?:人设卡|人设|档案|卡)?|主人公|男主|女主)(?:(叫|名为|名曰|是)[ \t\u3000]*|[：:·•・\-—–－｜| \t\u3000]+)([\u4e00-\u9fa5]{2,4})(?=[（(，,。、；;：:·•・\-—–－｜|/\s】\]\d]|$)/g;

const LINE_AGE_NAME_RE =
  /(?:^|[\r\n])[ \t\u3000]*([\u4e00-\u9fa5]{2,4})[，,（( \t\u3000]+(?:\d{1,2}|[一二三四五六七八九十]{1,3})岁/g;

const LEADING_BRACKET_RE =
  /^[ \t\u3000]*【([^】\r\n（(，,。、；; \t\u3000]*)[：:·•・\-—–－｜|][ \t\u3000]*([\u4e00-\u9fa5]{2,4})(?=[，,（(·•・\-—–－｜| \t\u3000】]|是|乃|$)/;

const LEADING_BARE_RE =
  /^[ \t\u3000]*([\u4e00-\u9fa5]{2,4})(?=[，,（( \t\u3000]|是|乃)/;

const CLAUSE_COPULA_RE =
  /(?:^|[，。；, \t\u3000])([\u4e00-\u9fa5]{2,4})(?=是|乃)/g;

const ROLE_TRAILING_NAME_RE =
  /(?:学徒|杂役|小工|书生|弟子|修士|掌柜|船工|匠人)([\u4e00-\u9fa5]{2,4})(?=[，,。；; \t\u3000（(]|$)/g;

const QUOTED_ACTION_RE = new RegExp(
  `(?:^|[，。！？\\s])((?:(?:${COMPOUND_SURNAME_LIST})[\\u4e00-\\u9fa5]{1,2})|(?:[${SINGLE_SURNAME_LIST}][\\u4e00-\\u9fa5]{1,2}))(?=抬手|抬眼|抬眸|轻笑|冷笑|皱眉|伸手|低头|看着|盯着|眯起|顺手|挑眉|开口|起身|转身|一笑|眯眼|蹲下)`,
  'g',
);

function hasCommonSurname(name: string): boolean {
  if (name.length >= 3 && name.length <= 4 && COMPOUND_SURNAME_RE.test(name)) {
    return true;
  }
  return name.length >= 2 && name.length <= 3 && SINGLE_SURNAME_RE.test(name);
}

function isValidProtagonistName(candidate: string | undefined, requireSurname = false): candidate is string {
  if (!candidate || candidate.length < 2 || candidate.length > 4) return false;
  if (candidate.length === 4 && !COMPOUND_SURNAME_RE.test(candidate)) return false;
  if (NON_NAME_EXACT.has(candidate) || NON_NAME_PREFIX.test(candidate) || NON_NAME_SUFFIX.test(candidate)) {
    return false;
  }
  if (requireSurname && !hasCommonSurname(candidate)) return false;
  return true;
}

/** 仅走显式高置信度模式（显式姓名键 / 【主角·姓名】及紧跟真名 / 主角叫名 / 行首“姓+名，19岁”），防止自由形容句误篡改历史角色卡 */
export function extractExplicitProtagonistName(text: string): string | null {
  for (const m of text.matchAll(EXPLICIT_KEY_RE)) {
    if (isValidProtagonistName(m[1], false)) return m[1];
  }
  for (const m of text.matchAll(BRACKET_PROTAG_RE)) {
    const inside = (m[1] ?? '').trim();
    if (inside) {
      const innerLead = /^([\u4e00-\u9fa5]{2,4})(?=[（(，,。、；;：:·•・\-—–－｜|/\s\d]|$)/.exec(inside)?.[1];
      if (isValidProtagonistName(innerLead, false)) return innerLead;
      const innerTail = /[：:·•・\-—–－｜| \t\u3000]+([\u4e00-\u9fa5]{2,4})(?:[（(][^）)]*[）)])?$/.exec(inside)?.[1];
      if (isValidProtagonistName(innerTail, true)) return innerTail;
    }
    const after = text.slice((m.index ?? 0) + m[0].length);
    const trailing = /^([\u4e00-\u9fa5]{2,4})(?=[（(，,。、；;：:·•・\-—–－｜|/\s\d]|是|乃|$)/.exec(after)?.[1];
    if (isValidProtagonistName(trailing, true)) return trailing;
  }
  for (const m of text.matchAll(INLINE_PROTAG_RE)) {
    const requireSurname = m[1] === '是';
    if (isValidProtagonistName(m[2], requireSurname)) return m[2];
  }
  for (const m of text.matchAll(LINE_AGE_NAME_RE)) {
    if (isValidProtagonistName(m[1], true)) return m[1];
  }
  return null;
}

export function extractProtagonistName(protagonistCard: string, openingSample: string): string {
  const explicit = extractExplicitProtagonistName(protagonistCard);
  if (explicit) return explicit;

  for (const line of protagonistCard.split(/\r?\n/)) {
    const bracketLead = LEADING_BRACKET_RE.exec(line);
    if (bracketLead) {
      const header = bracketLead[1] ?? '';
      if (!EXCLUDED_BRACKET_HEADER_RE.test(header) && isValidProtagonistName(bracketLead[2], true)) {
        return bracketLead[2];
      }
      continue;
    }
    const bareLead = LEADING_BARE_RE.exec(line);
    if (isValidProtagonistName(bareLead?.[1], true)) {
      return bareLead[1];
    }
  }

  for (const m of protagonistCard.matchAll(CLAUSE_COPULA_RE)) {
    if (isValidProtagonistName(m[1], true)) return m[1];
  }
  for (const m of protagonistCard.matchAll(ROLE_TRAILING_NAME_RE)) {
    if (isValidProtagonistName(m[1], true)) return m[1];
  }

  const combined = `${protagonistCard}\n${openingSample}`;
  for (const m of combined.matchAll(QUOTED_ACTION_RE)) {
    if (isValidProtagonistName(m[1], true)) return m[1];
  }
  return '主角';
}

/** 仅从蓝图正文/冲突中抽取真实已具名的开局对手；未写明时返回 null，绝不硬塞固定模板名 */
export function extractAntagonistName(
  blueprint: FusionBlueprint,
  protagonistName: string,
): string | null {
  const conflictBlob = [
    blueprint.openingSample,
    blueprint.goldenThreeChapters[0]?.conflict ?? '',
    blueprint.goldenThreeChapters[1]?.conflict ?? '',
  ].join('\n');
  const nonRival = /^(?:宗门|执事|长老|内门|外门|掌门|众人|弟子|反派|对手|主角|考核|规则|大阵|系统|势力|高层)/;
  const actionMatches = conflictBlob.matchAll(
    /(?:^|[，。！？\s“”])([赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦许何吕张孔曹严华金魏谢苏叶萧楚陆顾程白宁唐宋罗梁傅薛贺][一-龥]{1,2})(?=横剑|冷笑|喝道|冷哼|踢翻|逼签|怒斥|讥讽|阻拦|拍案|居高临下|步步紧逼|嗤笑|眯眼|抬手|拔剑|威胁|刁难)/g,
  );
  for (const m of actionMatches) {
    const candidate = (m[1] ?? '').trim();
    if (
      candidate.length >= 2 &&
      candidate.length <= 3 &&
      candidate !== protagonistName &&
      !nonRival.test(candidate)
    ) {
      return candidate;
    }
  }
  return null;
}
