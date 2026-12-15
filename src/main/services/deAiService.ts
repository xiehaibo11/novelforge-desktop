import type {
  AiDetectionReport,
  AiMetricsBreakdown,
  AiSentenceIssue,
  DeAiDiffLine,
  DeAiGenreProfile,
  DeAiIntensity,
  DeAiOptions,
  DeAiResult,
  LlmConfig,
  RiskLevel,
} from '../../shared/types';
import { callLlmChat, isLlmConfigured } from './llmClient';

type ClicheCategory =
  | 'expression'
  | 'atmosphere'
  | 'transition'
  | 'dialogueTag'
  | 'preachy';

interface ClichePattern {
  readonly id: string;
  readonly label: string;
  readonly regex: RegExp;
  readonly category: ClicheCategory;
  readonly weight: number;
  readonly reason: string;
  readonly suggestion: string;
}

const CLICHE_PATTERNS: readonly ClichePattern[] = [
  // 1. 高频 AI 表情 / 眼神 / 动作套话
  {
    id: 'expr-slow-open-eyes',
    label: '缓缓睁开',
    regex: /缓缓睁开(?:眼睛|双眼|双眸)?/g,
    category: 'expression',
    weight: 22,
    reason: 'AI 高频开篇套话“缓缓睁开”',
    suggestion: '改用更干脆的身体动作切入，如“猛地睁眼”“揉着发酸的后颈爬起来”。',
  },
  {
    id: 'expr-flash-in-eyes',
    label: '眼神中闪过一丝',
    regex: /(?:眼神|眼中|双眸|眸)中?闪过一(?:丝|抹|道)/g,
    category: 'expression',
    weight: 30,
    reason: '典型 AI 微表情模板“眼中闪过一丝”',
    suggestion: '直接写人物的反应动作或脱口而出的吐槽，避免抽象描写“眼中闪过”。',
  },
  {
    id: 'expr-mouth-hook',
    label: '嘴角勾起一抹',
    regex: /(?:嘴角|唇角)(?:勾起|扬起|泛起)一(?:抹|丝)/g,
    category: 'expression',
    weight: 30,
    reason: '高频 AI 霸总/网文套话“嘴角勾起一抹”',
    suggestion: '改写为更接地气的神态动作，如“嗤笑一声”“嘴角一撇”“乐了”。',
  },
  {
    id: 'expr-lip-curve',
    label: '唇角微扬',
    regex: /唇角微扬/g,
    category: 'expression',
    weight: 22,
    reason: '书面化高频套话“唇角微扬”',
    suggestion: '换成具体口语化神态，如“哼笑一声”“扬了扬下巴”。',
  },
  {
    id: 'expr-faint-smile',
    label: '微微一笑',
    regex: /(?:微微|淡淡|轻轻)一笑/g,
    category: 'expression',
    weight: 20,
    reason: 'AI 万能神态词“微微/淡淡一笑”',
    suggestion: '按语境替换为带情绪倾向的笑或动作，如“扯了扯嘴角”“乐得眉梢一挑”。',
  },
  {
    id: 'expr-disbelief-look',
    label: '难以置信的神色',
    regex: /(?:难以置信|不可思议|震惊|惊愕|复杂)的神色/g,
    category: 'expression',
    weight: 28,
    reason: 'AI 抽象情绪播报“XX的神色”',
    suggestion: '用具体生理反应替代抽象总结，如“眼皮直跳”“整个人愣在当场”。',
  },
  {
    id: 'expr-gaze-lightning',
    label: '目光如电',
    regex: /目光(?:如电|如炬|深邃|凌厉)/g,
    category: 'expression',
    weight: 22,
    reason: '刻板四字眼神描写“目光如电/如炬”',
    suggestion: '改成具体的视线压迫动作，如“死死盯住他”“眼珠子瞪得像铜铃”。',
  },
  {
    id: 'expr-face-change',
    label: '脸色大变',
    regex: /(?:脸色|面色)(?:大变|骤变|微变|铁青)/g,
    category: 'expression',
    weight: 20,
    reason: '脸谱化反应词“脸色大变”',
    suggestion: '用更有画面感的细节替代，如“脸唰地白了”“嘴角抽了两下”。',
  },
  {
    id: 'expr-pupil-shrink',
    label: '瞳孔骤缩',
    regex: /瞳孔(?:骤缩|猛缩|微缩|地震)/g,
    category: 'expression',
    weight: 24,
    reason: '高频网文 AI 模板词“瞳孔骤缩”',
    suggestion: '换用呼吸停顿、手抖、杯子捏裂等动作表现震惊。',
  },
  {
    id: 'expr-cold-breath',
    label: '倒吸一口凉气',
    regex: /倒吸一口(?:凉气|冷气)/g,
    category: 'expression',
    weight: 24,
    reason: '过度泛滥的震惊套话“倒吸一口凉气”',
    suggestion: '用现场人群的具体骚动或一句脱口而出的吐槽代替。',
  },
  {
    id: 'expr-calm-unhurried',
    label: '从容不迫',
    regex: /从容不迫/g,
    category: 'expression',
    weight: 22,
    reason: 'AI 书面副词套话“从容不迫”',
    suggestion: '删掉抽象形容，改写具体松弛动作，如“顺手掸掸袖口”“翘起二郎腿”。',
  },
  {
    id: 'expr-cannot-help',
    label: '不由得',
    regex: /(?:不由得|情不自禁地?|禁不住)/g,
    category: 'expression',
    weight: 18,
    reason: '高频翻译腔/AI 缓冲词“不由得”',
    suggestion: '直接写动作或情绪本身，或换成更口语的“忍不住”“心里咯噔一下”。',
  },
  {
    id: 'expr-look-around',
    label: '环顾四周',
    regex: /环顾四周/g,
    category: 'expression',
    weight: 18,
    reason: 'AI 场景切换惯用语“环顾四周”',
    suggestion: '改成“抬头扫了一圈”“四下瞅了两眼”，顺带直接引出最抓眼的画面。',
  },
  {
    id: 'expr-cold-snort',
    label: '冷哼一声',
    regex: /冷哼一声/g,
    category: 'expression',
    weight: 18,
    reason: '反派脸谱化动作“冷哼一声”',
    suggestion: '结合人物习惯替换动作，如“鼻孔出气”“手里的茶盏往桌上一顿”。',
  },
  {
    id: 'expr-stunned-spot',
    label: '呆立当场',
    regex: /呆立当场/g,
    category: 'expression',
    weight: 18,
    reason: '四字书面反应套话“呆立当场”',
    suggestion: '改成更具网感的状态描写，如“直接僵在原地”“像被人拔了网线”。',
  },
  {
    id: 'expr-heart-wave',
    label: '内心掀起了惊涛骇浪',
    regex: /(?:内心|心中)(?:掀起了?惊涛骇浪|泛起阵阵涟漪|五味杂陈)/g,
    category: 'expression',
    weight: 30,
    reason: '重度 AI 心理描写模板',
    suggestion: '改为一句短促的内心 OS 吐槽，比抽象比喻更有代入感。',
  },
  {
    id: 'expr-calm-down',
    label: '很快就冷静了下来',
    regex: /很快就冷静了下来/g,
    category: 'expression',
    weight: 18,
    reason: '平铺直叙的 AI 情绪转折句',
    suggestion: '通过深呼吸、看清关键漏洞等具体细节带出冷静过程。',
  },

  // 2. 氛围 / 比喻 / 翻译腔模板
  {
    id: 'atmo-air-filled',
    label: '空气中弥漫着',
    regex: /空气中?弥漫着/g,
    category: 'atmosphere',
    weight: 30,
    reason: '极高频 AI 环境渲染套话“空气中弥漫着”',
    suggestion: '用具体感官细节替代（声音、温度、物件或人群反应）。',
  },
  {
    id: 'atmo-air-freeze',
    label: '空气仿佛凝固',
    regex: /空气(?:仿佛|似乎)凝固(?:了一般)?/g,
    category: 'atmosphere',
    weight: 26,
    reason: 'AI 紧张氛围套话“空气仿佛凝固”',
    suggestion: '改写为具体静默画面，如“大殿里静得连根针掉地上都听得见”。',
  },
  {
    id: 'atmo-wanru',
    label: '宛如……一般',
    regex: /宛如[^，。！？\n]{1,12}一般/g,
    category: 'atmosphere',
    weight: 28,
    reason: '典型 AI 固定比喻结构“宛如……一般”',
    suggestion: '去掉“宛如……一般”文言骨架，换用更鲜活、有现代感的比喻。',
  },
  {
    id: 'atmo-fangfu',
    label: '仿佛……一般',
    regex: /仿佛[^，。！？\n]{1,12}一般/g,
    category: 'atmosphere',
    weight: 24,
    reason: '高频 AI 比喻句式“仿佛……一般”',
    suggestion: '精简为“活像……”“跟……似的”，或直接写具体动作画面。',
  },
  {
    id: 'atmo-youru',
    label: '犹如……一般',
    regex: /犹如[^，。！？\n]{1,12}一般/g,
    category: 'atmosphere',
    weight: 24,
    reason: '书面化比喻模板“犹如……一般”',
    suggestion: '替换成更口语、更贴合题材的具象描写。',
  },
  {
    id: 'atmo-aura-emit',
    label: '散发着……气息',
    regex: /散发着[^，。！？\n]{1,10}气息/g,
    category: 'atmosphere',
    weight: 24,
    reason: 'AI 抽象氛围词“散发着……气息”',
    suggestion: '改为视觉/听觉/触觉细节，不要直接报幕“什么气息”。',
  },
  {
    id: 'atmo-shudder',
    label: '令人不寒而栗',
    regex: /令人(?:不寒而栗|心悸|窒息|毛骨悚然)/g,
    category: 'atmosphere',
    weight: 22,
    reason: 'AI 旁白式情绪结论“令人不寒而栗”',
    suggestion: '写角色后背发凉、喉结滚动等身体反应，而非旁白下结论。',
  },
  {
    id: 'atmo-pressure',
    label: '无形的威压',
    regex: /(?:无形|恐怖|令人窒息)的威压/g,
    category: 'atmosphere',
    weight: 20,
    reason: '玄幻 AI 通用空洞词“无形的威压”',
    suggestion: '用砖瓦震颤、茶水泛波、弟子膝盖发软等具体表现代替。',
  },
  {
    id: 'atmo-splendid',
    label: '庄严而神秘的气息',
    regex: /(?:庄严|神秘|诡异|压抑)而(?:神秘|庄严|危险|压抑)的气息/g,
    category: 'atmosphere',
    weight: 26,
    reason: '双形容词并列+“气息”的典型 AI 翻译腔',
    suggestion: '删掉抽象双形容词叠加，改为一个精准可感的场景细节。',
  },

  // 3. 议论文 / 逻辑连接填充词
  {
    id: 'trans-worth-noting',
    label: '值得一提的是',
    regex: /值得一提的是/g,
    category: 'transition',
    weight: 34,
    reason: '极强 AI 论文味过渡词“值得一提的是”',
    suggestion: '直接删除该过渡词，直白抛出反差事实或主角心理吐槽。',
  },
  {
    id: 'trans-in-summary',
    label: '总而言之',
    regex: /(?:总而言之|综上所述|归根结底)/g,
    category: 'transition',
    weight: 34,
    reason: '极强 AI 总结腔“总而言之/综上所述”',
    suggestion: '改为口语表达“说白了”“讲人话就是”或直接切入结论。',
  },
  {
    id: 'trans-however',
    label: '然而',
    regex: /然而/g,
    category: 'transition',
    weight: 18,
    reason: '书面转折词“然而”偏多会加重 AI 味',
    suggestion: '换成网文口语转折“可”“偏偏”“谁知道”，或直接用短句切转。',
  },
  {
    id: 'trans-first-second',
    label: '首先/其次',
    regex: /(?:首先[，,]|其次[，,]|此外[，,]|再者[，,])/g,
    category: 'transition',
    weight: 26,
    reason: '议论文列点过渡词“首先/其次/此外”',
    suggestion: '网文叙述忌排比列点，改用动作顺延或口语接茬推进。',
  },
  {
    id: 'trans-not-only',
    label: '不仅如此',
    regex: /(?:不仅如此|更重要的是|更为关键的是)/g,
    category: 'transition',
    weight: 26,
    reason: 'AI 说明文连接词“不仅如此/更重要的是”',
    suggestion: '换成“更离谱的是”“还没完”等带情绪的口语转接。',
  },
  {
    id: 'trans-meanwhile',
    label: '与此同时',
    regex: /与此同时/g,
    category: 'transition',
    weight: 22,
    reason: 'AI 播报式时间连接词“与此同时”',
    suggestion: '改用“就在这当口”“话音刚落”或直接切镜头。',
  },
  {
    id: 'trans-no-doubt',
    label: '毫无疑问',
    regex: /(?:毫无疑问|显而易见|毋庸置疑)/g,
    category: 'transition',
    weight: 24,
    reason: 'AI 议论文断言词“毫无疑问/显而易见”',
    suggestion: '改用“明摆着”“用脚指头想都知道”或直接给结果。',
  },
  {
    id: 'trans-in-other-words',
    label: '换句话说',
    regex: /(?:换句话说|某种意义上|事实上)/g,
    category: 'transition',
    weight: 20,
    reason: '说明文解释腔“换句话说/事实上”',
    suggestion: '改为“说穿了”“合着”或删掉多余解释直接给画面。',
  },
  {
    id: 'trans-essentially',
    label: '本质上不过是',
    regex: /本质上(?:不过是|就是)/g,
    category: 'transition',
    weight: 20,
    reason: '分析报告口吻“本质上不过是”',
    suggestion: '换成更接地气的“说穿了就是”“压根就是”。',
  },

  // 4. 僵硬对话标签
  {
    id: 'tag-stern-shout',
    label: '沉声喝道',
    regex: /(?:沉声|厉声|冷声|暴怒地?)(?:喝道|说道|道)/g,
    category: 'dialogueTag',
    weight: 24,
    reason: '僵硬传统对话标签“沉声喝道/冷声说道”',
    suggestion: '删除“XX喝道”，改用拍案、指鼻、甩袖等具体微动作引出对话。',
  },
  {
    id: 'tag-calm-say',
    label: '从容不迫地说道',
    regex: /(?:从容不迫|不紧不慢|缓缓|淡淡|冷冷|微笑着|平静)地?说道/g,
    category: 'dialogueTag',
    weight: 26,
    reason: '高频 AI 对话标签“XX地说道”',
    suggestion: '去掉“地说道”，换成角色边做小动作边丢出一句话。',
  },
  {
    id: 'tag-open-mouth-say',
    label: '开口说道',
    regex: /(?:开口说道|缓缓开口|淡淡开口|朗声笑道)/g,
    category: 'dialogueTag',
    weight: 20,
    reason: '冗余对话引导词“开口说道”',
    suggestion: '直接上对话或用具体动作起手，加快阅读节奏。',
  },

  // 5. 说教升华与 AI 收尾总结
  {
    id: 'preach-deeply-know',
    label: '深知',
    regex: /(?:深知|深深地明白|清楚地意识到)/g,
    category: 'preachy',
    weight: 24,
    reason: '全知上帝视角总结词“深知”',
    suggestion: '转为贴近主角的第一感直觉，如“心里顿时有了底”“心里门儿清”。',
  },
  {
    id: 'preach-made-understand',
    label: '这让他明白了',
    regex: /这让(?:他|她|我)(?:明白|意识|懂得)了/g,
    category: 'preachy',
    weight: 34,
    reason: '重度 AI 作文升华句式“这让他明白了”',
    suggestion: '严禁替读者总结中心思想，删掉说教句，改成行动决策或吐槽。',
  },
  {
    id: 'preach-embark-journey',
    label: '从此他踏上了',
    regex: /从此(?:他|她|我)?踏上了/g,
    category: 'preachy',
    weight: 36,
    reason: '经典 AI 强行收尾模板“从此他踏上了……之路”',
    suggestion: '删除大纲式收尾，改为当下场景里的一个小高潮或悬念钩子。',
  },
  {
    id: 'preach-destiny-gear',
    label: '命运的齿轮开始转动',
    regex: /(?:命运的齿轮(?:开始|悄然)转动|新的篇章就此拉开序幕|一段传奇就此展开|一切才刚刚开始)/g,
    category: 'preachy',
    weight: 34,
    reason: '重度 AI 旁白预告式收尾',
    suggestion: '用具体人物的下一句台词或突发状况收束段落，拒绝鸡汤预告。',
  },
  {
    id: 'preach-universal-truth',
    label: '在任何世界都是',
    regex: /在任何(?:世界|地方|时代)(?:都是|才是)/g,
    category: 'preachy',
    weight: 26,
    reason: '说教式金句总结口吻',
    suggestion: '把大道理揉进主角损人的台词里，不要用旁白硬讲道理。',
  },
  {
    id: 'preach-secretly-vow',
    label: '心中暗自发誓',
    regex: /(?:心中暗自发誓|在心里暗暗下定决心)/g,
    category: 'preachy',
    weight: 24,
    reason: '模板化心理表态“心中暗自发誓”',
    suggestion: '用立刻动手做的具体第一步来体现决心。',
  },
  // 6. 新增大模型高频细微痕迹与翻译腔模板
  {
    id: 'expr-adam-apple',
    label: '喉结微微滚动',
    regex: /喉结(?:微微|轻轻|上下)?滚动(?:了一下)?/g,
    category: 'expression',
    weight: 22,
    reason: 'AI 高频微动作模板“喉结微微滚动”',
    suggestion: '改用具体动作反应，如“干咽了口唾沫”“嗓子发紧”。',
  },
  {
    id: 'expr-clench-fingers',
    label: '手指不自觉地攥紧',
    regex: /(?:手指|五指|拳头)不自觉地?(?:攥紧|收紧|握紧)/g,
    category: 'expression',
    weight: 22,
    reason: 'AI 典型微动作模板“手指不自觉地攥紧”',
    suggestion: '删掉“不自觉地”，直接写指节发白、捏响茶杯或拍桌。',
  },
  {
    id: 'expr-deep-breath',
    label: '深深吸了一口气',
    regex: /深深(?:地)?吸了一口气/g,
    category: 'expression',
    weight: 18,
    reason: 'AI 高频情绪缓冲句“深深吸了一口气”',
    suggestion: '换成“闷哼一声压下火气”“把翻涌的脏话咽回去”或直接切动作。',
  },
  {
    id: 'expr-deep-thought',
    label: '陷入了沉思',
    regex: /陷入了?(?:短暂的|片刻的)?沉思/g,
    category: 'expression',
    weight: 24,
    reason: '抽象心理播报“陷入了沉思”',
    suggestion: '直接写出人物脑中闪过的具体念头，而不是旁白宣布他在思考。',
  },
  {
    id: 'expr-mixed-feelings',
    label: '一时间百感交集',
    regex: /(?:一时间)?(?:百感交集|心绪翻涌|思绪万千)/g,
    category: 'expression',
    weight: 24,
    reason: 'AI 抽象情绪打包词“百感交集/思绪万千”',
    suggestion: '拆解为一句具体吐槽或眼神停顿，不要拿四字成语糊弄情绪。',
  },
  {
    id: 'expr-secretly-thought',
    label: '心中暗道',
    regex: /(?:心中暗道|暗自思忖|心里暗想)/g,
    category: 'dialogueTag',
    weight: 18,
    reason: '僵硬心理引导词“心中暗道”',
    suggestion: '删掉引导标签，直接用自由间接引语写出主角内心想法。',
  },
  {
    id: 'atmo-unprecedented',
    label: '一种前所未有的',
    regex: /一种(?:前所未有的|莫名的|难以言喻的|不可名状的)/g,
    category: 'atmosphere',
    weight: 26,
    reason: '典型英文直译 AI 腔“一种前所未有的/不可名状的”',
    suggestion: '删掉“一种……的”翻译腔修饰，直接给具象体感或比喻。',
  },
  {
    id: 'atmo-time-froze',
    label: '时间仿佛静止',
    regex: /(?:那一刻[，,]?)?(?:时间仿佛静止|整个世界都安静了)/g,
    category: 'atmosphere',
    weight: 26,
    reason: 'AI 煽情氛围套话“时间仿佛静止”',
    suggestion: '写钟表滴答声、衣角摩擦声或人群突然卡壳的画面。',
  },
  {
    id: 'atmo-subtle-change',
    label: '微妙的变化',
    regex: /(?:发生了?|出现了?)(?:一丝|某种)?微妙的变化/g,
    category: 'atmosphere',
    weight: 22,
    reason: 'AI 空洞抽象概括“发生了微妙的变化”',
    suggestion: '写清到底哪里变了——语气软了半度，还是眼神移开了半寸。',
  },
  {
    id: 'trans-just-then',
    label: '然而就在此时',
    regex: /然而就在(?:此时|这时|此刻)/g,
    category: 'transition',
    weight: 24,
    reason: 'AI 生硬转折拼接“然而就在此时”',
    suggestion: '改用“偏偏就在这当口”“话音刚落”或直接用动作打断。',
  },
  {
    id: 'trans-little-did-know',
    label: '殊不知',
    regex: /殊不知/g,
    category: 'transition',
    weight: 20,
    reason: '全知剧透连接词“殊不知”',
    suggestion: '换用“可他们哪知道”“压根没料到”或留给下一句自然反转。',
  },
  {
    id: 'trans-undeniable',
    label: '不可否认的是',
    regex: /(?:不可否认的是|令人意想不到的是|出乎所有人意料的是)/g,
    category: 'transition',
    weight: 28,
    reason: 'AI 报告体/新闻体过渡句“不可否认的是/令人意想不到的是”',
    suggestion: '删掉播报式前置定语，直接抛出反常识结果本身。',
  },
];

