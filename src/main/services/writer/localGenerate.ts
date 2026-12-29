import type {
  ChapterGenerateRequest,
  ChapterItem,
  ContinuationDirection,
  NextChapterOutlineRequest,
} from '../../../shared/types';
import { pickAlly, pickAntagonist, pickProtagonist, stripQuotes } from './characters';
import { sanitizeProseConcept } from './fusionDna';
import { countChars } from './textUtils';

/** 细纲里写给作者看的指令（「300字内切入…」「承接上章…」）不能当正文抄进章节 */
const AUTHOR_INSTRUCTION = /\d+\s*字内|承接上章/;

/** 把梗概整理成可放进开篇的叙述：去掉「XX文」这类题材说明，「主角」换成人名，只取完整句子 */
function toOpeningNarration(premise: string, protagName: string): string {
  const sentences = (sanitizeProseConcept(premise).match(/[^。！？]+[。！？]/g) ?? [])
    .filter((s) => !/文(?=[，：。])|题材|[男女]频/.test(s))
    .map((s) => s.replace(/主角/g, protagName));
  let text = '';
  for (const s of sentences) {
    if (text.length + s.length > 110) break;
    text += s;
  }
  return text;
}

export function buildLocalExpandText(req: ChapterGenerateRequest, targetWords: number): string {
  const protag = pickProtagonist(req.characters);
  const antag = pickAntagonist(req.characters);
  const ally = pickAlly(req.characters);
  const { chapter, project, openForeshadows } = req;

  const cleanGf = sanitizeProseConcept(project.goldenFinger).slice(0, 32);
  const goldenFingerText = cleanGf.length >= 2 ? cleanGf : '暗中蓄势已久的底牌';
  const outlineHook = chapter.outlineHook.trim();
  const hook =
    (AUTHOR_INSTRUCTION.test(outlineHook) ? '' : outlineHook) ||
    `${protag.name}刚一踏进现场，四周原本嘈杂的议论声便像被无形之手掐断了一样骤然落下。`;
  const conflict =
    chapter.outlineConflict.trim() ||
    `${antag.name}居高临下堵住去路，摆明了要当着所有人的面拿${protag.name}立威。`;
  const payoff =
    chapter.outlinePayoff.trim() ||
    `${protag.name}借${goldenFingerText}当众拆穿致命破绽，一招把局势彻底翻盘。`;
  const memeLine =
    stripQuotes(chapter.memeLine) ||
    stripQuotes(protag.catchphrase) ||
    '先别急着放狠话，你这破绽大得我都替你尴尬。';
  const antagLine =
    stripQuotes(antag.catchphrase) || '识相点自己低头认错，省得大家难看。';
  const foreshadowHint = openForeshadows.find((f) => f.status === 'open');
  const secondForeshadow = openForeshadows.filter((f) => f.status === 'open')[1];
  const allyName = ally?.name ?? '旁侧的知情者';

  // 第 1 幕：若为全书第 1 章，先用 2 段自然交代身份处境与世界前提，再切入现场压迫
  const openingNarration = toOpeningNarration(project.premise, protag.name);
  const openingPremiseParas: string[] =
    chapter.chapterNo === 1
      ? [
          `${protag.name}比谁都清楚眼下的处境。${openingNarration || '地位与资源向来只向掌握规则的人倾斜，没有靠山的人连喘口气的余地都得自己争。'}旁人早就把${protag.name}划进了随时可以舍弃的名单。`,
          `也正因如此，当今天这场早有预谋的刁难终于落到头上时，${protag.name}反而比任何人都冷静。账要一笔笔算，局也要一步步破——从踏进眼前这处是非之地起，就没打算按别人的剧本低头认命。`,
        ]
      : [];

  const act1: string[] = [
    ...openingPremiseParas,
    `场子里的空气冷得像是能结出一层薄霜。${hook}`,
    `四面八方投来的视线里，九成带着看热闹的幸灾乐祸，剩下一成干脆已经在替${protag.name}盘算待会儿怎么收场。没人相信，一个看似毫无依仗的家伙，真能从今天这场局里囫囵着走出去。`,
    `${antag.name}慢条斯理往前踏了半步，袖口带起一阵不轻不重的风，指节在桌沿敲出两声闷响：“${antagLine}”`,
    `声音不大，却带着常年居于高位养出的不容置疑。站在外围的几个人立刻交换起眼色，有人压低声音嘀咕：“这回可踢到铁板上了，真以为靠几分小聪明就能混过关？”`,
    `${protag.name}没急着接话，视线反倒先扫了一圈场中陈设，又在${antag.name}略微发紧的指节上停了半秒。外表稳如泰山，实则心里已经把退路、筹码和破绽全过了两遍。`,
    `“规矩听起来挺体面，”${protag.name}顺手拍掉袖口并不存在的灰尘，眉梢微挑，“只是我这个人有个毛病——别人画好的圈，我一般不爱乖乖往里站。”`,
  ];

  // 第 2 幕：矛盾升级与多轮博弈
  const act2: string[] = [
    `话音一落，周围顿时响起几声毫不掩饰的嗤笑。眼下局势明摆着一边倒——${conflict}`,
    `${antag.name}眼底闪过一丝冷意，抬手便朝身后示意。立刻有几名心腹横移半步，将左右通道不动声色地堵死，连空气里的压迫感都瞬间沉了三分。`,
    `“嘴硬的人我见多了，”${antag.name}冷哼一声，“可等到真正要付代价的时候，骨头软得比谁都快。今天这条件，你接也得接，不接，就别怪我不讲体面。”`,
    `${allyName}在人群边缘暗暗捏了把汗，嘴唇动了动，明显想出声提醒，却被场中的肃杀气氛硬生生压了回去。明眼人都看得出来，这根本不是商量，而是单方面的逼宫。`,
    `“条件写得倒是滴水不漏，”${protag.name}不退反进，脚步轻得几乎听不见，却一步跨到了众人视线的正中央，“可你刚才漏算了一件事——如果这套规矩本身就带着要命的漏洞呢？”`,
    `满场静了一瞬，紧接着轰然议论起来。${antag.name}脸色彻底沉了下来，声音压得极低：“信口雌黄！你连门都没摸透，也敢在这里大放厥词？既然你想自取其辱，那我就当着众人的面成全你！”`,
    `话未说完，压迫骤然升级。所有人的呼吸都不自觉屏住，连最看好戏的几个旁观者都下意识往后退了半步——这一击落下，寻常人怕是连还嘴的力气都剩不下。`,
  ];

  // 第 3 幕：底牌反杀与高燃爽点
  const act3: string[] = [
    `偏偏就在所有人都以为胜负已定的瞬间，${protag.name}忽然笑了。`,
    `“${memeLine}”`,
    `话音刚落地，全场哄笑还没来得及出口，异变陡生！${protag.name}指尖微动，一直在暗中蓄力的「${goldenFingerText}」骤然发动，精准无比地切进了对方最引以为傲的薄弱节点！`,
    `${payoff}`,
    `“砰！”一声脆响震得近处案几上的茶盏齐齐跳起半寸，滚烫的茶水溅了一桌。原本稳操胜券的阵势，竟在电光石火间被撕开了一道刺眼的口子！`,
    `${antag.name}脸上的得意瞬间僵死，瞳孔骤然收缩，喉结上下滚动了两下，半天没能挤出一个完整音节：“不可能……你怎么会知道那处死角？！你什么时候动的手脚？！”`,
    `“什么时候？”${protag.name}收起手，语气平淡得像刚办完一件顺手小事，“从你第一句拿规矩压我的时候，我就顺手帮你把账算了一遍。可惜啊，你光顾着摆架子，压根没留意脚底下早就漏风了。”`,
    `满场死寂足足持续了三息，随后彻底炸开！刚才还跟着起哄嘲讽的旁观者齐齐变了脸色，有人手里的折扇差点没拿稳，再看向${protag.name}时，眼底的轻蔑早已被惊疑与忌惮取代。`,
    `${allyName}长长呼出一口气，眼神亮得惊人——这一手反客为主实在太狠、太干脆，不仅把绝境翻成了顺风局，更当众把${antag.name}攒了多年的威信按在地上狠狠摩擦了一遍。`,
  ];

  // 第 4 幕：战果兑现与章末断章钩
  const act4: string[] = [
    `局势彻底倒转。${antag.name}胸口剧烈起伏，进也不是、退也不是，最终只能咬着牙强行吞下这口闷亏，声音从牙缝里挤出来：“算你狠……今天的账，我记下了！”`,
    `“记下就好，别忘了连本带利，”${protag.name}顺手将此番赢下的关键筹码收入囊中，抬眼扫过鸦雀无声的众人，“对了，刚才还有谁说要教我规矩来着？现在机会还在，要不要顺便一块儿试试？”`,
    `无人敢应声。原本堵住去路的那几名心腹下意识侧身让开一条宽敞通道，连头都不敢抬得太高。`,
    `人群散开时，${protag.name}步伐依旧从容，可一走出众人视线，指尖却不动声色地摩挲了一下刚才缴获的线索。这一局赢得漂亮，却也意味着自己彻底站到了明面上的风口浪尖。`,
    foreshadowHint
      ? `没人注意到，就在众人乱成一团的当口，${protag.name}余光瞥见角落里一闪而过的异常痕迹——那分明正牵连着「${foreshadowHint.title}」。看来眼前这盘棋，远比表面看起来水深得多。`
      : `人群彻底散尽后，暗处一道极冷的目光悄然落在了${protag.name}的背影上。第一场仗确实打得痛快，可真正藏在幕后的大麻烦，才刚刚被这一声脆响彻底惊动。`,
  ];

  // 如果目标字数 >= 2600（如 4000 字标准章），在本地模式下继续补充高密度场景博弈、对话细节与双线伏笔，逼近目标字数
  const bonusScenes: string[] = [
    // 补强场景 A：入场前夜/外围信息差铺垫
    `往回倒推一刻钟，其实这场风波早有端倪。${protag.name}来之前就摸清了这里的潜规则——表面讲的是资历与规矩，暗地里比的却是谁先亮出让人不敢接招的底牌。这也是为何刚才对手一再试探，他却始终稳坐钓鱼台的原因。`,
    `旁边一个低着头的杂役端着茶盘快步经过，袖口微微发抖，显然在这地方见惯了弱肉强食的戏码。${protag.name}顺口谢了一声，顺带把那张写着条目的单子翻到了背面——果然，在最不起眼的角落里，藏着一行被人刻意淡化的附加条款。`,
    `“有意思，”${protag.name}唇角微弯，指腹在那行小字上轻轻一刮，“明面上的坑是给傻子跳的，背面的字，才是专门留着卡脖子用的。”`,
    // 补强场景 B：对峙过程中的群体反应与二轮交锋
    `场中气氛再度绷紧时，站在一侧的几名墙头草忍不住交头接耳。“你看他那副模样，是真有底气还是硬撑？”“管他呢，反正${antag.name}今天把话都说到这份上了，他就算长了三头六臂，也得先脱层皮！”`,
    `听到这些毫不避讳的窃窃私语，${antag.name}嘴角的讥讽更浓了几分，故意提高音量让全场都能听清：“听见了吗？公道自在人心。你现在服个软，把东西双手奉上，今天这事还能给你留几分体面。”`,
    `“体面是自己挣的，不是靠嗓门大喊出来的，”${protag.name}抬眼迎上对方锐利的目光，不紧不慢竖起两根手指，“第一，你那套说辞里有三处前后矛盾；第二，你越是急着让我签字画押，就越说明你比我更怕拖过今天。”`,
    `这话像一根细针，不偏不倚扎进了${antag.name}最隐秘的痛处。他眉峰猛地一跳，虽然极力维持镇定，但袖底骤然攥紧的拳头，还是让眼尖的几个老狐狸看出了端倪。`,
    `人群里原本一面倒的风向，头一次出现了一丝微妙的松动。有人开始重新打量眼前这个看似年轻却城府极深的来客，心头隐隐冒出一个念头：今天这场好戏，恐怕真要翻车！`,
    // 补强场景 C：底牌触发时的细节描写与连锁反应
    `就在局势彻底逆转的那一刹那，场中所有原本运转顺畅的布置同时发出刺耳的异响。光影交错间，${protag.name}的动作快而不乱，每一步都精准踩在节奏点上，仿佛早就把今晚的一切演练过十遍。`,
    `“停下！快给我停下！”${antag.name}彻底失了方寸，哪还有半分刚才云淡风轻的派头，连声音都劈了叉，“你到底动了什么手脚？！给我把东西交出来！”`,
    `“急什么，”${protag.name}侧身避开扑面而来的气浪，顺手把桌上一枚象征权柄的信物轻轻按在掌心，“按照你刚才自己定下的规矩，谁破了局，筹码归谁。这么多双眼睛盯着呢，你不会想当场赖账吧？”`,
    `一句话把${antag.name}堵得哑口无言。四周几十道目光齐刷刷聚焦在他脸上，仿佛都在等着看他怎么咽下这颗自己亲手种下的苦果。`,
    `“好……很好！”${antag.name}脸皮抽搐了两下，终究不敢在众目睽睽之下彻底撕破脸皮，只能强压着翻涌的怒火挥了挥手，“算你赢了这一回！不过你别得意太早，这地方的水，深得能把你连骨头都吞下去！”`,
    // 补强场景 D：战后复盘、收益盘点与第二层悬念
    `走出大门百步，夜风迎面吹来，带着几分微凉的草木气息。${allyName}快步追了上来，压低声音连珠炮似的发问：“你刚才那一手也太险了！万一他真不顾规矩直接翻脸动手，咱们可连退路都没留！”`,
    `“他不敢，”${protag.name}停下脚步，回头望了一眼灯火通明却已乱作一团的院落，“越是看重权势和名声的人，越怕在所有人面前把底牌掀个底朝天。我赌的不是他的仁慈，而是他输不起。”`,
    `说着，${protag.name}摊开掌心，仔细端详起刚刚到手的战利品。借着廊下微弱的灯光，原本看似普通的物件表面竟浮现出一道极细的暗纹，随着呼吸微微发烫，隐隐与「${goldenFingerText.slice(0, 24)}」产生了奇妙的共鸣。`,
    secondForeshadow
      ? `“等一下……”${protag.name}眼神倏然一凝。那暗纹所指向的线索，竟然与「${secondForeshadow.title}」严丝合缝地对上了！原来今天这场看似偶发的冲突，背后竟早就牵着另一条更大的线。`
      : `“原来如此……”${protag.name}眼底闪过一抹了然的冷光。表面上这只是场小小的立威冲突，可从这件战利品上的印记来看，真正针对自己的杀局，恐怕在三天之内就会正式落下。`,
    `巷口尽头的阴影里，忽然传来两声极轻、却极有规律的叩击声。一名身披深色斗篷的信使不知何时出现在十步之外，朝${protag.name}微微颔首，反手将一封没有署名的漆封密信递到了灯光边缘。`,
    `“阁下今日一战，我家主上很感兴趣，”信使声音沙哑而克制，透着一股说不出的寒意，“主上托我带一句话——明晚子时之前，若不想被卷进更大的旋涡，最好亲自来赴这一场约。”`,
    `话音未落，来人已转身没入浓重夜色，只留下那封冰凉刺骨的密信，以及信封背面一个令人头皮发麻的熟悉徽记。${protag.name}拆开封泥扫了一眼，嘴角非但没沉，反而勾起一抹更冷、更兴奋的弧度：“来得正好，省得我一个个找上门了。”`,
  ];

  const baseParagraphs = [...act1, ...act2, ...act3, ...act4];
  let combined = baseParagraphs.join('\n\n');
  if (countChars(combined) >= targetWords * 0.85 || targetWords <= 1400) {
    return combined;
  }

  // 插入补强场景，使本地 4000 字草稿具备完整起承转合体量
  const expandedParagraphs = [
    ...act1,
    ...bonusScenes.slice(0, 3),
    ...act2,
    ...bonusScenes.slice(3, 8),
    ...act3,
    ...bonusScenes.slice(8, 13),
    ...act4,
    ...bonusScenes.slice(13),
  ];
  combined = expandedParagraphs.join('\n\n');

  // 若用户选择 4000–5000 字，按三段递进场景补充夜谈复盘、外部风声与新危机，绝不重复粘贴或倾倒大纲摘要
  const lateExpansionScenes: string[][] = [
    [
      `回到落脚处时，油灯刚点亮，窗外却飘起一阵细雨。${protag.name}把今天缴获的几样物件一字排在案上，指腹慢慢摩挲过边缘的刻痕，心底把整场交锋的漏洞又过了一遍。`,
      `${allyName}端来一碗热茶放在桌角，忍不住摇头：“照你这么个打法，明天一早整个圈子都得传疯。${antag.name}背后那些躲在暗处的老家伙，肯定不会再把你当成软柿子捏了。”`,
      `“不把我当软柿子，才好谈真正的大买卖，”${protag.name}抿了口热茶，指尖在桌面上轻轻点出节奏，“记住，在这个地方，低调换不来活路，只有把每一次反杀都打成招牌，主动权才会彻底握在自己手里。”`,
      `正说着，桌案上的信物突然再次轻颤了一下，一道前所未见的微光贴着桌面一闪而过，隐隐指向城中最深、也最忌讳的那片禁区。窗外惊雷恰好炸响，把屋里两人的神色照得明暗交错。`,
    ],
    [
      `半个时辰后，巷子外头传来一阵急促的马蹄与脚步声，紧接着又在十丈外戛然而止。有人提着风灯站在雨幕里张望了片刻，像是在确认院中灯火究竟亮在哪一间屋子。`,
      `${allyName}下意识按住门闩，压低嗓音：“是${antag.name}那边派来盯梢的？要不要趁雨夜从后墙绕出去？”`,
      `“不必躲，”${protag.name}吹熄桌边多余的一盏烛火，只留下一线昏黄灯光，“他们肯连夜派人蹲点，说明刚才那一击正好戳在了他们的软肋上。越是慌了手脚的人，越容易在明天的局里自己露出马脚。”`,
      `雨点砸在青瓦上发出密集的噼啪声，院墙外那盏风灯晃了两下，终于在湿冷的夜雾里缓缓退远。可谁都清楚，这不过是更大反扑落下前的短暂喘息。`,
    ],
    [
      `临近三更，细雨渐歇，屋檐滴水声一声接一声敲在石阶上。${protag.name}靠在窗边整理着刚理顺的脉络，呼吸平稳，眼底却亮得惊人。`,
      `今日这一步棋虽然走得险，但既拿到了实打实的筹码，也逼出了对手藏在明面后的第一层反应。接下来只要顺着今晚那封无名密信的线索摸过去，谁是棋手、谁是棋子，很快就能见分晓。`,
      `${protag.name}反手合上窗扇，将那枚发烫的信物稳妥收进怀里，转身吹灭了最后一盏油灯。明日天亮之后，真正的大戏才算正式开锣。`,
    ],
  ];
  for (let i = 0; i < lateExpansionScenes.length && countChars(combined) < targetWords * 0.88; i += 1) {
    combined = `${combined}\n\n${lateExpansionScenes[i].join('\n\n')}`;
  }

  return combined;
}

