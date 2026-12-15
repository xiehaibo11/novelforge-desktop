import type {
  ChapterAiSummary,
  ChapterGenerateRequest,
  ChapterGenerateResponse,
  ChapterItem,
  CharacterCard,
  ContinuationDirection,
  ForeshadowItem,
  LlmConfig,
} from '../../shared/types';
import type { DeAiService } from './deAiService';
import { callLlmChat, isLlmConfigured } from './llmClient';

const DIRECTION_LABEL: Readonly<Record<ContinuationDirection, string>> = {
  conflict: '推进正面打脸与高强度冲突',
  comedy: '强化高频对话玩梗与反差笑点',
  cliffhanger: '埋设强悬念章末断章钩子',
  twist: '抛出意料之外的剧情反转破局',
};

function pickProtagonist(characters: readonly CharacterCard[]): CharacterCard {
  const found = characters.find((c) => c.role === 'protagonist') ?? characters[0];
  if (found) {
    return found;
  }
  return {
    id: 'fallback-protag',
    name: '主角',
    role: 'protagonist',
    archetype: '冷静反套路破局者',
    traits: ['嘴毒心细', '护短'],
    catchphrase: '“规则是你们定的，可漏洞是我先发现的。”',
    currentState: '刚切入冲突现场',
    notes: '',
  };
}

function pickAntagonist(characters: readonly CharacterCard[]): CharacterCard {
  const found =
    characters.find((c) => c.role === 'antagonist') ??
    characters.find((c) => c.role !== 'protagonist');
  if (found) {
    return found;
  }
  return {
    id: 'fallback-antag',
    name: '对手',
    role: 'antagonist',
    archetype: '自负的高位压迫者',
    traits: ['爱面子', '轻敌'],
    catchphrase: '“区区无名之辈，也敢在这里放肆？”',
    currentState: '步步紧逼',
    notes: '',
  };
}

function formatCharacterSummary(characters: readonly CharacterCard[]): string {
  if (characters.length === 0) {
    return '暂无独立角色卡，请严格依据项目梗概保持人设统一。';
  }
  return characters
    .slice(0, 8)
    .map(
      (c) =>
        `- ${c.name}（${c.role}｜${c.archetype}）：特征[${c.traits.join('、') || '鲜明'}]；口癖：${c.catchphrase || '自然口语'}；当前状态：${c.currentState || '正常'}`,
    )
    .join('\n');
}

function formatOpenForeshadows(foreshadows: readonly ForeshadowItem[]): string {
  const openOnes = foreshadows.filter((f) => f.status === 'open').slice(0, 6);
  if (openOnes.length === 0) {
    return '当前无强制回收的未解伏笔。';
  }
  return openOnes
    .map((f) => `- [第${f.plantedChapter}章埋设] ${f.title}：${f.detail}`)
    .join('\n');
}

function buildLocalExpandText(req: ChapterGenerateRequest): string {
  const protag = pickProtagonist(req.characters);
  const antag = pickAntagonist(req.characters);
  const { chapter, project, openForeshadows } = req;

  const hook =
    chapter.outlineHook.trim() ||
    `${protag.name}一踏进现场，四周嘈杂声便像被人掐断了一样骤然落下。`;
  const conflict =
    chapter.outlineConflict.trim() ||
    `${antag.name}居高临下堵住去路，摆明了要拿${protag.name}当场立威。`;
  const payoff =
    chapter.outlinePayoff.trim() ||
    `${protag.name}借助「${project.goldenFinger.slice(0, 28) || '核心底牌'}」直接拆穿破绽，一招把局势彻底翻盘。`;
  const memeLine =
    chapter.memeLine.trim() ||
    protag.catchphrase.trim() ||
    '“先别急着放狠话，你这破绽大得我都替你尴尬。”';
  const foreshadowHint = openForeshadows.find((f) => f.status === 'open');

  const paragraphs: string[] = [
    `场子里的气氛冷得能结霜。${hook}`,
    `周围几双眼睛齐刷刷扫过来，大多带着看热闹的幸灾乐祸。没人觉得${protag.name}今天能囫囵着走出去。`,
    `${antag.name}往前踏了半步，指节在桌沿敲出两声闷响：“${antag.catchphrase.replace(/^[“"]|[”"]$/g, '') || '识相点自己低头认错，省得大家难看。'}”`,
    `眼下局势明摆着一边倒——${conflict}`,
    `${protag.name}却没急着接茬，只是顺手拍掉袖口并不存在的灰尘，抬眼扫过对面那副胜券在握的架势，忽然乐了。`,
    `${memeLine.startsWith('“') ? memeLine : `“${memeLine}”`}`,
    `话音刚落地，全场哄笑还没来得及响起来，异变陡生！`,
    `${payoff}`,
    `“砰！”一声脆响震得茶盏直跳。${antag.name}脸上的得意瞬间僵死，张着嘴半天挤不出半个字，刚才还跟着起哄的旁观者齐齐后退两步，看${protag.name}的眼神彻底变了味。`,
    `${protag.name}收起手，语气平淡得像刚办完一件顺手小事：“账算清了？算清了我就先撤了——对了，刚才谁说要教我规矩来着？”`,
  ];

  if (foreshadowHint) {
    paragraphs.push(
      `没人注意到，就在众人乱成一团的当口，${protag.name}余光瞥见角落里一闪而过的细节——那分明与「${foreshadowHint.title}」隐隐呼应。看来眼前这局，还远没到真正收网的时候。`,
    );
  } else {
    paragraphs.push(
      `人群散开时，暗处却有一道极冷的目光悄然落在了${protag.name}背影上。这第一场仗打得痛快，可真正的大麻烦，才刚刚被彻底惊动。`,
    );
  }

  return paragraphs.join('\n');
}

