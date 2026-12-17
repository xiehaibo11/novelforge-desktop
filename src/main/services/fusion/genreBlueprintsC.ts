import type { DeconstructedBook, FusionWeights } from '../../../shared/types';
import type { GenreBlueprintPack } from './genreBlueprintTypes';
import type { DynamicTitleContext } from './titleContext';

export function buildScifiGenrePack(
  weights: FusionWeights,
  worldSrcName: string,
  gfSrcName: string,
  comedySrcName: string,
): GenreBlueprintPack {
  return {
    genreLabel: '科幻末世游戏',
    worldRule: [
      `【核心世界规则（世界观权重 ${weights.worldBuilding}%）】末世灾变/全球游戏化降临，现实世界接入残酷生存数值体系，资源与进化窗口转瞬即逝。`,
      '1. 物资、安全屋、天赋词条与隐藏副本首杀决定生存上限，一步先则步步先。',
      '2. 高维文明/游戏系统不断刷新灾难版本，唯有持续进化与垄断核心科技才能站在食物链顶端。',
      worldSrcName
        ? `3. 融合拆书基因：吸收《${worldSrcName}》的强生存紧迫感与硬核囤货/刷级爽感。`
        : '3. 数值成长清晰直观，装备升级与基地建设给足读者掌控感。',
    ].join('\n'),
    goldenFinger: [
      `【版本先知 / 无限词条合成终端（金手指权重 ${weights.goldenFinger}%）】`,
      '• 隐藏机制透视：能看到普通玩家看不见的隐藏掉落率、弱点坐标与物资升级配方。',
      '• 废品进化合成：别人眼里的破铜烂铁与低级天赋，在主角手里可以跨阶融合为唯一神话级装备。',
      gfSrcName
        ? `• 融合强化：结合《${gfSrcName}》的数据暴击体验，每场战斗都产出肉眼可见的战力飞跃。`
        : '• 基地/战甲养成：打造移动堡垒与专属军团，末世也能过得比旧世界还舒坦。',
    ].join('\n'),
    protagonistCard: [
      '【主角人设卡：许燃（极致实用主义的硬核生存玩家）】',
      '• 表层气质：冷静果断、囤货强迫症、对圣母道德绑架彻底免疫。',
      '• 里层底色：战术头脑拉满、动手能力极强，擅长用最小损耗打穿最高难度首杀。',
      '• 核心口癖：“道德绑架能挡住三级丧尸吗？不能就请滚出我的安全区。” / “别人打怪靠命，我打怪靠满配火力覆盖。”',
      comedySrcName
        ? `• 融合反差：借鉴《${comedySrcName}》的轻快网感，让废土求生既有硬核科技感又有爆笑反差。`
        : '• 爽感反差：全服挣扎求生时，主角在满电堡垒里一边吃火锅一边收割全球首杀公告。',
    ].join('\n'),
    dialogueLead: `【科幻数据爽感指南（权重 ${weights.comedyAndMemes}%）】用精准数值提示、装备改造细节与干脆利落的冷吐槽打造极强代入感。`,
    baseChapters: [
      {
        chapterNo: 1,
        title: '第1章：全球数据化倒计时十小时，我先把隐藏唯一职业抢了',
        hook: '天穹浮现血红倒计时，世界即将进入末世游戏纪元，大多数人还以为是巨型全息广告。',
        conflict: '前世坑害主角的恶邻与上司正想低价骗走主角手里的启动资金和仓库钥匙。',
        payoff: '主角直接反手变现全部冗余资产，抢在零点前囤满关键核心组件，并踩点卡出全球唯一的隐藏成长词条。',
        memeLine: '“现在嫌我囤发电机的样子像疯子？等明天停电断网，咱们再聊价格。”',
      },
      {
        chapterNo: 2,
        title: '第2章：首波怪潮降临，别人拿菜刀拼命，我的合成机枪已经上线了',
        hook: '零点钟声敲响，城市街道瞬间刷出第一批变异怪物，通讯中断、秩序崩塌。',
        conflict: '小区恶霸带人试图强闯主角加固好的安全屋抢物资。',
        payoff: '主角启动刚合成的自动防御塔与强化装备，三秒清空怪潮顺带把强闯者直接赶出楼道，全服首杀公告瞬间刷屏。',
        memeLine: '“门外那帮兄弟别敲了，我这防盗门刚升到紫色品质，你们手疼不疼？”',
      },
      {
        chapterNo: 3,
        title: '第3章：跨区隐藏秘境开启，单刷精英领主震惊全服排行榜',
        hook: '首个区域级资源秘境刷新，各大先行者小队虎视眈眈准备清场包圆。',
        conflict: '霸道公会堵在入口收取高额过路费，试图抢夺主角发现的隐藏入口。',
        payoff: '主角靠终端弱点坐标越级单杀秘境领主，拿走核心能源核心完成堡垒一阶进化，强势登顶全服战力榜首。',
        memeLine: '“抱歉啊各位，这Boss我已经单刷完了，你们要不顺便把门口清理一下？”',
      },
    ],
    openingSample: `天空暗下来的时候，手机屏幕上同步弹出一行无法关闭的猩红倒计时：
【距离《深渊纪元》全球强制公测剩余：00:09:58】
街对面写字楼里爆出一阵哄笑，没人当真，甚至有人举着手机拍短视频配文“哪家大厂搞的营销”。
许燃没笑，反手把卷帘门拉下半截，看着面前堆成小山的锂电池组、净水滤芯和工业级焊接机，眼底闪过一块只有他自己能看见的淡蓝色面板——
【检测到可合成组件：民用无人机 × 4 + 工业射钉器 × 2 → 进阶为「自动哨戒蜂群（精良）」】
门外忽然传来急促的拍门声，房东侄子探进半个脑袋嗤笑：“许燃，你真信网上传的末世啊？正好你这仓库我要收回来租给别人，限你今晚搬走！”
许燃头也没抬，顺手按下合成确认键。
四架泛着冷金属光泽的改装无人机“嗡”地齐齐升空，红外瞄准点整齐划一落在门框上。
“房租我交到年底，白纸黑字。”许燃拎起扳手冲他笑了笑，“另外还有九分钟停电，你现在跑回家买两箱泡面，兴许还来得及。”`,
  };
}