export function buildLocalContinueText(req: ChapterGenerateRequest, targetWords: number): string {
  const protag = pickProtagonist(req.characters);
  const antag = pickAntagonist(req.characters);
  const direction: ContinuationDirection = req.direction ?? 'fusion-auto';
  const foreshadow = req.openForeshadows.find((f) => f.status === 'open');
  const rawUserInstruction = req.customInstruction?.trim() ?? '';
  const cleanUserInstruction = sanitizeProseConcept(rawUserInstruction).slice(0, 64);
  const cleanGf = sanitizeProseConcept(req.project.goldenFinger).slice(0, 24);

  const fusionAutoLead =
    cleanUserInstruction.length >= 4
      ? `场间僵持不过三息，${protag.name}眸色陡然一凝，趁着众人注意力被正面牵制的间隙果断出手——${cleanUserInstruction}。原本看似严丝合缝的局势，瞬间被撕开了一道致命口子。`
      : `场间僵持不过三息，${protag.name}目光已精准锁死眼前局势里最不起眼的那道破绽。旁人只盯着明面上的气势高低，他却已借${cleanGf || '早早埋下的底牌'}把整盘暗账倒推了个底朝天。`;

  const coreBlocks: Record<ContinuationDirection, string[]> = {
    'fusion-auto': [
      fusionAutoLead,
      `${antag.name}察觉到对方的视线变化，神色微滞，下意识往前迈了半步试探：“你看出了什么？”`,
      `“不急，”${protag.name}不紧不慢抬手按住眼前器物，语气平得听不出波澜，“你刚才定的规矩，少算了一件事——真按你的玩法倒推回去，现在坐不住的，该换人了。”`,
      `话音落地，周围原本袖手旁观的几道目光骤然一凛。几乎在同一瞬间，局势底层的天平发出一声清晰的错位轻响，原本压在${protag.name}头顶的势头，被硬生生反扣回了${antag.name}自己身上。`,
    ],
    comedy: [
      `${protag.name}歪了歪头，一脸诚恳地看向气得发抖的${antag.name}：“别光瞪眼啊，你要是没词儿了，我可以借你两句台词——比如‘此子断不可留’之类的？”`,
      `旁边几个原本绷着脸的围观者没忍住，“噗嗤”一声笑漏了气，又赶紧捂住嘴假装咳嗽。`,
      `${antag.name}老脸涨成猪肝色，手指戳得几乎要碰到${protag.name}鼻尖：“你……你休要口舌逞能！”`,
      `“这就急了？”${protag.name}顺手拉过一把椅子大马金刀坐下，“刚才不是挺威风的吗？继续呀，我瓜子还没磕完呢。”`,
    ],
    cliffhanger: [
      `喧闹声渐渐平息，可${protag.name}刚迈出门槛半步，脚步却猛地顿住。`,
      `怀里原本沉寂的贴身物件毫无征兆地发烫起来，一道刺目的警示微光几乎擦着指缝闪过。`,
      foreshadow
        ? `脑海里瞬间划过「${foreshadow.title}」的念头——不对，有人比他预想的更早动了手脚！`
        : `巷口尽头的阴影里，不知何时多出一道撑着黑伞的身影，正隔着几十步距离冲他缓缓抬起手。`,
      `“找到你了。”那声音极轻，却像贴着耳廓响起，“游戏，现在才算正式开始。”`,
    ],
    twist: [
      `所有人都以为这局已经尘埃落定，连${antag.name}都暗暗松了半口气。`,
      `偏偏在这当口，${protag.name}慢悠悠从袖兜里摸出另一张早就备好的底牌，反手按在了桌心：“等等，谁跟你说刚才那份就是全部了？”`,
      `满屋子视线瞬间定格。刚才还在替${antag.name}帮腔的中间人脸色“唰”地白了，转身就想往门外溜，却被早就守在门口的人一把按回了原位。`,
      `局势在一息之间彻底倒转——原来从踏进这扇门的第一秒起，真正踩进陷阱的，压根就不是${protag.name}。`,
    ],
    conflict: [
      `${antag.name}彻底撕破了体面，袖袍猛地一甩，压低声音喝道：“拦住他！今天谁放他踏出这道门，拿谁试问！”`,
      `四五名护卫闻声同时欺身围拢，退路瞬间被封得严严实实。`,
      `${protag.name}眼皮都没多抬一下，脚尖顺势勾起地上一块碎木稳稳掂在手里：“人多势众？行啊，那我就顺手把你们的医药费一并算进赔偿清单里。”`,
      `话音未落，${protag.name}不退反进，贴着最前面那人的空门一步切入，干脆利落一记反制直接把领头之人掀翻在地，满场瞬间鸦雀无声。`,
    ],
  };

  const parts = [...coreBlocks[direction]];
  if (targetWords >= 1000) {
    parts.push(
      `余波未散，围观人群中已有人按捺不住低声惊呼。${antag.name}脸色青一阵白一阵，显然没料到局势会脱离掌控到这种地步，连带着身后几名原本趾高气扬的跟班都下意识往后退了半步。`,
      `${protag.name}拍了拍掌心灰尘，目光平静地扫过全场：“现在，我们可以心平气和地聊正事了吗？今天这笔账，我还远远没跟你算完。”`,
      foreshadow
        ? `话音刚落，角落里一抹不起眼的微光忽然闪灭——那正是「${foreshadow.title}」提前发出的征兆。${protag.name}眸色微沉，意识到幕后真正的大鱼，终于忍不住要亲自浮出水面了。`
        : `可就在众人以为风波暂歇之际，门外忽然传来急促的脚步声与一声变了调的惊呼，一个谁也没料到的变数，正朝着风暴中心疾驰而来。`,
    );
  }

  let output = parts.join('\n\n');
  let extraIdx = 0;
  const followups = [
    `场中死寂被门外骤然逼近的脚步打破。${protag.name}神色不改，只将指尖轻轻搭在袖中底牌上，静静看着来人推开大门——果然，该来的终究躲不过，而这一回，他已经把筹码全攥在了自己手里。`,
    `“看来今晚的热闹，比我想象的还要精彩几分。”${protag.name}迎着门外灌进来的冷风笑了一声，声音不大，却让满屋子人心头同时一震。新的一轮交锋，才刚刚拉开序幕。`,
  ];
  while (countChars(output) < targetWords * 0.8 && extraIdx < followups.length) {
    output = `${output}\n\n${followups[extraIdx]}`;
    extraIdx += 1;
  }
  return output;
}