function buildLocalContinueText(req: ChapterGenerateRequest): string {
  const protag = pickProtagonist(req.characters);
  const antag = pickAntagonist(req.characters);
  const direction: ContinuationDirection = req.direction ?? 'conflict';
  const foreshadow = req.openForeshadows.find((f) => f.status === 'open');

  if (direction === 'comedy') {
    return [
      `${protag.name}歪了歪头，一脸诚恳地看向气得发抖的${antag.name}：“别光瞪眼啊，你要是没词儿了，我可以借你两句台词——比如‘此子断不可留’之类的？”`,
      `旁边几个原本绷着脸的围观者没忍住，“噗嗤”一声笑漏了气，又赶紧捂住嘴假装咳嗽。`,
      `${antag.name}老脸涨成猪肝色，手指戳得几乎要碰到${protag.name}鼻尖：“你……你休要口舌逞能！”`,
      `“这就急了？”${protag.name}顺手拉过一把椅子大马金刀坐下，“刚才不是挺威风的吗？继续呀，我瓜子还没磕完呢。”`,
    ].join('\n');
  }

  if (direction === 'cliffhanger') {
    return [
      `喧闹声渐渐平息，可${protag.name}刚迈出门槛半步，脚步却猛地顿住。`,
      `怀里原本沉寂的贴身物件毫无征兆地发烫起来，一道刺目的警示微光几乎擦着指缝闪过。`,
      foreshadow
        ? `脑海里瞬间划过「${foreshadow.title}」的念头——不对，有人比他预想的更早动了手脚！`
        : `巷口尽头的阴影里，不知何时多出一道撑着黑伞的身影，正隔着几十步距离冲他缓缓抬起手。`,
      `“找到你了。”那声音极轻，却像贴着耳廓响起，“游戏，现在才算正式开始。”`,
    ].join('\n');
  }

  if (direction === 'twist') {
    return [
      `所有人都以为这局已经尘埃落定，连${antag.name}都暗暗松了半口气。`,
      `偏偏在这当口，${protag.name}慢悠悠从袖兜里摸出另一张早就备好的底牌，反手按在了桌心：“等等，谁跟你说刚才那份就是全部了？”`,
      `满屋子视线瞬间定格。刚才还在替${antag.name}帮腔的中间人脸色“唰”地白了，转身就想往门外溜，却被早就守在门口的人一把按回了原位。`,
      `局势在一息之间彻底倒转——原来从踏进这扇门的第一秒起，真正踩进陷阱的，压根就不是${protag.name}。`,
    ].join('\n');
  }

  // Default: 'conflict'
  return [
    `${antag.name}彻底撕破了体面，袖袍猛地一甩，压低声音喝道：“拦住他！今天谁放他踏出这道门，拿谁试问！”`,
    `四五名护卫闻声同时欺身围拢，退路瞬间被封得严严实实。`,
    `${protag.name}眼皮都没多抬一下，脚尖顺势勾起地上一块碎木稳稳掂在手里：“人多势众？行啊，那我就顺手把你们的医药费一并算进赔偿清单里。”`,
    `话音未落，${protag.name}不退反进，贴着最前面那人的空门一步切入，干脆利落一记反制直接把领头之人掀翻在地，满场瞬间鸦雀无声。`,
  ].join('\n');
}

export class WriterService {
  private readonly getLlmConfig: () => Promise<LlmConfig>;
  private readonly deAi: DeAiService;

  public constructor(getLlmConfig: () => Promise<LlmConfig>, deAi: DeAiService) {
    this.getLlmConfig = getLlmConfig;
    this.deAi = deAi;
  }