const VIVID_ACTION_MARKERS = [
  '揉', '拍', '敲', '掸', '甩', '指着', '翻了个白眼', '耸肩', '翘', '搓',
  '抬手', '顺手', '低头', '斜眼', '撇', '拎', '踹', '咽', '盯', '戳',
  '瞪', '咂嘴', '插兜', '抬了抬下巴', '抽了两下', '眼皮直跳', '深吸一口气',
  '僵在原地', '拍案', '扶手', '袖口', '胡子', '茶盏', '板砖', '拔了网线',
];

const COLLOQUIAL_MARKERS = [
  '吧', '啊', '嘛', '呀', '呗', '哈', '嘶', '啧', '嘿', '好家伙',
  '行吧', '算了', '得了', '说白了', '说穿了', '压根', '合着', '顺手',
  '干脆', '直接', '别慌', '乐了', '咯噔', '稳了', '烂摊子', '草台班子',
  '糊弄', '离谱', '吐槽', '摆烂', '热更新', '热更', '报错', '回滚',
  '补丁', 'Bug', 'PR', 'CPU', '上线', '开刀', '就这', '老铁', '哥们',
  '整个人', '这副德行', '门儿清', '猪肝色', '闷雷', '开喷', '吊儿郎当',
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function toRiskLevel(score: number): RiskLevel {
  if (score >= 65) {
    return 'high';
  }
  if (score >= 35) {
    return 'medium';
  }
  return 'low';
}

function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (normalized.length === 0) {
    return [];
  }
  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const sentences: string[] = [];
  for (const para of paragraphs) {
    let buffer = '';
    let inQuote = false;
    for (let i = 0; i < para.length; i += 1) {
      const ch = para[i];
      buffer += ch;
      if (ch === '“' || ch === '「') {
        inQuote = true;
      } else if (ch === '”' || ch === '」') {
        inQuote = false;
        const prev = i > 0 ? para[i - 1] : '';
        const next = i + 1 < para.length ? para[i + 1] : '';
        const isDialogueEnd = /[。！？!?]/.test(prev) && next.length > 0 && !/[，,、]/.test(next);
        if (isDialogueEnd && !/^[他她我林玄掌魔师长]/.test(next)) {
          sentences.push(buffer.trim());
          buffer = '';
        }
      } else if (!inQuote && /[。！？!?]/.test(ch)) {
        const next = i + 1 < para.length ? para[i + 1] : '';
        if (next === '”' || next === '」') {
          continue;
        }
        if (buffer.trim().length > 0) {
          sentences.push(buffer.trim());
          buffer = '';
        }
      }
    }
    if (buffer.trim().length > 0) {
      sentences.push(buffer.trim());
    }
  }
  return sentences;
}