const XUANHUAN_PROTAG_NAMES = ['陆沉', '谢临', '苏珩', '裴寂', '纪砚', '秦昼'] as const;
const XUANHUAN_RIVAL_NAMES = ['周执事', '顾承礼', '柳青河', '韩敬之', '魏明德', '沈玉衡'] as const;
const XUANHUAN_STAGES = ['外门藏书阁', '北岭演武台', '百草药园', '山门试剑坪', '青石执事堂', '灵脉矿窟'] as const;

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function buildXuanhuanGenrePack(
  weights: FusionWeights,
  worldSrcName: string,
  gfSrcName: string,
  comedySrcName: string,
  worldSrc?: DeconstructedBook,
  gfSrc?: DeconstructedBook,
  comedySrc?: DeconstructedBook,
  titleCtx?: DynamicTitleContext,
): GenreBlueprintPack {
  const seed = hashSeed(`${worldSrcName}|${gfSrcName}|${comedySrcName}|${titleCtx?.primaryMotif ?? ''}`);
  const protagName = XUANHUAN_PROTAG_NAMES[seed % XUANHUAN_PROTAG_NAMES.length];
  const rivalName = XUANHUAN_RIVAL_NAMES[(seed + 2) % XUANHUAN_RIVAL_NAMES.length];
  const openingStage = XUANHUAN_STAGES[(seed + 1) % XUANHUAN_STAGES.length];
  const motifA = titleCtx?.primaryMotif || '古道真意';
  const motifB = titleCtx?.secondaryMotif || '隐秘命格';
  const cheat = titleCtx?.cheatLabel || '逆天悟性推演面板';
  const styleLine =
    titleCtx && titleCtx.styles.length > 0 ? titleCtx.styles.join(' / ') : '杀伐果断 / 越阶逆袭';
  const cleanHook = worldSrc
    ? worldSrc.coreHook.replace(/《[^》]+》/g, '样本架构')
    : '弱肉强食的广袤修行世界，宗门林立、机缘与杀机并存。';
  const cleanGf = gfSrc
    ? gfSrc.goldenFingerPattern.replace(/《[^》]+》/g, '样本机制')
    : '凡俗残篇一眼看穿破绽，实战破境持续截留高额悟道收益。';

  return {
    genreLabel: '玄幻仙侠',
    worldRule: [
      `【核心世界规则（世界观权重 ${weights.worldBuilding}%）】大道争锋、弱肉强食的广袤修行世界，围绕「${motifA}」与「${motifB}」展开阶层博弈。`,
      `1. 灵根出身决定常人上限，但真正掌控「${motifA}」底层规律者可越阶改写生死秩序。`,
      `2. 核心脉络融合：${cleanHook}`,
      worldSrcName
        ? `3. 节奏特性：吸收《${worldSrcName}》的高燃升级闭环与冲突密度，爽点密集不拖沓。`
        : '3. 境界体系清晰（炼气→筑基→金丹→元婴→化神），每次突破都有实打实的战力碾压。',
    ].join('\n'),
    goldenFinger: [
      `【${cheat}（金手指权重 ${weights.goldenFinger}%）】`,
      `• 核心机制：${cleanGf}`,
      `• 实战兑现：每次围绕「${motifA}」破局、破境或斗法都能截留高额成长收益，形成滚雪球式越阶成长。`,
      gfSrcName
        ? `• 融合强化：结合《${gfSrcName}》的高反馈外挂节奏，前期立威够快、中后期上限够高。`
        : '• 强隐蔽反差：外人眼中的籍籍无名之辈，实则早已把关键神通推演至圆满大成。',
    ].join('\n'),
    protagonistCard: [
      `【主角人设卡：${protagName}（风格：${styleLine}）】`,
      comedySrc
        ? `• 性格基底：${comedySrc.protagonistArchetype}`
        : '• 表层气质：不争无谓口舌，平日低调发育，该亮剑时绝不留半点后患。',
      `• 里层底色：道心坚定、洞察极深，擅长围绕「${motifB}」一击制敌，以弱胜强。`,
      '• 核心口癖：“你们压箱底的传承，就只有这点变化？” / “既然动了杀心，就别指望我只废你半身修为。”',
      comedySrcName
        ? `• 融合反差：吸收《${comedySrcName}》的爽利对话节奏，让玄幻对抗更有呼吸感与网感。`
        : '• 爽感反差：越阶破局干脆利落，幕后老祖当场震动亲自现身。',
    ].join('\n'),
    dialogueLead: `【玄幻燃爽节奏指南（权重 ${weights.comedyAndMemes}% · 风格：${styleLine}）】舍弃冗长招式说明，用干脆利落的动作起手、对手震惊反应和一针见血的短台词拉满高燃爽感。`,
    baseChapters: [
      {
        chapterNo: 1,
        title: `第1章：${openingStage}遭刁难，我一眼看穿对手功法的三处致命死穴`,
        hook: `宗门考核临近，${protagName}在${openingStage}遭权贵弟子${rivalName}当众截走月俸资源并逼签外放契。`,
        conflict: `${rivalName}仗着内门背景步步紧逼，扬言${protagName}若接不住三招便当场逐出山门。`,
        payoff: `${protagName}激活「${cheat}」，瞬间洞悉对方功法流转破绽，借「${motifA}」一招反制抽飞${rivalName}立威。`,
        memeLine: '“练了三年连起手灵息都漏风，就这还敢号称同阶无敌？”',
      },
      {
        chapterNo: 2,
        title: `第2章：逆向补全残缺秘术，${motifB}异象惊动山门长老`,
        hook: `${rivalName}怀恨在心，暗中借考核任务把一份公认必败的残缺难题塞给${protagName}。`,
        conflict: '众人等着看他修为受损、彻底沦为笑柄，执事堂亦冷眼旁观。',
        payoff: `${protagName}借「${cheat}」剔除隐患并重塑脉络，当场引动「${motifB}」异象，收获远超内门真传的罕见机缘。`,
        memeLine: '“师兄送来的这份残卷成色不错，下回还有这种好事，记得多送几份。”',
      },
      {
        chapterNo: 3,
        title: `第3章：宗门大比一招定胜负，昔日轻视者当场变色`,
        hook: `宗门大比开战，幕后推手暗中把${protagName}划入最凶险的淘汰组。`,
        conflict: '对手祭出高阶灵器步步压迫，意图借擂台规矩当众废掉他的根基。',
        payoff: `${protagName}借前两章积攒的「${motifA}」底牌临阵破境，一招击碎灵器夺得魁首，并撕开山门背后更大暗线的第一角。`,
        memeLine: '“下一位一起上吧，我赶着回去领赏赐，不想耽误晚饭。”',
      },
    ],
    openingSample: `${openingStage}的青石阶泛着微凉的湿气，四周外门弟子围成半圈，目光里大多带着几分袖手旁观的冷淡。
${rivalName}横步挡在阶前，脚尖轻蔑地踢翻了地上的木匣：“${protagName}，下品资质就别浪费宗门的灵资了。今儿你主动把名额让出来，我还能替你在执事堂说句好话。”
人群里响起几声低笑。高台边缘的执事垂着眼皮，显然早已默许。
${protagName}蹲下身，慢条斯理将滚落的木匣拾起拍去浮灰，视线掠过${rivalName}周身剧烈鼓荡的灵光。
一行只有他自己能看见的淡金推演纹路倏然在眼底铺开——
【功法流转破绽已标定：第三息气海回转滞涩，左肋空门暴露七分。】
${protagName}站直身子，指节轻轻摩挲过腰间旧兵刃，笑了笑：“东西可以给你，前提是你先接我一招。接住了，我立马转身走人。”
${rivalName}嗤笑一声，灵光暴涨迎面压来，可杀招尚未递实，${protagName}已贴着那道致命空门一步欺近，反手一击精准落在他腕脉死穴上。
一声闷响炸开，${rivalName}踉跄倒退七步撞上石柱，满场哄笑声戛然而止。`,
  };
}