  public scanBookAiHealth(
    chapters: readonly ChapterItem[],
    customCliches?: readonly string[],
  ): ChapterAiSummary[] {
    return chapters.map((ch) => {
      const compactLen = ch.content.replace(/\s+/g, '').length;
      if (compactLen === 0) {
        return {
          chapterId: ch.id,
          chapterNo: ch.chapterNo,
          title: ch.title,
          charCount: 0,
          overallScore: 0,
          riskLevel: 'low',
          topFlag: '本章暂无正文，可先按细纲一键扩写',
        };
      }
      const report = this.deAi.detectAiFlavor(ch.content, customCliches);
      return {
        chapterId: ch.id,
        chapterNo: ch.chapterNo,
        title: ch.title,
        charCount: report.charCount,
        overallScore: report.overallScore,
        riskLevel: report.riskLevel,
        topFlag: report.topFlags[0] ?? '句式节奏自然，AI 味处于健康区间',
      };
    });
  }

  public async generateChapterText(
    req: ChapterGenerateRequest,
  ): Promise<ChapterGenerateResponse> {
    const localText =
      req.mode === 'continue' ? buildLocalContinueText(req) : buildLocalExpandText(req);
    const buildLocalFallback = (warning?: string): ChapterGenerateResponse => ({
      text: localText,
      modeUsed: 'local',
      addedChars: localText.replace(/\s+/g, '').length,
      ...(warning ? { warning } : {}),
    });

    if (!req.useLlm) {
      return buildLocalFallback();
    }

    const llmConfig = await this.getLlmConfig();
    if (!isLlmConfigured(llmConfig)) {
      return buildLocalFallback(
        '未检测到已配置的大模型 API Key，已使用本地极速创作引擎生成初稿。',
      );
    }

    const targetWords = Math.min(3500, Math.max(400, Math.round(req.targetWords ?? (req.mode === 'continue' ? 800 : 1800))));
    const direction: ContinuationDirection = req.direction ?? 'conflict';
    const tailContext = req.chapter.content.trim().slice(-1500);

    try {
      const promptLines =
        req.mode === 'expand'
          ? [
              `任务：根据以下细纲扩写《${req.project.title}》的「${req.chapter.title}」完整正文，目标字数约 ${targetWords} 字。`,
              `核心梗概：${req.project.premise}`,
              `金手指设定：${req.project.goldenFinger}`,
              `风格标签：${req.project.styles.join('、') || '快节奏、强代入、去AI味'}`,
              `本章细纲：\n- 开篇钩子：${req.chapter.outlineHook}\n- 核心冲突：${req.chapter.outlineConflict}\n- 章节爽点：${req.chapter.outlinePayoff}\n- 预埋金句：${req.chapter.memeLine}`,
              `出场角色设定：\n${formatCharacterSummary(req.characters)}`,
              `当前未回收伏笔（可自然点题，勿生硬剧透）：\n${formatOpenForeshadows(req.openForeshadows)}`,
              '写作硬约束：直接输出纯小说正文，禁止输出标题/解释/Markdown；多用短句爆点、具体肢体微动作和鲜活对话推进，严禁出现“缓缓睁开、眼神中闪过一丝、空气中弥漫着、值得一提的是、总而言之、从此踏上”等 AI 套话。',
            ]
          : [
              `任务：紧接下方《${req.project.title}》「${req.chapter.title}」的末尾正文，向「${DIRECTION_LABEL[direction]}」方向续写约 ${targetWords} 字。`,
              `风格标签：${req.project.styles.join('、') || '快节奏、强代入、去AI味'}`,
              `本章待兑现爽点：${req.chapter.outlinePayoff || '强化当下冲突与反转'}`,
              `出场角色设定：\n${formatCharacterSummary(req.characters)}`,
              `当前未回收伏笔：\n${formatOpenForeshadows(req.openForeshadows)}`,
              `前文结尾（请无缝衔接，严禁重复已写句子）：\n${tailContext || '（前文为空，直接起笔切入高冲突场景）'}`,
              '写作硬约束：只输出新增续写正文，不要复述前文、不要输出解释，严禁使用 AI 书面套话和说教收尾。',
            ];

      const raw = await callLlmChat(
        llmConfig,
        [
          {
            role: 'system',
            content:
              '你是番茄小说月入十万级爆款签约大神作者，擅长画面感强、节奏紧凑、高密对话、零 AI 味的中文网文连载正文创作。',
          },
          { role: 'user', content: promptLines.join('\n\n') },
        ],
        Math.min(4096, Math.round(targetWords * 1.8)),
      );

      const cleaned = raw
        .replace(/^```(?:\w+)?\n?/g, '')
        .replace(/\n?```$/g, '')
        .trim();

      if (cleaned.length < 80) {
        return buildLocalFallback('大模型返回正文过短，已自动回退本地创作引擎。');
      }

      return {
        text: cleaned,
        modeUsed: 'llm',
        addedChars: cleaned.replace(/\s+/g, '').length,
      };
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : '大模型请求失败';
      return buildLocalFallback(`大模型写作调用失败（${reason}），已自动回退本地创作引擎。`);
    }
  }
}