function computeBurstinessScore(sentences: string[]): number {
  if (sentences.length <= 1) {
    return 50;
  }
  const lengths = sentences.map((s) => s.replace(/\s+/g, '').length);
  const mean = lengths.reduce((sum, len) => sum + len, 0) / lengths.length;
  if (mean === 0) {
    return 50;
  }
  const variance =
    lengths.reduce((sum, len) => sum + Math.pow(len - mean, 2), 0) / lengths.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;

  const shortPunchCount = lengths.filter((len) => len <= 16).length;
  const mediumCount = lengths.filter((len) => len > 16 && len <= 38).length;
  const veryLongCount = lengths.filter((len) => len >= 48).length;

  const shortBonus = Math.min(24, shortPunchCount * 9);
  const mixBonus = shortPunchCount > 0 && mediumCount > 0 ? 12 : 0;
  const longPenalty = veryLongCount * 8;
  const cvScore = Math.min(58, cv * 95);

  return clamp(18 + cvScore + shortBonus + mixBonus - longPenalty, 12, 96);
}

function computeDialogueRatio(text: string): number {
  const compact = text.replace(/\s+/g, '');
  if (compact.length === 0) {
    return 0;
  }
  const matches = text.match(/“[^”]*”|「[^」]*」|"[^"]*"/g) ?? [];
  const dialogueChars = matches.reduce(
    (sum, seg) => sum + seg.replace(/\s+/g, '').length,
    0,
  );
  return clamp((dialogueChars / compact.length) * 100, 0, 100);
}

interface TextSegment {
  readonly isDialogue: boolean;
  readonly text: string;
}

function splitDialogueSegments(paragraph: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const regex = /(“[^”]+”|「[^」]+」)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(paragraph);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({
        isDialogue: false,
        text: paragraph.slice(lastIndex, match.index),
      });
    }
    const quoted = match[0];
    // 仅把长度 >= 7 或包含句读的引号内容视为对话，避免把“诛仙阵”这类短专有名词误判为对话
    const isRealDialogue = quoted.length >= 7 || /[，。！？!?：]/.test(quoted);
    segments.push({
      isDialogue: isRealDialogue,
      text: quoted,
    });
    lastIndex = match.index + quoted.length;
    match = regex.exec(paragraph);
  }

  if (lastIndex < paragraph.length) {
    segments.push({
      isDialogue: false,
      text: paragraph.slice(lastIndex),
    });
  }
  return segments;
}

interface ReplacementRule {
  readonly pattern: RegExp;
  readonly light: string | ((...args: string[]) => string);
  readonly medium: string | ((...args: string[]) => string);
  readonly hardcore: string | ((...args: string[]) => string);
  readonly stage: string;
  readonly coderOnly?: boolean;
}