export function buildCoderIsekaiGenrePack(
  weights: FusionWeights,
  worldSrcName: string,
  gfSrcName: string,
  comedySrcName: string,
): GenreBlueprintPack {
  return {
    genreLabel: '程序员穿书热更',
    worldRule: [
      `【核心世界规则（世界观权重 ${weights.worldBuilding}%）】整个修仙界其实是天道强行把主角烂尾网文草稿编译上线后的“生产环境”。`,
      '1. 功法 = 祖传业务代码，流传越久冗余越多，动不动就灵气泄漏（内存泄漏）或走火入魔（死锁/堆栈溢出）。',
      '2. 护山大阵 = 高并发分布式网关，宗门长老从来不写异常处理，一旦输入非法灵力参数就会全山蓝屏。',
      '3. 渡劫飞升 = 天道主节点的压力测试，只有通过边界校验且没触发熔断的修士才能拿到上界接口凭证。',
      worldSrcName
        ? `4. 融合拆书基因：吸收《${worldSrcName}》的设定张力，让每次修 Bug 都直接牵动宗门利益与全大陆格局。`
        : '4. 每次热更新都会生成公开“天道更新日志”，引发正魔两道疯狂脑补与追捧。',
    ].join('\n'),
    goldenFinger: [
      `【天道源码热更新终端（金手指权重 ${weights.goldenFinger}%）】`,
      '• 查看权限（Read）：目光扫过万物即可浮现注释、作者当年留下的TODO吐槽、灵力调用栈与致命Bug标红。',
      '• 热更新权限（Hotfix）：消耗“吐槽震惊值/算力灵石”，可对阵法、法宝、功法提交实时补丁（限流、熔断、空指针保护、回滚到3秒前状态）。',
      gfSrcName
        ? `• 融合强化：结合《${gfSrcName}》的成长反馈机制，每修一个线上P0级大Bug就提权升级，同时随机暴露当年羞耻草稿注释。`
        : '• 制约与笑点：提交PR必须附带规范的 Commit Message，且每修一个线上P0级大Bug，天道就会给主角提高一级权限，同时随机暴露主角当年写下的羞耻草稿注释。',
    ].join('\n'),
    protagonistCard: [
      '【主角人设卡：林默（毒舌全栈架构师 × 烂尾作者）】',
      '• 表层气质：黑眼圈常驻、只想早点修完Bug回现代补觉的咸鱼打工人；说话带点死感吐槽，情绪稳定得像凌晨三点处理线上事故的老运维。',
      '• 里层底色：重度代码洁癖 + 护短狂魔；看到逻辑稀碎的功法和蠢到离谱的反派套路就手痒，忍不住当场重构顺便把反派脸抽肿。',
      '• 核心口癖：“这玩意儿也能跑通？上线前谁批的？” / “别装了，你那招的冷却时间我都给你改成404了。”',
      comedySrcName
        ? `• 融合反差：借鉴《${comedySrcName}》的人物张力，主角越想低调下班，反派与掌门越把他脑补成执掌天道的远古太上道祖。`
        : '• 喜剧反差：自己觉得只是在改低级语法错误，外人眼里却是言出法随、重塑天地法则的绝世仙尊。',
    ].join('\n'),
    dialogueLead: `【玩梗权重 ${weights.comedyAndMemes}%】每 3–5 句对话必抛一次“修仙庄严台词 × 程序员接地气吐槽”的反差包袱，绝不堆砌干瘪说教。`,
    baseChapters: [
      {
        chapterNo: 1,
        title: '第1章：刚穿进自己写的屎山，掌门就拿死循环大阵怼我脸？',
        hook: '林默一睁眼正跪在诛仙大殿，掌门玄霄子指责他私改天道法则，开启护山大阵准备当场炼化他。',
        conflict: '大殿剑气纵横、全宗门修士看死人一样盯着他；林默却在视野里看到了满屏飘红的“StackOverflowError：诛仙阵第7行未设退出条件”。',
        payoff: '林默随手往阵眼塞了半块缺角灵石当空指针校验参数，号称毁天灭地的诛仙大阵当场蓝屏熄火，还顺手弹出了他当年写的羞耻TODO注释。',
        memeLine: '“掌门，你这诛仙阵连空指针校验都没写，真不怕天道把你们全宗门进程直接Kill掉？”',
      },
      {
        chapterNo: 2,
        title: '第2章：三行补丁修好万年灵脉，全宗长老连夜喊我老祖',
        hook: '护山大阵熄火引来魔道暗桩趁虚而入，掌门急得胡子乱颤，以为宗门大难临头。',
        conflict: '大长老死鸭子嘴硬说林默是妖言惑众，非要强行重启老阵法，结果灵脉倒灌眼看就要炸山。',
        payoff: '林默亮出热更新终端，给护山大阵加上“限流熔断+自动回滚”补丁，三秒把魔道暗桩的反噬伤害原路反弹回去，顺便把宗门灵气产出拉高了三倍。',
        memeLine: '“行吧，看在你们五险一金还没跑路的份上，先给你推个Hotfix——记得把技术债结了，五万灵石不开发票。”',
      },
      {
        chapterNo: 3,
        title: '第3章：魔尊提刀上门做Code Review，结果当场被我迪化',
        hook: '原著最大反派灭世魔尊听闻天道异动，亲自撕裂虚空降临青云宗，点名要斩杀篡改法则的狂徒。',
        conflict: '全宗上下腿软跪地，林默扫了一眼魔尊的本命魔剑，发现那玩意儿竟是自己当年复制粘贴的半成品，还带一个“周二自动掉线”的隐藏定时任务。',
        payoff: '今天正好周二。林默掐表倒数三二一，魔尊的灭世魔剑准点熄火蓝屏；魔尊瞬间瞳孔地震，认定林默已参透因果大道，当场抱拳求林默收自己当架构学徒。',
        memeLine: '“魔尊哥，别摆造型了，还有三秒你的本命魔剑就该触发我当年写的周二定时重启了——三、二、一，你看，黑屏了吧？”',
      },
    ],
    openingSample: `大殿里静得连根针掉地上都听得见。
林默揉着发酸的后颈爬起来，差点以为自己熬夜赶稿猝死出幻觉了——满屋子白胡子老头穿着宽袍大袖，头顶还悬浮着一块泛红光的半透明日志框：
【警告：青云宗护山大阵第42行存在无限嵌套循环，预计60秒后内存溢出】
“狂徒！竟敢妄议护山大阵！”高台上的掌门玄霄子胡子气得直翘，一巴掌拍碎玉案，“今日不拿你祭阵，我青云宗颜面何存？”
林默愣了两秒，忽然乐了。
他拍掉裤腿上的灰，抬手指了指头顶那团直冒黑烟的剑阵：“掌门，先别急着喊口号。这阵法是我上周三凌晨两点赶稿随手糊弄的，里面连个退出条件都没写。你要是再往里灌灵力，不用我动手，它自己就能把山头炸成平地。”
玄霄子脸色瞬间一僵，刚要冷笑反驳，头顶阵盘“滋啦”一声炸出大片火花。
全殿修士齐刷刷抬头，只见半空中凭空飘出一行血红大字——
【NullPointerException：灵石余额不足，请尽快联系作者热更新。】`,
  };
}
