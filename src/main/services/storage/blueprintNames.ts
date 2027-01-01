import type { FusionBlueprint } from '../../../shared/types';

export function extractProtagonistName(protagonistCard: string, openingSample: string): string {
  const combined = `${protagonistCard}\n${openingSample}`;
  const nonNameWords = /^(?:核心|人设|性格|表面|外冷|冷静|主角|普通|全栈|毒舌|神秘|低调|重生|穿越|腹黑|高冷|咸鱼|反套路|天才|废柴|少年|少女|青年|男主|女主|档案|设定|身份)/;
  const explicitMatch =
    /(?:主角(?:人设卡|人设|档案|姓名)?|主人公|姓名)[：:\s]*([\u4e00-\u9fa5]{2,4})(?=[（(，,。、\s】]|$)/.exec(
      protagonistCard,
    );
  if (explicitMatch && explicitMatch[1] && !nonNameWords.test(explicitMatch[1])) {
    return explicitMatch[1];
  }
  const leadingName = /^\s*(?:【[^】]*[：:]\s*)?([\u4e00-\u9fa5]{2,3})(?=[，,（(：:\s]|是|乃)/.exec(
    protagonistCard,
  );
  if (leadingName && leadingName[1] && !nonNameWords.test(leadingName[1])) {
    return leadingName[1];
  }
  const quotedAction =
    /(?:^|[，。！？\s])([林陈陆顾沈江周秦苏叶萧楚季程白宁许唐韩魏宋谢何罗梁郑冯于董曹袁邓傅曾彭吕卢蒋蔡贾丁薛阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金郝孔崔康毛邱史侯邵孟龙万段雷钱汤尹黎易常武乔贺赖龚文][一-龥]{1,2})(?=抬手|抬眼|抬眸|轻笑|冷笑|皱眉|伸手|低头|微微|淡淡|看着|盯着|眯起|缓缓|顺手|挑眉|开口|起身|转身|一笑|眯眼|蹲下)/.exec(
      combined,
    );
  if (quotedAction && quotedAction[1] && !nonNameWords.test(quotedAction[1])) {
    return quotedAction[1];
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
