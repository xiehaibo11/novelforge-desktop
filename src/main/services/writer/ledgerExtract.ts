import type {
  CharacterCard,
  CharacterRole,
  ExtractLedgerRequest,
  ExtractLedgerResponse,
  StoryLedger,
  StoryLedgerEvent,
} from '../../../shared/types';
import { extractTitleLocationAndKeywords, isPlaceholderCharacterName } from './titleAnchors';

export const COMMON_SURNAME_CLASS =
  '赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜戚谢邹喻柏水窦章云苏潘葛奚范彭郎鲁韦昌马苗凤花方俞任袁柳鲍史唐费廉岑薛雷贺倪汤殷罗毕郝邬安常乐于时傅皮卞齐康伍余元卜顾孟平黄和穆萧尹姚邵湛汪祁毛禹狄米贝明臧计伏成戴谈宋茅庞熊纪舒屈项祝董梁杜阮蓝闵席季麻强贾路娄危江童颜郭梅盛林刁钟徐邱骆高夏蔡田樊胡凌霍虞万支柯管卢莫经房裘缪干解应宗丁宣贲邓郁单杭洪包诸左石崔吉钮龚程嵇邢滑裴陆荣翁荀羊於惠甄曲家封芮羿储靳汲邴糜松井段富巫乌焦巴弓牧隗山谷车侯宓蓬全郗班仰秋仲伊宫宁仇栾暴甘钭厉戎祖武符刘景詹束龙叶幸司韶郜黎蓟薄印宿白怀蒲邰从鄂索咸籍赖卓蔺屠蒙池乔阴郁胥能苍双闻莘党翟谭贡劳逄姬申扶堵冉宰郦雍郤璩桑桂濮牛寿通边扈燕冀郏浦尚农温别庄晏柴瞿阎充慕连茹习宦艾鱼容向古易慎戈廖庾终暨居衡步都耿满弘匡国文寇广禄阙东欧殳沃利蔚越夔隆师巩厍聂晁勾敖融冷辛阚那简饶空曾毋沙乜养鞠须丰巢关蒯相查后荆红游竺权逯盖益桓公楚宁';

export const NAME_CANDIDATE_RE = new RegExp(
  `(?:^|[，。！？\\s“”「『（(、的上中下内外前后旁侧边处里间与和向给被让对见连而但只正忽却将把])([${COMMON_SURNAME_CLASS}][\\u4e00-\\u9fa5]{1,2})(?=横剑|冷笑|皱眉|抬手|抬眼|转身|起身|开口|喝道|冷哼|眯眼|盯着|看着|笑道|蹲下|伸手|递过|拔剑|甩袖|低声|压低|沉声|怒道|厉声|说道|问道|一步|缓缓|淡淡|猛地|忽然|脸上|眼底|嘴角|指尖|脚步|走来|上前|拦住|点头|摇头|拍了拍|叹了口气|轻咳|挥手|吩咐|抱拳|拱手|叫道|喊道|提醒|惊呼|脸色|眼神|手中|怀里|袖中|手里|身旁|身边|微怔|一愣|嗤笑|冷声|沉吟)`,
  'g',
);

export const SURNAME_TITLE_RE = new RegExp(
  `(?:^|[，。！？\\s“”「『（(、的上中下内外前后旁侧边处里间与和向给被让对找见叫喊请连而但只正忽却将把])([${COMMON_SURNAME_CLASS}](?:长老|执事|老祖|掌门|堂主|管事|掌柜|师兄|师姐|师弟|师妹|师叔|师伯|师父|先生|姑娘|小姐|公子|少爷|大人|将军|尚书|总管|队长|副官|督察|主任|秘书|经理|老板|教授|大夫|道长|真人|仙子|前辈|总))(?=[，。！？\\s”」』）)、的在已正一却也竟又忽猛微冷轻低沉笑怒喝问说看盯转起抬伸点摇拍挥走上缓淡漫略只便立即眯皱扫望叹哼嗤道冲朝])`,
  'g',
);

