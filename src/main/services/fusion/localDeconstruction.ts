import type { DeconstructedBook, DeconstructRequest } from '../../../shared/types';
import { CODER_SIGNAL_REGEX } from './titleTokens';
import { measureConflictDensity, measureDialogueRatio } from './utils';

export function buildLocalDeconstruction(req: DeconstructRequest): DeconstructedBook {
  const { book } = req;
  const sampleText = book.sampleText ?? '';
  const corpus = `${book.title} ${book.category} ${book.tags.join(' ')} ${book.abstract} ${sampleText}`;

  const hasCode = CODER_SIGNAL_REGEX.test(corpus);
  const hasHorror = /恐怖|诡异|灵异|怪谈|骇夜|惊悚|鬼怪|厉鬼|鬼王|鬼物|鬼市|凶宅|禁区|无限流|规则怪谈|规则副本|守则/.test(corpus);
  const hasGame = /游戏|挖矿|副本|刷级|成神|面板|词条|数据化|网游|掉落|玩家|职业/.test(corpus);
  const hasUrbanBiz = /都市|福布斯|商战|神豪|暴富|首富|金融|创业|大学|毕业|职场|鉴宝/.test(corpus);
  const hasIsekai = /穿书|穿越|草稿|烂尾|原著|炮灰|重生/.test(corpus);
  const hasDihua = /迪化|脑补|幕后|读心|弹幕|卧底|团宠|误解/.test(corpus);
  const hasXianxia = /修仙|宗门|天道|大阵|飞升|魔尊|师尊|渡劫|灵石|炼丹|丹药|丹道|金丹|废丹|野神|香火|神通/.test(corpus);
  const hasHistory = /历史|古代|朝堂|皇帝|种田|基建|村庄|致富|大宋|大明|大唐|年代/.test(corpus);
  const hasRomance = /现言|古言|甜宠|豪门|总裁|宫斗|宅斗|先婚后爱|离婚|大女主|言情/.test(corpus);
  const hasComedy = /搞笑|沙雕|吐槽|发疯|玩梗|离谱|摆烂|喜剧|破防/.test(corpus);

  const cleanBookTitle = book.title.replace(/^《|》$/g, '').trim() || book.title;
  const coreHook = hasCode && hasXianxia
    ? `以《${cleanBookTitle}》为代表的“现代工程思维降维重构修仙法则”强反差：把高高在上的天道/宗门大阵拆成可调试的遗留系统，制造持续的硬核爆笑爽感。`
    : hasHorror
      ? `《${cleanBookTitle}》主打“高危诡异副本 + 冷静破局/暴富反杀”强张力：在生死一线的规则压迫中寻找逻辑死角，制造极致惊悚与反客为主的双重爽感。`
      : hasUrbanBiz
        ? `《${cleanBookTitle}》切中“低起点身份 × 降维商业/财富爆发”强反差：开局即打破常规阶层叙事，用实打实的资产跃迁与现实打脸拉高爽感。`
        : hasGame
          ? `《${cleanBookTitle}》围绕“异常游戏机制 + 隐藏路线肝到成神”展开：通过独有玩法/爆率词条形成滚雪球式成长，爽点清晰且持续升级。`
          : hasDihua
            ? `《${cleanBookTitle}》主打“信息差+全员迪化脑补”结构：主角只想务实保命/发育，却被大佬层层误解为深不可测的幕后高人，笑点与装逼爽点同步爆发。`
            : hasRomance
              ? `《${cleanBookTitle}》依托“清醒主角 + 反套路情感拉扯”核心钩子：撕毁狗血降智剧本，事业线与双强互动并行推进。`
              : hasHistory
                ? `《${cleanBookTitle}》以“时代先知 + 实业基建/权谋破局”为主线：靠扎实的粮食、商路或制度创新逆转困局，成长弧光极具成就感。`
                : hasIsekai
                  ? `《${cleanBookTitle}》依托“穿越/先知视角 + 反套路破局”核心钩子：主角打破固有套路，用超前认知当场改写局势，爽感直接拉满。`
                  : `《${cleanBookTitle}》围绕“${book.category}高概念设定+快节奏破局反杀”展开，开局即抛出核心冲突与鲜明底牌，迅速建立读者代入感。`;

  const goldenFingerPattern = hasCode
    ? '可视化调试/热更新权限型金手指（可查看万物报错日志、篡改底层参数、在线打补丁或回滚状态，成长与爽点高度量化）'
    : hasGame
      ? '数据面板/隐藏词条进化型金手指（可通过特定行为无限刷取成长收益或隐藏神格，前期起势快、中后期上限高）'
      : hasHorror
        ? '规则漏洞透视/诡异反制型金手指（能看穿隐藏条件或将诡异机制反向转化为己用，在高危环境下打出极限反杀）'
        : hasUrbanBiz
          ? '先知商机/财富暴击变现型金手指（把信息差与现实机会即时转化为资本、人脉与社会地位跃升）'
          : hasDihua
            ? '认知错位放大器型金手指（弹幕/读心/脑补反馈机制，主角随口敷衍即可撬动顶级强者替自己打工背锅）'
            : hasIsekai
              ? '先知视野/剧本改写型金手指（掌握关键节点与隐藏机缘，抢先布局并反向拿捏对手）'
              : '高反馈成长/奇遇蜕变型金手指（每 1–2 章必有明确能力、资源或格局跃升）';

  const fullDirChapterMatch = /【全书目录架构总览】共\s*(\d+)\s*章/.exec(sampleText);
  const fullDirChapterCount = fullDirChapterMatch ? Number(fullDirChapterMatch[1]) : 0;
  const userNotesMatch = /【作者个人边读边拆笔记】\s*\n([\s\S]+)/.exec(sampleText);
  const extractedUserNotes = userNotesMatch ? userNotesMatch[1].trim() : '';
  const isDirectoryDigestOnly =
    sampleText.includes('【全书目录架构总览】') && !/[“"「『]/.test(sampleText);

  const pacingBeats: string[] = [
    hasIsekai
      ? '第1章黄金钩子：穿书即陷入生死/社死危局，300字内亮出身份反差并触发核心外挂，反手化解第一波压迫。'
      : '第1章黄金钩子：跳过冗长世界观铺垫，直接切入高冲突现场，用一句反常识吐槽确立主角人设与外挂。',
    hasCode
      ? '第2章能力实证：现场诊断一个所有人都束手无策的“祖传难题/大阵Bug”，三行骚操作立竿见影，收获首波震惊值。'
      : '第2章能力实证：利用规则漏洞完成首次反杀或截胡，给足即时爽感并引出更高位阶的关注者。',
    hasDihua
      ? '第3章高潮与升级：大佬登场试探反被主角随口玩梗整到深度迪化，主角被迫升职加薪/收获核心资源，埋下更大伏笔。'
      : '第3章高潮与升级：小反派带人上门找茬被公开处刑，主角站稳脚跟的同时暴露主线级隐患，强势勾住追读。',
    fullDirChapterCount > 20
      ? `全书长线爽点循环（已覆盖全书 ${fullDirChapterCount} 章目录脉络）：每 15–30 章切换一次升级地图/高阶副本 → 抛新规则危机与更强对手 → 主角叠加底牌完成越级反杀 → 收获新阶段格局与长线伏笔。`
      : '长线爽点循环：抛出新版本危机/离谱设定 → 主角用跨界思维硬核解构 → 对话疯狂抛梗打脸 → 收获新权限与更离谱的江湖传闻。',
  ];

  const comedyAndMemeTechniques: string[] = [];
  if (extractedUserNotes.length > 0) {
    const noteDigest = extractedUserNotes.replace(/\s+/g, ' ').slice(0, 72);
    comedyAndMemeTechniques.push(
      `个人边读边拆核心笔记提炼：${noteDigest}${extractedUserNotes.length > 72 ? '…' : ''}`,
    );
  }
  if (hasCode) {
    comedyAndMemeTechniques.push('跨界术语降维打击：把传统超凡概念翻译成内存泄漏、死循环、需求变更与回滚，反差感极强');
  }
  if (hasDihua) {
    comedyAndMemeTechniques.push('双频道错位对话：主角按实用主义随口吐槽，反派按高深莫测自行翻译，天然制造喜剧张力');
  }
  if (hasComedy || comedyAndMemeTechniques.length < 2) {
    comedyAndMemeTechniques.push('短平快接梗与情绪急刹车：前一句庄严肃杀铺垫氛围，后一句接地气吐槽直接掀翻桌子');
  }
  comedyAndMemeTechniques.push('用具体微动作替代书面心理描写，让对话本身承担推进冲突和抖包袱的双重任务');

  const protagonistArchetype = hasCode && hasComedy
    ? '嘴毒心细、强迫症晚期的务实硬核技术宅（能用三行补丁解决绝不废话，顺带精准吐槽反派逻辑漏洞）'
    : hasDihua
      ? '求生欲极强、只想准点下班却被迫成为绝世高人的被动幕后流主角'
      : hasIsekai
        ? '拒走原著苦情剧本、反手发疯整顿全场的反套路吐槽役主角'
        : '脑回路清奇、执行力拉满的降维打击型爽文主角';

  const baseDialogueRatio =
    sampleText.length > 30 && !isDirectoryDigestOnly
      ? measureDialogueRatio(sampleText)
      : hasComedy || hasDihua
        ? 54
        : 44;

  const detectedTags = new Set<string>(book.tags);
  if (fullDirChapterCount > 20) detectedTags.add(`全书${fullDirChapterCount}章脉络`);
  if (extractedUserNotes.length > 0) detectedTags.add('含个人拆书笔记');
  if (hasCode) detectedTags.add('硬核玩梗');
  if (hasIsekai) detectedTags.add('穿书反套路');
  if (hasDihua) detectedTags.add('迪化反差');
  if (hasComedy) detectedTags.add('高频笑点');

  const normalizedSourceChapters = Array.isArray(book.sourceChapters)
    ? book.sourceChapters
        .filter((ch) => typeof ch.title === 'string' && ch.title.trim().length > 0)
        .slice(0, 2000)
        .map((ch, idx) => ({
          order:
            typeof ch.order === 'number' && Number.isFinite(ch.order) && ch.order > 0
              ? Math.floor(ch.order)
              : idx + 1,
          title: ch.title.trim().slice(0, 80),
          ...(typeof ch.volumeName === 'string' && ch.volumeName.trim().length > 0
            ? { volumeName: ch.volumeName.trim().slice(0, 48) }
            : {}),
        }))
    : undefined;

  const normalizedSourceVolumes = Array.isArray(book.sourceVolumes)
    ? Array.from(
        new Set(
          book.sourceVolumes
            .map((v) => v.trim().slice(0, 48))
            .filter((v) => v.length > 0),
        ),
      ).slice(0, 40)
    : normalizedSourceChapters && normalizedSourceChapters.length > 0
      ? Array.from(
          new Set(
            normalizedSourceChapters
              .map((ch) => ch.volumeName?.trim() ?? '')
              .filter((v) => v.length > 0),
          ),
        ).slice(0, 40)
      : undefined;

  const resolvedSourceChapterCount =
    typeof book.sourceChapterCount === 'number' &&
    Number.isFinite(book.sourceChapterCount) &&
    book.sourceChapterCount > 0
      ? Math.floor(book.sourceChapterCount)
      : normalizedSourceChapters && normalizedSourceChapters.length > 0
        ? normalizedSourceChapters.length
        : fullDirChapterCount > 0
          ? fullDirChapterCount
          : undefined;

  return {
    id: `decon-${book.bookId}-${Date.now()}`,
    bookId: book.bookId,
    title: book.title,
    author: book.author,
    category: book.category,
    coreHook,
    goldenFingerPattern,
    pacingBeats,
    comedyAndMemeTechniques: comedyAndMemeTechniques.slice(0, 4),
    protagonistArchetype,
    dialogueRatio: baseDialogueRatio,
    conflictDensity: measureConflictDensity(corpus),
    tags: Array.from(detectedTags).slice(0, 6),
    mode: 'local',
    analyzedAt: new Date().toISOString(),
    ...(resolvedSourceChapterCount !== undefined
      ? { sourceChapterCount: resolvedSourceChapterCount }
      : {}),
    ...(normalizedSourceVolumes && normalizedSourceVolumes.length > 0
      ? { sourceVolumes: normalizedSourceVolumes }
      : {}),
    ...(normalizedSourceChapters && normalizedSourceChapters.length > 0
      ? { sourceChapters: normalizedSourceChapters }
      : {}),
  };
}