function applyReplacementList(
  input: string,
  rules: readonly ReplacementRule[],
  intensity: DeAiIntensity,
  injectCoderMemes: boolean,
  appliedSet: Set<string>,
): string {
  let current = input;
  for (const rule of rules) {
    if (rule.coderOnly && !injectCoderMemes) {
      continue;
    }
    const replacement = rule[intensity];
    const next =
      typeof replacement === 'function'
        ? current.replace(rule.pattern, (...args: string[]) => replacement(...args))
        : current.replace(rule.pattern, replacement);
    if (next !== current) {
      appliedSet.add(rule.stage);
      current = next;
    }
  }
  return current;
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeCustomCliches(raw?: readonly string[]): string[] {
  if (!raw || raw.length === 0) {
    return [];
  }
  const unique = new Set<string>();
  for (const item of raw) {
    const trimmed = item.trim();
    if (trimmed.length >= 2 && trimmed.length <= 24) {
      unique.add(trimmed);
    }
  }
  return Array.from(unique).slice(0, 40);
}

function computeRepetitionScore(sentences: readonly string[]): number {
  if (sentences.length < 4) {
    return 0;
  }
  const openers: string[] = [];
  const firstChars: string[] = [];
  let consecutiveTwo = 0;
  let maxConsecutiveTwo = 0;
  let consecutiveOne = 0;
  let maxConsecutiveOne = 0;

  for (const sentence of sentences) {
    const clean = sentence.replace(/^[“「"\s]+/, '').trim();
    const first = clean.slice(0, 1);
    const two = clean.slice(0, 2);

    if (first.length === 1 && /[他她我它这那其]/.test(first)) {
      if (firstChars.length > 0 && firstChars[firstChars.length - 1] === first) {
        consecutiveOne += 1;
        maxConsecutiveOne = Math.max(maxConsecutiveOne, consecutiveOne + 1);
      } else {
        consecutiveOne = 0;
      }
      firstChars.push(first);
    } else {
      consecutiveOne = 0;
      firstChars.push('');
    }

    if (two.length === 2) {
      if (openers.length > 0 && openers[openers.length - 1] === two) {
        consecutiveTwo += 1;
        maxConsecutiveTwo = Math.max(maxConsecutiveTwo, consecutiveTwo + 1);
      } else {
        consecutiveTwo = 0;
      }
      openers.push(two);
    }
  }

  const openerFreq = new Map<string, number>();
  for (const op of openers) {
    openerFreq.set(op, (openerFreq.get(op) ?? 0) + 1);
  }
  let topOpenerCount = 0;
  for (const count of openerFreq.values()) {
    if (count > topOpenerCount) {
      topOpenerCount = count;
    }
  }
  const openerRatio = openers.length > 0 ? topOpenerCount / openers.length : 0;

  const pronounFreq = new Map<string, number>();
  for (const ch of firstChars) {
    if (ch.length > 0) {
      pronounFreq.set(ch, (pronounFreq.get(ch) ?? 0) + 1);
    }
  }
  let topPronounCount = 0;
  for (const count of pronounFreq.values()) {
    if (count > topPronounCount) {
      topPronounCount = count;
    }
  }
  const pronounRatio = sentences.length > 0 ? topPronounCount / sentences.length : 0;

  // 统计跨句重复 4 字短语（排除纯标点）
  const phraseSentenceCount = new Map<string, number>();
  for (const sentence of sentences) {
    const compact = sentence.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '');
    if (compact.length < 6) {
      continue;
    }
    const seenInSentence = new Set<string>();
    for (let i = 0; i <= compact.length - 4; i += 2) {
      const gram = compact.slice(i, i + 4);
      if (!seenInSentence.has(gram)) {
        seenInSentence.add(gram);
        phraseSentenceCount.set(gram, (phraseSentenceCount.get(gram) ?? 0) + 1);
      }
    }
  }
  let repeatedPhrases = 0;
  for (const count of phraseSentenceCount.values()) {
    if (count >= 3) {
      repeatedPhrases += 1;
    }
  }

  const streakTwoPenalty = maxConsecutiveTwo >= 3 ? (maxConsecutiveTwo - 2) * 18 : 0;
  const streakOnePenalty = maxConsecutiveOne >= 3 ? (maxConsecutiveOne - 2) * 16 : 0;
  const ratioPenalty = openerRatio >= 0.45 ? Math.round((openerRatio - 0.35) * 90) : 0;
  const pronounRatioPenalty = pronounRatio >= 0.6 ? Math.round((pronounRatio - 0.45) * 90) : 0;
  const phrasePenalty = Math.min(35, repeatedPhrases * 12);
  return clamp(
    Math.max(streakTwoPenalty, streakOnePenalty) +
      Math.max(ratioPenalty, pronounRatioPenalty) +
      phrasePenalty,
    0,
    100,
  );
}

function splitOversizedParagraph(para: string, maxChunkChars: number): string[] {
  if (para.length <= maxChunkChars) {
    return [para];
  }
  const sentences = para.split(/(?<=[。！？!?])/).filter((s) => s.length > 0);
  if (sentences.length <= 1) {
    const hardSlices: string[] = [];
    for (let i = 0; i < para.length; i += maxChunkChars) {
      hardSlices.push(para.slice(i, i + maxChunkChars));
    }
    return hardSlices;
  }
  const pieces: string[] = [];
  let buf = '';
  for (const s of sentences) {
    if (buf.length > 0 && buf.length + s.length > maxChunkChars) {
      pieces.push(buf.trim());
      buf = s;
    } else {
      buf += s;
    }
  }
  if (buf.trim().length > 0) {
    pieces.push(buf.trim());
  }
  return pieces;
}

function splitTextIntoChunks(text: string, maxChunkChars = 2400): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (normalized.length <= maxChunkChars) {
    return [normalized];
  }
  const rawParagraphs = normalized.split('\n');
  const paragraphs: string[] = [];
  for (const para of rawParagraphs) {
    if (para.length > maxChunkChars) {
      paragraphs.push(...splitOversizedParagraph(para, maxChunkChars));
    } else {
      paragraphs.push(para);
    }
  }

  const chunks: string[] = [];
  let buffer = '';

  for (const para of paragraphs) {
    if (buffer.length > 0 && buffer.length + para.length + 1 > maxChunkChars) {
      chunks.push(buffer.trim());
      buffer = para;
    } else {
      buffer = buffer.length > 0 ? `${buffer}\n${para}` : para;
    }
  }
  if (buffer.trim().length > 0) {
    chunks.push(buffer.trim());
  }
  return chunks;
}

function computeWordCountDeltaPct(originalText: string, rewrittenText: string): number {
  const origLen = originalText.replace(/\s+/g, '').length;
  if (origLen === 0) {
    return 0;
  }
  const nextLen = rewrittenText.replace(/\s+/g, '').length;
  return Math.round(((nextLen - origLen) / origLen) * 100);
}

function buildNarrationRules(
  injectCoderMemes: boolean,
  genreProfile: DeAiGenreProfile = 'general',
): ReplacementRule[] {
  const restrainedTone = genreProfile === 'suspense' || genreProfile === 'romance';
  return [
    // Stage 1: 清理议论文过渡与说教收尾
    {
      pattern: /[，,。]这让(他|她|我)明白了[^。！？\n]{2,40}[，,]从此(他|她|我)?踏上了([^。！？\n]{2,40})。?/g,
      light: '。既然躲不过，干脆就在这世界硬闯出一条路来。',
      medium: '。行吧，既然穿都穿进来了，这烂摊子不如亲手改一遍——先拿眼前这帮人开刀。',
      hardcore: injectCoderMemes
        ? '。好家伙，合着整个修仙界都在跑他当年写的草台班子。行，退不了货那就现场热更新，直接给天道上强度！'
        : '。好家伙，合着整个世界都在照他当年的草稿硬跑。行，既然退不了货，那就现场掀桌子重改！',
      stage: '清理 AI 说教升华与强行收尾模板',
    },
    {
      pattern: /深知自己已经彻底掌握了主动权/g,
      light: '心里明白局势已经倒向自己这边',
      medium: '心里顿时有了底——这局稳了',
      hardcore: '心里直接乐开了花，这把顺风局稳了',
      stage: '清理 AI 说教升华与强行收尾模板',
    },
    {
      pattern: /这让(他|她|我)(?:明白|意识|懂得)了([^。！？\n]+)/g,
      light: '$1算看透了，$2这事儿根本没得商量',
      medium: '说白了，$2这道理摆在这儿，谁来都不好使',
      hardcore: '合着折腾半天，$2才是硬通货',
      stage: '清理 AI 说教升华与强行收尾模板',
    },
    {
      pattern: /从此(他|她|我)?踏上了([^。！？\n]+)/g,
      light: '眼下这趟$2的活儿，怕是躲不掉了',
      medium: '行吧，这趟$2的差事，干脆直接接手得了',
      hardcore: '行，这波$2的硬仗，直接开干！',
      stage: '清理 AI 说教升华与强行收尾模板',
    },
    {
      pattern: /(?:命运的齿轮(?:开始|悄然)转动|新的篇章就此拉开序幕|一段传奇就此展开|一切才刚刚开始)/g,
      light: '好戏，这才刚开场',
      medium: '真正的麻烦，这才刚冒头呢',
      hardcore: '好家伙，更大的乐子还在后头呢',
      stage: '清理 AI 说教升华与强行收尾模板',
    },
    {
      pattern: /(?:深知|深深地明白|清楚地意识到)/g,
      light: '心里清楚',
      medium: '心里有数',
      hardcore: '心里门儿清',
      stage: '清理 AI 说教升华与强行收尾模板',
    },
    {
      pattern: /值得一提的是[，,]?/g,
      light: '',
      medium: '说穿了，',
      hardcore: '更离谱的是，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /(?:总而言之|综上所述|归根结底)[，,]?/g,
      light: '说白了，',
      medium: '说白了，',
      hardcore: '讲人话就是，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /(?:不仅如此|更重要的是|更为关键的是)[，,]?/g,
      light: '而且，',
      medium: '更离谱的是，',
      hardcore: '还没完，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /与此同时[，,]?/g,
      light: '这当口，',
      medium: '就在这当口，',
      hardcore: '话音还没落地，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /(?:毫无疑问|显而易见|毋庸置疑)[，,]?/g,
      light: '很明显，',
      medium: '明摆着，',
      hardcore: '用脚指头想都知道，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /(?:换句话说|某种意义上|事实上)[，,]?/g,
      light: '说穿了，',
      medium: '说穿了，',
      hardcore: '合着，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /本质上不过是/g,
      light: '说穿了就是',
      medium: '压根就是',
      hardcore: '说白了就是',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /首先[，,]/g,
      light: '先不说别的，',
      medium: '先说头一件，',
      hardcore: '第一条就够离谱的，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /其次[，,]/g,
      light: '再就是，',
      medium: '再说了，',
      hardcore: '紧跟着更扯，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /然而/g,
      light: '可',
      medium: '可',
      hardcore: '偏偏',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },

    // Stage 2: 替换高频 AI 眼神/神态/氛围套话
    {
      pattern: /缓缓睁开眼睛[，,]?眼神中闪过一丝难以置信的神色/g,
      light: '睁开眼，眼里满是错愕',
      medium: '猛地睁开眼，眼皮直跳，盯着眼前一切整个人都懵了',
      hardcore: injectCoderMemes
        ? '唰地睁开眼，眼皮狂跳，盯着眼前阵仗CPU当场干烧了'
        : '唰地睁开眼，眼皮狂跳，盯着眼前这阵仗下巴差点掉地上',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /缓缓睁开(?:眼睛|双眼|双眸)?/g,
      light: '睁开眼',
      medium: '猛地睁开眼',
      hardcore: '唰地睁开眼',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /(?:眼神|眼中|双眸|眸)中?闪过一(?:丝|抹|道)([^，。！？\n]{1,10})/g,
      light: '眼里掠过$1',
      medium: '眼皮微微一抬，透出几分$1',
      hardcore: '斜眼一瞄，满脸写着$1',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /(?:难以置信|不可思议|震惊|惊愕)的神色/g,
      light: '满脸错愕',
      medium: '一脸见了鬼的表情',
      hardcore: '整张脸写满了“你逗我呢”',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /(?:嘴角|唇角)(?:勾起|扬起|泛起)一(?:抹|丝)([^，。！？\n]{0,8})/g,
      light: '扯了扯嘴角',
      medium: '嘴角往上一翘，带出点$1的弧度',
      hardcore: '嗤笑一声，眉毛一挑，笑得格外欠揍',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /环顾四周[，,]?只见/g,
      light: '抬头扫了一圈，只见',
      medium: '抬头快速扫了一圈。好家伙，',
      hardcore: '僵着脖子四下瞅了一圈。好家伙，',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /环顾四周/g,
      light: '抬头扫了一圈',
      medium: '飞快扫了眼四周',
      hardcore: '四下里瞅了一圈',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /空气中?弥漫着([^。！？\n]{2,18})的气息/g,
      light: '大殿里透着一股$1的压迫感',
      medium: '满屋子沉甸甸的，净是$1的架势',
      hardcore: '满大殿憋得人喘不过气，处处透着$1的装腔作势',
      stage: '替换 AI 氛围渲染与固定比喻模板',
    },
    {
      pattern: /空气中?弥漫着/g,
      light: '屋里飘着',
      medium: '四周浮着一股',
      hardcore: '满屋子呛着一股',
      stage: '替换 AI 氛围渲染与固定比喻模板',
    },
    {
      pattern: /空气(?:仿佛|似乎)凝固(?:了一般)?/g,
      light: '四周一下子静了下来',
      medium: '场中静得连根针掉地上都听得见',
      hardcore: '大殿瞬间鸦雀无声，连喘气声都掐断了',
      stage: '替换 AI 氛围渲染与固定比喻模板',
    },
    {
      pattern: /心中不由得一沉/g,
      light: '心里咯噔一下',
      medium: '心里“咯噔”一沉',
      hardcore: '心里“咯噔”一下，差点把隔夜咖啡吐出来',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /(?:不由得|情不自禁地?|禁不住)/g,
      light: '下意识',
      medium: '忍不住',
      hardcore: '没忍住',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /很快就冷静了下来/g,
      light: '很快稳住了心神',
      medium: '深吸一口气，几秒钟就稳住了阵脚',
      hardcore: '愣了两秒，反倒瞬间冷静下来',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /闻言脸色大变[，,]?宛如五雷轰顶一般呆立当场/g,
      light: '听完脸色一僵，像挨了记闷雷似的僵在原地',
      medium: '一听这话，脸“唰”地白了，活像当头挨了记闷雷，直接僵在原地',
      hardcore: injectCoderMemes
        ? '一听这话，老脸“唰”地涨成猪肝色，整个人像被拔了网线，直挺挺杵在原地'
        : '一听这话，老脸“唰”地涨成猪肝色，活像当头劈了道旱雷，直挺挺杵在原地',
      stage: '替换 AI 氛围渲染与固定比喻模板',
    },
    {
      pattern: /宛如([^，。！？\n]{1,12})一般/g,
      light: '像是$1似的',
      medium: '活像$1似的',
      hardcore: '简直跟$1没两样',
      stage: '替换 AI 氛围渲染与固定比喻模板',
    },
    {
      pattern: /(?:仿佛|犹如)([^，。！？\n]{1,12})一般/g,
      light: '好像$1似的',
      medium: '活像$1似的',
      hardcore: '活脱脱跟$1一样',
      stage: '替换 AI 氛围渲染与固定比喻模板',
    },
    {
      pattern: /(?:脸色|面色)(?:大变|骤变)/g,
      light: '脸色一僵',
      medium: '脸“唰”地沉了下来',
      hardcore: '老脸瞬间绿得发亮',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /瞳孔(?:骤缩|猛缩|微缩)/g,
      light: '眼皮猛地一跳',
      medium: '整个人猛地一颤，呼吸都滞了半拍',
      hardcore: '眼珠子瞪得差点掉出眼眶',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /倒吸一口(?:凉气|冷气)/g,
      light: '齐齐抽了口冷气',
      medium: '全场顿时炸出一片抽气声',
      hardcore: '满屋子人差点把下巴摔地上',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /呆立当场/g,
      light: '僵在原地',
      medium: '直接僵在原地',
      hardcore: injectCoderMemes ? '像被人拔了网线一样杵在原地' : '直挺挺杵在原地',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /(?:内心|心中)(?:掀起了?惊涛骇浪|泛起阵阵涟漪)/g,
      light: '心里翻江倒海',
      medium: '心里顿时炸开了锅',
      hardcore: '脑子里直接弹出十万条感叹号',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /冷哼一声/g,
      light: '哼了一声',
      medium: '从鼻孔里哼出一口气',
      hardcore: '重重顿下手里的茶盏，鼻孔直出气',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /([一-龥]{2,3})见状/g,
      light: '$1见状',
      medium: '$1瞧见这副德行',
      hardcore: '$1斜眼瞧见他这副怂样',
      stage: '增强网文口语节奏与画面感',
    },

    // Stage 3: 升级僵硬对话标签为鲜活微动作
    {
      pattern: /目光(?:如电|如炬)[，,]?(?:沉声|厉声)喝道/g,
      light: '瞪大眼睛喝道',
      medium: '甩袖拍案，指着他鼻子就吼',
      hardcore: '气得胡子乱颤，一巴掌拍碎扶手，指着他鼻子开喷',
      stage: '升级僵硬对话标签为具体微动作',
    },
    {
      pattern: /微微一笑[，,]?从容不迫地说道/g,
      light: '扯了扯嘴角，不紧不慢地开口',
      medium: '乐了，顺手掸了掸袖口，慢悠悠接话',
      hardcore: '嗤笑一声，双手插兜，吊儿郎当地抬了抬下巴',
      stage: '升级僵硬对话标签为具体微动作',
    },
    {
      pattern: /(?:微微|淡淡|轻轻)一笑/g,
      light: '扯了扯嘴角',
      medium: '乐了，嘴角一翘',
      hardcore: '嗤笑一声',
      stage: '替换高频 AI 眼神与神态套话',
    },
    {
      pattern: /目光(?:如电|如炬|深邃)/g,
      light: '死死盯住他',
      medium: '瞪圆了眼珠子死盯过去',
      hardcore: '眼珠子瞪得像铜铃',
      stage: '升级僵硬对话标签为具体微动作',
    },
    {
      pattern: /(?:沉声|厉声|冷声)(?:喝道|说道)/g,
      light: '压低嗓子喝道',
      medium: '一拍桌子，嗓门炸响',
      hardcore: '脖子青筋直跳，拍案怒吼',
      stage: '升级僵硬对话标签为具体微动作',
    },
    {
      pattern: /(?:从容不迫|不紧不慢|缓缓|淡淡|冷冷|平静)地?说道/g,
      light: '顺口接话',
      medium: '抬手敲了敲桌面，慢悠悠丢出一句',
      hardcore: '翻了个白眼，顺手掸掸袖口甩出一句',
      stage: '升级僵硬对话标签为具体微动作',
    },
    {
      pattern: /(?:微笑着说道|开口说道|缓缓开口|淡淡开口)/g,
      light: '随口说道',
      medium: '乐呵呵地接了句',
      hardcore: '扬了扬下巴，顺嘴抛出一句',
      stage: '升级僵硬对话标签为具体微动作',
    },
    {
      pattern: /从容不迫/g,
      light: '不慌不忙',
      medium: restrainedTone ? '神色未变' : '吊儿郎当',
      hardcore: restrainedTone ? '眼皮都没多抬一下' : '稳得像刚下班的老运维',
      stage: '替换高频 AI 眼神与神态套话',
    },
    // Stage 4: 清理新增高频 AI 细微痕迹与翻译腔
    {
      pattern: /喉结(?:微微|轻轻|上下)?滚动(?:了一下)?/g,
      light: '咽了口唾沫',
      medium: restrainedTone ? '嗓子发紧，干咽了一下' : '猛咽了口唾沫',
      hardcore: restrainedTone ? '喉咙发干，半天挤不出一个字' : '喉咙像卡了块砖头，干咽半天没憋出话',
      stage: '清理细节微动作与翻译腔模板',
    },
    {
      pattern: /(?:手指|五指|拳头)不自觉地?(?:攥紧|收紧|握紧)/g,
      light: '指节悄然收紧',
      medium: '五指一下收紧，指节泛白',
      hardcore: restrainedTone ? '指尖死死掐进掌心，勒出几道白印' : '拳头捏得咯吱作响，差点当场糊过去',
      stage: '清理细节微动作与翻译腔模板',
    },
    {
      pattern: /深深(?:地)?吸了一口气/g,
      light: '吸了口气',
      medium: '长长呼出一口浊气',
      hardcore: restrainedTone ? '胸口微微起伏，硬把心头寒意压了下去' : '憋着一口气缓了两秒，差点当场开骂',
      stage: '清理细节微动作与翻译腔模板',
    },
    {
      pattern: /陷入了?(?:短暂的|片刻的)?沉思/g,
      light: '停顿片刻，快速盘算起来',
      medium: '眯了眯眼，脑子里飞快过了一遍账',
      hardcore: restrainedTone ? '垂下眼睑，指尖在袖口轻轻敲了两下' : '眼神一转，脑子里瞬间转过七八个损招',
      stage: '清理细节微动作与翻译腔模板',
    },
    {
      pattern: /(?:一时间)?(?:百感交集|心绪翻涌|思绪万千)/g,
      light: '心里五味难辨',
      medium: '一时半会儿竟不知先叹气还是先冷笑',
      hardcore: restrainedTone ? '心口像压了块湿棉，堵得发闷' : '整个人都麻了，半天没顺过这口气',
      stage: '清理细节微动作与翻译腔模板',
    },
    {
      pattern: /(?:心中暗道|暗自思忖|心里暗想)[，,:：]?/g,
      light: '心里琢磨着，',
      medium: '心下嘀咕，',
      hardcore: '',
      stage: '升级僵硬对话标签为具体微动作',
    },
    {
      pattern: /一种(?:前所未有的|莫名的|难以言喻的|不可名状的)/g,
      light: '一股说不清的',
      medium: restrainedTone ? '一股从骨缝里渗出来的' : '一股邪门到极点的',
      hardcore: restrainedTone ? '一阵直冲天灵盖的' : '一股离谱到家的',
      stage: '清理细节微动作与翻译腔模板',
    },
    {
      pattern: /(?:那一刻[，,]?)?(?:时间仿佛静止|整个世界都安静了)/g,
      light: '四周猛地静了下来',
      medium: '一瞬间静得只听见呼吸声',
      hardcore: restrainedTone ? '四周死一般寂静，连墙角挂钟的滴答声都清晰得发瘆' : '全场像被人按了静音键，连喘气声都掐断了',
      stage: '替换 AI 氛围渲染与固定比喻模板',
    },
    {
      pattern: /(?:发生了?|出现了?)(?:一丝|某种)?微妙的变化/g,
      light: '悄悄变了味',
      medium: '明显偏了半分',
      hardcore: restrainedTone ? '悄悄裂开了一道细缝' : '彻底拐了个大弯',
      stage: '清理细节微动作与翻译腔模板',
    },
    {
      pattern: /然而就在(?:此时|这时|此刻)[，,]?/g,
      light: '偏在这时，',
      medium: '偏偏就在这当口，',
      hardcore: '话音还没落地，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /殊不知[，,]?/g,
      light: '可谁也没料到，',
      medium: '可他们压根不知道，',
      hardcore: '可惜这帮人压根没算到，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
    {
      pattern: /(?:不可否认的是|令人意想不到的是|出乎所有人意料的是)[，,]?/g,
      light: '让人意外的是，',
      medium: '谁也没想到，',
      hardcore: '结果下一秒直接跌碎一地眼镜，',
      stage: '剔除议论文过渡词（值得一提的是/然而/总而言之等）',
    },
  ];
}

function buildDialogueRules(injectCoderMemes: boolean): ReplacementRule[] {
  return [
    {
      pattern: /(?:总而言之|综上所述)[，,]?/g,
      light: '说白了，',
      medium: '说白了，',
      hardcore: '讲人话就是，',
      stage: '优化对话口语感（剔除台词里的书面过渡词）',
    },
    {
      pattern: /值得一提的是[，,]?/g,
      light: '顺便一提，',
      medium: '顺嘴说一句，',
      hardcore: '最搞笑的是，',
      stage: '优化对话口语感（剔除台词里的书面过渡词）',
    },
    {
      pattern: /而且没有做空指针校验[。]?/g,
      light: '而且连空指针校验都没做。',
      medium: '连最基础的空指针校验都没写。',
      hardcore: injectCoderMemes
        ? '连空指针校验都敢省——你们上线前都不跑单元测试的吗？'
        : '连最基础的空指针校验都敢省。',
      stage: '优化对话口语感（剔除台词里的书面过渡词）',
    },
    {
      pattern: /只要我输入一个非法灵力参数[，,]整个护山大阵就会直接崩溃/g,
      light: '只要我塞个非法灵力参数进去，整个护山大阵就得崩',
      medium: '我随便塞个非法灵力参数进去，你这护山大阵当场就得崩盘',
      hardcore: injectCoderMemes
        ? '我随手塞个非法灵力参数进去，你这护山大阵当场蓝屏炸服，连回滚都救不回来'
        : '我随手塞个非法灵力参数进去，你这护山大阵当场就得炸成烟花',
      stage: '优化对话口语感（剔除台词里的书面过渡词）',
    },
  ];
}

function boostBurstiness(
  narration: string,
  intensity: DeAiIntensity,
  appliedSet: Set<string>,
): string {
  if (intensity === 'light') {
    return narration;
  }
  const threshold = intensity === 'hardcore' ? 32 : 38;
  const sentences = narration.split(/(?<=[。！？!?])/);
  const transformed = sentences.map((sentence) => {
    const trimmed = sentence.trim();
    if (trimmed.length < threshold) {
      return sentence;
    }
    const commaPositions: number[] = [];
    for (let i = 0; i < trimmed.length; i += 1) {
      if (trimmed[i] === '，') {
        commaPositions.push(i);
      }
    }
    if (commaPositions.length < 2) {
      return sentence;
    }
    // 在靠近中段且前句语义完整（>=16字）的逗号处断句，制造自然短句节奏
    const targetIdx = commaPositions.find(
      (pos) => pos >= 16 && pos <= Math.floor(trimmed.length * 0.68),
    );
    if (targetIdx === undefined) {
      return sentence;
    }
    const before = trimmed.slice(0, targetIdx);
    const after = trimmed.slice(targetIdx + 1);
    if (after.length < 8) {
      return sentence;
    }
    appliedSet.add('拆分过长平缓句，拉高句长方差与短句爆发力');
    return `${before}。${after}`;
  });
  return transformed.join('');
}

function injectCoderRhythm(
  text: string,
  intensity: DeAiIntensity,
  appliedSet: Set<string>,
): string {
  if (intensity === 'light') {
    return text;
  }
  const hasTechContext = /阵法|大阵|天道|循环|内存|Bug|代码|系统|草稿|网文|修仙|灵力/.test(text);
  if (!hasTechContext) {
    return text;
  }
  let next = text;
  if (next.includes('随手糊弄出来的嵌套循环')) {
    const replacement =
      intensity === 'hardcore'
        ? '随手糊弄出来的死循环屎山——连个注释都没留'
        : '随手糊弄出来的嵌套死循环';
    next = next.replace('随手糊弄出来的嵌套循环', replacement);
    appliedSet.add('注入程序员硬核吐槽与玩梗节奏');
  } else if (intensity === 'hardcore' && !next.includes('热更新') && !next.includes('CPU')) {
    const paragraphs = next.split('\n');
    const lastIdx = paragraphs.length - 1;
    if (paragraphs[lastIdx].trim().length > 0) {
      paragraphs[lastIdx] = `${paragraphs[lastIdx].replace(/[。！？]?$/, '。')}这草台班子代码能跑到今天，纯属老天爷给面子。`;
      next = paragraphs.join('\n');
      appliedSet.add('注入程序员硬核吐槽与玩梗节奏');
    }
  }
  return next;
}

const MAX_LCS_CELLS = 250_000;

function buildLinearLineDiff(a: readonly string[], b: readonly string[]): DeAiDiffLine[] {
  const diff: DeAiDiffLine[] = [];
  const maxLen = Math.max(a.length, b.length);
  for (let idx = 0; idx < maxLen; idx += 1) {
    const left = idx < a.length ? a[idx] : undefined;
    const right = idx < b.length ? b[idx] : undefined;
    if (left !== undefined && right !== undefined && left === right) {
      diff.push({ type: 'same', text: left });
    } else {
      if (left !== undefined) {
        diff.push({ type: 'removed', text: left });
      }
      if (right !== undefined) {
        diff.push({ type: 'added', text: right });
      }
    }
  }
  return diff;
}

function buildLineDiff(originalText: string, rewrittenText: string): DeAiDiffLine[] {
  const splitUnits = (input: string): string[] => {
    const lines = input
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (lines.length <= 1) {
      return splitIntoSentences(input);
    }
    return lines;
  };

  const a = splitUnits(originalText);
  const b = splitUnits(rewrittenText);
  const n = a.length;
  const m = b.length;

  // 超大文本降级为 O(n+m) 线性逐行对照，避免二维 LCS DP 阻塞主进程或引发 OOM
  if (n * m > MAX_LCS_CELLS) {
    return buildLinearLineDiff(a, b);
  }

  const dp: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const diff: DeAiDiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      diff.push({ type: 'same', text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      diff.push({ type: 'removed', text: a[i] });
      i += 1;
    } else {
      diff.push({ type: 'added', text: b[j] });
      j += 1;
    }
  }
  while (i < n) {
    diff.push({ type: 'removed', text: a[i] });
    i += 1;
  }
  while (j < m) {
    diff.push({ type: 'added', text: b[j] });
    j += 1;
  }
  return diff;
}

export class DeAiService {
  private readonly getLlmConfig: () => Promise<LlmConfig>;

  public constructor(getLlmConfig: () => Promise<LlmConfig>) {
    this.getLlmConfig = getLlmConfig;
  }

  public detectAiFlavor(text: string, customCliches?: readonly string[]): AiDetectionReport {
    const analyzedAt = new Date().toISOString();
    const cleaned = text.replace(/\r\n/g, '\n').trim();
    const charCount = cleaned.replace(/\s+/g, '').length;
    const normalizedCustom = normalizeCustomCliches(customCliches);

    if (charCount === 0) {
      return {
        overallScore: 0,
        riskLevel: 'low',
        charCount: 0,
        sentenceCount: 0,
        metrics: {
          burstinessScore: 50,
          clicheDensity: 0,
          preachyScore: 0,
          dialogueRatio: 0,
          actionWeaveScore: 50,
          colloquialScore: 50,
        },
        topFlags: [],
        sentences: [],
        repetitionScore: 0,
        customClicheHits: [],
        analyzedAt,
      };
    }

    const sentenceStrings = splitIntoSentences(cleaned);
    const sentenceCount = sentenceStrings.length;

    let totalClicheHits = 0;
    let clicheSentenceCount = 0;
    let preachyHits = 0;
    let stiffTagHits = 0;
    let expressionHits = 0;
    let atmosphereHits = 0;
    let transitionHits = 0;
    const sampleCliches: string[] = [];
    const customHitSet = new Set<string>();

    const sentences: AiSentenceIssue[] = sentenceStrings.map((sentence, idx) => {
      const matchedCliches: string[] = [];
      const reasons: string[] = [];
      const suggestions: string[] = [];
      let riskScore = 0;

      for (const rule of CLICHE_PATTERNS) {
        const flags = rule.regex.flags.includes('g') ? rule.regex.flags : `${rule.regex.flags}g`;
        const matcher = new RegExp(rule.regex.source, flags);
        const matches = sentence.match(matcher);
        if (matches && matches.length > 0) {
          for (const matched of matches) {
            totalClicheHits += 1;
            if (!matchedCliches.includes(matched)) {
              matchedCliches.push(matched);
            }
            if (sampleCliches.length < 6 && !sampleCliches.includes(matched)) {
              sampleCliches.push(matched);
            }
            if (rule.category === 'preachy') preachyHits += 1;
            if (rule.category === 'transition') transitionHits += 1;
            if (rule.category === 'dialogueTag') stiffTagHits += 1;
            if (rule.category === 'expression') expressionHits += 1;
            if (rule.category === 'atmosphere') atmosphereHits += 1;
          }
          riskScore += rule.weight + (matches.length - 1) * 8;
          if (!reasons.includes(rule.reason)) {
            reasons.push(rule.reason);
          }
          if (!suggestions.includes(rule.suggestion)) {
            suggestions.push(rule.suggestion);
          }
        }
      }

      for (const customWord of normalizedCustom) {
        const matcher = new RegExp(escapeRegExp(customWord), 'g');
        const matches = sentence.match(matcher);
        if (matches && matches.length > 0) {
          customHitSet.add(customWord);
          const alreadyCoveredByBuiltin = matchedCliches.some(
            (existing) => existing.includes(customWord) || customWord.includes(existing),
          );
          if (!alreadyCoveredByBuiltin) {
            totalClicheHits += matches.length;
            riskScore += 24 + (matches.length - 1) * 8;
          }
          if (!matchedCliches.includes(customWord)) {
            matchedCliches.push(customWord);
          }
          const customReason = `命中自定义违禁套话“${customWord}”`;
          if (!reasons.includes(customReason)) {
            reasons.push(customReason);
          }
          suggestions.push(`删除或用更贴合人物性格的具象动作替换“${customWord}”。`);
        }
      }

      const compactLen = sentence.replace(/\s+/g, '').length;
      if (compactLen >= 52 && matchedCliches.length > 0) {
        riskScore += 10;
        reasons.push('单句偏长且信息平铺，缺少短句节奏落差');
        suggestions.push('把长句拆成一长一短两句，让笑点或转折单独落地。');
      }

      if (matchedCliches.length > 0) {
        clicheSentenceCount += 1;
      }

      const finalRisk = clamp(riskScore, 0, 100);
      return {
        index: idx,
        text: sentence,
        riskScore: finalRisk,
        level: toRiskLevel(finalRisk),
        reasons: reasons.length > 0 ? reasons.slice(0, 3) : ['句式节奏自然，未命中明显 AI 套话'],
        matchedCliches,
        suggestion:
          suggestions.length > 0
            ? suggestions[0]
            : '当前句子较有网文语感，可保持该表达节奏。',
      };
    });

    const perHundredChars = Math.max(1, charCount / 100);
    const clicheRate = totalClicheHits / perHundredChars;
    const clicheDensity = clamp(
      clicheRate * 22 + (clicheSentenceCount / Math.max(1, sentenceCount)) * 32,
      0,
      100,
    );

    const hasSummaryEnding = /(?:从此(?:他|她|我)?踏上了|这让(?:他|她|我)明白了|命运的齿轮|一段传奇就此展开|第一生产力)/.test(
      cleaned,
    );
    const preachyScore = clamp(
      preachyHits * 24 + transitionHits * 15 + (hasSummaryEnding ? 22 : 0),
      0,
      100,
    );

    const burstinessScore = computeBurstinessScore(sentenceStrings);
    const dialogueRatio = computeDialogueRatio(cleaned);
    const repetitionScore = computeRepetitionScore(sentenceStrings);

    let vividActionHits = 0;
    for (const marker of VIVID_ACTION_MARKERS) {
      if (cleaned.includes(marker)) {
        vividActionHits += 1;
      }
    }
    const actionWeaveScore = clamp(
      54 + vividActionHits * 7 - stiffTagHits * 18 - (expressionHits + atmosphereHits) * 5,
      8,
      98,
    );

    let colloquialHits = 0;
    for (const marker of COLLOQUIAL_MARKERS) {
      if (cleaned.includes(marker)) {
        colloquialHits += 1;
      }
    }
    const colloquialScore = clamp(
      44 + colloquialHits * 6 - transitionHits * 10 - preachyHits * 11 - expressionHits * 4,
      8,
      98,
    );

    const metrics: AiMetricsBreakdown = {
      burstinessScore,
      clicheDensity,
      preachyScore,
      dialogueRatio,
      actionWeaveScore,
      colloquialScore,
    };

    const wallOfTextPenalty = sentenceCount >= 4 && dialogueRatio === 0 ? 4 : 0;
    const repetitionPenalty = repetitionScore >= 40 ? Math.round((repetitionScore - 35) * 0.14) : 0;
    const rawOverall =
      clicheDensity * 0.36 +
      preachyScore * 0.24 +
      (100 - burstinessScore) * 0.14 +
      (100 - actionWeaveScore) * 0.14 +
      (100 - colloquialScore) * 0.12 +
      wallOfTextPenalty +
      repetitionPenalty;
    const overallScore = clamp(rawOverall, 0, 100);
    const riskLevel = toRiskLevel(overallScore);

    const topFlags: string[] = [];
    if (totalClicheHits >= 3) {
      const examples = sampleCliches.slice(0, 3).map((item) => `“${item}”`).join('、');
      topFlags.push(`高频 AI 表达套话集中出现（共 ${totalClicheHits} 处，如 ${examples}）`);
    }
    if (customHitSet.size > 0) {
      const list = Array.from(customHitSet).slice(0, 4).map((w) => `“${w}”`).join('、');
      topFlags.push(`命中自定义违禁套话词库（${list}）`);
    }
    if (preachyScore >= 35) {
      topFlags.push('存在明显议论文过渡词或上帝视角说教收尾（削弱网文代入感）');
    }
    if (stiffTagHits > 0 || actionWeaveScore < 45) {
      topFlags.push('对话标签偏僵硬，缺少鲜活的肢体微动作穿插');
    }
    if (burstinessScore < 48) {
      topFlags.push('句长分布偏均匀，缺少短句爆点与节奏急刹车');
    }
    if (repetitionScore >= 45) {
      topFlags.push(`句首或短语结构重复度偏高（重复度 ${repetitionScore}），建议错开句式起手`);
    }
    if (colloquialScore < 45) {
      topFlags.push('书面腔偏重，网文口语网感与吐槽张力不足');
    }

    return {
      overallScore,
      riskLevel,
      charCount,
      sentenceCount,
      metrics,
      topFlags,
      sentences,
      repetitionScore,
      customClicheHits: Array.from(customHitSet),
      analyzedAt,
    };
  }

  private rewriteLocally(
    text: string,
    options: DeAiOptions,
  ): { rewrittenText: string; appliedRules: string[] } {
    const appliedSet = new Set<string>();
    const genreProfile: DeAiGenreProfile = options.genreProfile ?? 'general';
    const narrationRules = buildNarrationRules(options.injectCoderMemes, genreProfile);
    const dialogueRules = buildDialogueRules(options.injectCoderMemes);
    const customCliches = normalizeCustomCliches(options.customCliches);

    const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
    const rewrittenParagraphs = paragraphs.map((paragraph) => {
      if (paragraph.trim().length === 0) {
        return '';
      }
      const segments = splitDialogueSegments(paragraph);
      const processed = segments.map((seg) => {
        if (seg.isDialogue) {
          if (options.preserveDialogue) {
            return seg.text;
          }
          return applyReplacementList(
            seg.text,
            dialogueRules,
            options.intensity,
            options.injectCoderMemes,
            appliedSet,
          );
        }
        let chunk = applyReplacementList(
          seg.text,
          narrationRules,
          options.intensity,
          options.injectCoderMemes,
          appliedSet,
        );
        if (customCliches.length > 0) {
          for (const word of customCliches) {
            const matcher = new RegExp(escapeRegExp(word), 'g');
            const replaced = chunk.replace(matcher, '');
            if (replaced !== chunk) {
              chunk = replaced;
              appliedSet.add(`清理自定义违禁套话词库（如“${word}”）`);
            }
          }
        }
        chunk = boostBurstiness(chunk, options.intensity, appliedSet);
        return chunk;
      });

      return processed
        .join('')
        .replace(/[，,]\s*([。！？!?])/g, '$1')
        .replace(/([，,]){2,}/g, '$1')
        .replace(/([，。！？])，+/g, '$1')
        .replace(/。。+/g, '。')
        .replace(/^[，,]+/, '')
        .trim();
    });

    let rewrittenText = rewrittenParagraphs.join('\n').trim();
    if (options.injectCoderMemes) {
      rewrittenText = injectCoderRhythm(rewrittenText, options.intensity, appliedSet);
    }

    const appliedRules = Array.from(appliedSet);
    if (appliedRules.length === 0) {
      appliedRules.push('全文已处于较低 AI 味状态，保留原文节奏未做破坏性改写');
    }

    return { rewrittenText, appliedRules };
  }

  public async rewriteDeAi(text: string, options: DeAiOptions): Promise<DeAiResult> {
    const originalText = text.replace(/\r\n/g, '\n').trim();
    const customCliches = normalizeCustomCliches(options.customCliches);
    const beforeReport = this.detectAiFlavor(originalText, customCliches);

    if (originalText.length === 0) {
      return {
        originalText: '',
        rewrittenText: '',
        beforeReport,
        afterReport: beforeReport,
        scoreDelta: 0,
        wordCountDeltaPct: 0,
        chunksProcessed: 0,
        appliedRules: [],
        diff: [],
        modeUsed: 'local',
      };
    }

    const buildLocalResult = (warning?: string): DeAiResult => {
      const local = this.rewriteLocally(originalText, options);
      const afterReport = this.detectAiFlavor(local.rewrittenText, customCliches);
      return {
        originalText,
        rewrittenText: local.rewrittenText,
        beforeReport,
        afterReport,
        scoreDelta: afterReport.overallScore - beforeReport.overallScore,
        wordCountDeltaPct: computeWordCountDeltaPct(originalText, local.rewrittenText),
        chunksProcessed: 1,
        appliedRules: local.appliedRules,
        diff: buildLineDiff(originalText, local.rewrittenText),
        modeUsed: 'local',
        ...(warning ? { warning } : {}),
      };
    };

    if (options.mode === 'llm') {
      try {
        const llmConfig = await this.getLlmConfig();
        if (!isLlmConfigured(llmConfig)) {
          return buildLocalResult(
            '未检测到可用的大模型 API Key 或地址，已自动使用本地多阶段去 AI 味引擎改写。',
          );
        }

        const intensityGuide: Record<DeAiIntensity, string> = {
          light: '轻度润色：只清理明显 AI 套话和僵硬标签，尽量贴近原句结构和字数（±10%以内）。',
          medium: '标准去味：全面清理 AI 味表达、加入具体微动作、增强长短句交替节奏与网文口语感（字数波动控制在±15%以内）。',
          hardcore: '深度网文化：彻底打破 AI 翻译腔，大幅提升短句爆点、对话节奏与强网感，删掉一切说教升华。',
        };
        const genreGuide: Record<DeAiGenreProfile, string> = {
          general: '通用热门网文语感，紧凑自然、多微动作少旁白总结。',
          comedy: '搞笑玩梗轻喜剧风格，强化短促吐槽、反差包袱与节奏急刹车。',
          xuanhuan: '玄幻修仙风格，剔除书面八股与空洞威压套话，强化凌厉出招与具体异象画面。',
          urban: '都市爽文风格，贴近现代口语、对话利落干脆、打脸反差直给。',
          suspense: '悬疑惊悚风格，克制渲染，靠冷冽感官细节与短句停顿制造压迫感，避免轻浮网络段子。',
          romance: '言情甜虐风格，去油腻霸总套话，通过微妙动作与克制机锋对白制造拉扯感。',
        };
        const genreProfile: DeAiGenreProfile = options.genreProfile ?? 'general';
        const shouldChunk = options.chunkLongText !== false && originalText.length > 2400;
        const chunks = shouldChunk ? splitTextIntoChunks(originalText, 2400) : [originalText];
        const rewrittenChunks: string[] = [];

        for (const chunk of chunks) {
          const llmOutput = await callLlmChat(
            llmConfig,
            [
              {
                role: 'system',
                content:
                  '你是顶级番茄爆款网文精修编辑，专攻中文小说“去AI味”。直接输出改写后的正文，严禁输出任何解释、标题或 Markdown 代码块。',
              },
              {
                role: 'user',
                content: [
                  `改写档位：${intensityGuide[options.intensity]}`,
                  `题材语感要求：${genreGuide[genreProfile]}`,
                  `对话保留要求：${options.preserveDialogue ? '必须严格保留引号内人物原话不变，只精修旁白与动作。' : '允许同步口语化精修人物对话，但不得改变核心意思。'}`,
                  `程序员玩梗增强：${options.injectCoderMemes ? '适度融入自然贴合剧情的程序员吐槽与快节奏网梗。' : '保持自然网文风格，不强行加程序员梗。'}`,
                  customCliches.length > 0
                    ? `绝对禁止出现的自定义套话词：${customCliches.join('、')}`
                    : '',
                  `风格标签：${options.styleTags.join('、') || '自然网文节奏'}`,
                  `已检出主要 AI 味问题：${beforeReport.topFlags.join('；') || '优化节奏与口语感'}`,
                  `待改写原文：\n${chunk}`,
                ]
                  .filter((line) => line.length > 0)
                  .join('\n'),
              },
            ],
            2600,
          );

          const cleanedChunk = llmOutput
            .replace(/^```(?:\w+)?\n?/g, '')
            .replace(/\n?```$/g, '')
            .trim();

          if (cleanedChunk.length < Math.max(20, Math.floor(chunk.length * 0.35))) {
            return buildLocalResult('大模型返回内容过短或异常，已自动回退至本地去 AI 味引擎。');
          }
          rewrittenChunks.push(cleanedChunk);
        }

        const cleanedLlm = rewrittenChunks.join('\n').trim();
        const afterReport = this.detectAiFlavor(cleanedLlm, customCliches);
        return {
          originalText,
          rewrittenText: cleanedLlm,
          beforeReport,
          afterReport,
          scoreDelta: afterReport.overallScore - beforeReport.overallScore,
          wordCountDeltaPct: computeWordCountDeltaPct(originalText, cleanedLlm),
          chunksProcessed: chunks.length,
          appliedRules: [
            `大模型深度去 AI 味精修（${options.intensity} 档 · ${genreProfile}）`,
            ...(chunks.length > 1 ? [`长文自动分段精修（共 ${chunks.length} 段）`] : []),
            ...(customCliches.length > 0 ? [`已屏蔽 ${customCliches.length} 个自定义违禁套话词`] : []),
            options.preserveDialogue ? '保持核心人物台词原味' : '同步口语化打磨人物台词',
            ...(options.injectCoderMemes ? ['融入程序员吐槽与网文节奏'] : []),
          ],
          diff: buildLineDiff(originalText, cleanedLlm),
          modeUsed: 'llm',
        };
      } catch (err: unknown) {
        const reason = err instanceof Error ? err.message : '大模型请求异常';
        return buildLocalResult(
          `大模型去 AI 味调用失败（${reason}），已自动回退至本地引擎完成改写。`,
        );
      }
    }

    return buildLocalResult();
  }
}