export const NON_PERSON_WORDS = new Set([
  '周围', '众人', '人群', '全场', '四周', '此时', '此刻', '这时', '刚才', '今天',
  '明天', '昨日', '眼前', '面前', '背后', '身后', '门外', '屋里', '场中', '大殿',
  '宗门', '长老', '执事', '弟子', '掌门', '老祖', '杂役', '少年', '少女', '青年',
  '老者', '中年', '黑衣', '白衣', '青衣', '高台', '石板', '石阶', '药瓶', '剑锋',
  '方才', '如今', '当下', '原来', '果然', '偏偏', '忽然', '突然', '虽然', '但是',
  '不过', '只是', '如果', '既然', '于是', '随后', '接着', '最终', '其实', '确实',
  '明眼', '常年', '平常', '平日', '心里', '心头', '脑海', '话音', '声音', '空气',
  '青石', '废丹', '丹炉', '灵气', '剑气', '药渣', '木门', '石柱', '人群', '众人',
  '外门', '内门', '高声', '低头', '抬头', '回头', '转身', '站直', '一步', '三息',
  '满场', '全场', '半空', '头顶', '脚下', '掌心', '虎口', '咽喉', '手腕', '手指',
]);

export function inferLocalCharacterRoleAndArchetype(
  name: string,
  content: string,
  chapterNo: number,
): { readonly role: CharacterRole; readonly archetype: string } {
  if (/(?:长老|老祖|掌门|堂主|尚书|将军|大人|先生|前辈|总|督察|教授|真人|道长)$/.test(name)) {
    return {
      role: 'mentor',
      archetype: `第${chapterNo}章出场上位人物/权威角色`,
    };
  }
  const idx = content.indexOf(name);
  const windowText = idx >= 0 ? content.slice(Math.max(0, idx - 30), idx + 80) : '';
  if (/冷笑|嗤笑|喝道|冷哼|怒斥|讥讽|踢翻|逼签|刁难|杀意|威胁|拦住|冷声/.test(windowText)) {
    return {
      role: 'antagonist',
      archetype: `第${chapterNo}章出场对立/施压角色`,
    };
  }
  if (/提醒|低声劝|递过|帮忙|护|担忧|打听|同行|师弟|师妹|伙伴|密信/.test(windowText)) {
    return {
      role: 'ally',
      archetype: `第${chapterNo}章出场协力/知情同伴`,
    };
  }
  return {
    role: 'other',
    archetype: `第${chapterNo}章正文新出场具名角色`,
  };
}