export function buildLocalNextOutline(req: NextChapterOutlineRequest): ChapterItem {
  const protag = pickProtagonist(req.characters);
  const antag = pickAntagonist(req.characters);
  const last = req.recentChapters[req.recentChapters.length - 1];
  const openFs = req.openForeshadows.find((f) => f.status === 'open');
  const nextNo = req.nextChapterNo;
  const prevPayoff = last?.outlinePayoff?.trim() || '上一章留下的剧烈震动余波';
  const goldenFinger = req.project.goldenFinger.trim().slice(0, 42) || '核心底牌';

  return {
    id: `ch-next-${Date.now()}-${nextNo}-${Math.random().toString(36).slice(2, 5)}`,
    chapterNo: nextNo,
    // 伏笔标题常是「前卷收网引线（源自第3章）」这类内部标签，不能拿来当章节名
    title: `第${nextNo}章：风波未平，${protag.name}再掀底牌`,
    outlineHook: `紧接第${last?.chapterNo ?? nextNo - 1}章「${prevPayoff.slice(0, 36)}」引发的连锁震动，新一方强势人物登门试探，局面骤然升级。`,
    outlineConflict: `${antag.name}联合更高层级势力设下双重陷阱，企图在规则内彻底锁死${protag.name}的退路并夺回筹码。`,
    outlinePayoff: `${protag.name}顺势激活「${goldenFinger}」进阶用法，将计就计当场反客为主，不仅化险为夷还顺手撬动${openFs ? `「${openFs.title}」的关键线索` : '下一阶段核心资源'}。`,
    memeLine: `“上一个觉得稳吃我的人，现在还在琢磨怎么把场子圆回来呢。”`,
    content: '',
    status: 'outline',
    updatedAt: new Date().toISOString(),
  };
}