export function extractLocalChapterLedger(req: ExtractLedgerRequest): ExtractLedgerResponse {
  const { chapter, characters, openForeshadows, currentLedger } = req;
  const content = chapter.content.trim();
  const anchors = extractTitleLocationAndKeywords(chapter.title, chapter.outlineHook);
  const existingNames = new Set(characters.map((c) => c.name.trim()));

  // 1. 从正文中挖掘新出场的具名角色（兼容全名如“林清河”以及姓氏+职衔如“周执事/沈长老/陆总”）
  const freq = new Map<string, number>();
  const registerCandidate = (candidate: string, bonus = 1): void => {
    const clean = candidate.trim();
    if (
      clean.length < 2 ||
      clean.length > 4 ||
      existingNames.has(clean) ||
      NON_PERSON_WORDS.has(clean) ||
      isPlaceholderCharacterName(clean)
    ) {
      return;
    }
    // 若已有同名或带姓氏的同一角色在库里则跳过重复
    for (const existing of existingNames) {
      if (existing.includes(clean) || clean.includes(existing)) {
        return;
      }
    }
    freq.set(clean, (freq.get(clean) ?? 0) + bonus);
  };

  for (const m of content.matchAll(NAME_CANDIDATE_RE)) {
    registerCandidate(m[1] ?? '', 1);
  }
  for (const m of content.matchAll(SURNAME_TITLE_RE)) {
    registerCandidate(m[1] ?? '', 2);
  }

  const newCharacters: CharacterCard[] = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name], idx) => {
      const inferred = inferLocalCharacterRoleAndArchetype(name, content, chapter.chapterNo);
      return {
        id: `char-ledger-${Date.now()}-${idx}`,
        name,
        role: inferred.role,
        archetype: inferred.archetype,
        traits: ['正文新出场', '可继续丰富'],
        catchphrase: '',
        currentState: `于第${chapter.chapterNo}章《${chapter.title.slice(0, 18)}》登场`,
        notes: '由写作工坊自动从正文识别沉淀，后续章节扩写将自动带入该角色保持群像连贯。',
      };
    });

  // 2. 从正文/细纲提取道具关键词
  const itemMatches =
    content.match(
      /[\u4e00-\u9fa5]{1,4}(?:丹药|聚气丹|筑基丹|灵液|灵石|药瓶|玉简|玉佩|令牌|秘籍|剑诀|长剑|古剑|匕首|残图|地图|密信|契约|法宝|丹炉|储物袋|芯片|密钥|账本)/g,
    ) ?? [];
  const inventorySet = new Set(currentLedger.inventory);
  for (const item of itemMatches) {
    if (inventorySet.size >= 16) break;
    if (item.length >= 2 && item.length <= 8) {
      inventorySet.add(item);
    }
  }

  // 3. 构造本章压缩摘要与事件账本条目
  const location =
    chapter.sceneBeats?.[chapter.sceneBeats.length - 1]?.location ||
    anchors.primaryLocation ||
    currentLedger.currentTimeLocation ||
    '主场景';
  const summaryParts = [
    chapter.outlineHook.trim().slice(0, 46),
    chapter.outlinePayoff.trim().slice(0, 56),
  ].filter((s) => s.length > 0);
  const chapterSummary =
    summaryParts.length > 0
      ? summaryParts.join('；最终：')
      : content.replace(/\s+/g, ' ').slice(0, 110);

  const keyChanges: string[] = [];
  if (newCharacters.length > 0) {
    keyChanges.push(`新出场：${newCharacters.map((c) => c.name).join('、')}`);
  }
  if (chapter.outlinePayoff.trim()) {
    keyChanges.push(chapter.outlinePayoff.trim().slice(0, 48));
  }

  const newEvent: StoryLedgerEvent = {
    chapterNo: chapter.chapterNo,
    title: chapter.title,
    summary: chapterSummary,
    location,
    keyChanges,
  };

  const mergedEvents = [
    ...currentLedger.chapterEvents.filter((e) => e.chapterNo !== chapter.chapterNo),
    newEvent,
  ]
    .sort((a, b) => a.chapterNo - b.chapterNo)
    .slice(-15);

  const updatedLedger: StoryLedger = {
    ...currentLedger,
    currentTimeLocation: location || currentLedger.currentTimeLocation,
    protagonistState:
      chapter.outlinePayoff.trim().slice(0, 70) || currentLedger.protagonistState,
    inventory: Array.from(inventorySet).slice(0, 18),
    chapterEvents: mergedEvents,
    updatedAt: new Date().toISOString(),
  };

  // 检查开放伏笔是否在本章正文中出现回收迹象
  const resolvedForeshadowIds: string[] = [];
  for (const fs of openForeshadows) {
    if (fs.status === 'open' && fs.plantedChapter < chapter.chapterNo && content.includes(fs.title)) {
      resolvedForeshadowIds.push(fs.id);
    }
  }

  return {
    updatedLedger,
    chapterSummary,
    newCharacters,
    characterStateUpdates: [],
    resolvedForeshadowIds,
    newForeshadows: [],
    modeUsed: 'local',
  };
}
