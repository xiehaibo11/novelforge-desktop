import type { WriterFusionDna } from '../../../shared/types';

/** 清理融书/拆书分析字段里的元标签与说明词，避免把“参考样本围绕…”或权重括号直接拼进小说正文或提示词 */
export function sanitizeProseConcept(raw: string): string {
  return raw
    .replace(/^(?:世界观与核心冲突|金手指与成长闭环|节奏与爽点引擎|人设与对话玩梗|核心钩子|底层规则)[：:\s]*/g, '')
    .replace(/^(?:深度融合|借鉴)「[^」]+」(?:设定|拆书的高能节奏与钩子)?[（(]?/g, '')
    .replace(/\[[^\]]{1,12}\]\s*/g, '')
    .replace(/【[^】]{1,40}】\s*/g, '')
    .replace(/（(?:世界观|金手指|节奏|爽点|玩梗)?权重\s*\d+%）/g, '')
    .replace(/•\s*(?:核心机制参考|融合强化|性格基底参考|融合反差)?《[^》]+》[：:]\s*/g, '')
    .replace(/(?:《[^》]+》|参考样本|原书)\s*(?:围绕|主打|切中|依托|以)\s*[“"「]?/g, '')
    .replace(/《[^》]+》/g, '')
    .replace(/[“”"「」()（）]/g, '')
    .replace(/^[•·\-—\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatFusionDnaBlock(dna?: WriterFusionDna): string {
  if (!dna) {
    return '';
  }
  const lines: string[] = [];
  if (dna.worldRule) {
    const cleanRule = sanitizeProseConcept(dna.worldRule);
    if (cleanRule) {
      lines.push(`- 融书底层世界观规则：${cleanRule}`);
    }
  }
  if (dna.goldenFinger) {
    const cleanGf = sanitizeProseConcept(dna.goldenFinger);
    if (cleanGf) {
      lines.push(`- 融书核心外挂/爽点闭环：${cleanGf}`);
    }
  }
  // 卖点和节奏摘自参考书，带着对方的招式名与场面；本书已有自己的世界观和金手指时不再给模型看
  const hasOwnSetting = lines.length >= 2;
  if (!hasOwnSetting && dna.fusionTraits.length > 0) {
    const cleanedTraits = dna.fusionTraits
      .slice(0, 6)
      .map((t) => sanitizeProseConcept(t))
      .filter((t) => t.length >= 4);
    if (cleanedTraits.length > 0) {
      lines.push(
        `- 本书核心卖点机制（请内化为剧情动作与世界运转逻辑，严禁在正文中直接照抄分析术语）：\n${cleanedTraits
          .map((t, i) => `  ${i + 1}. ${t}`)
          .join('\n')}`,
      );
    }
  }
  if (!hasOwnSetting && dna.pacingGuidance && dna.pacingGuidance.length > 0) {
    lines.push(`- 参考长线节奏节拍：${dna.pacingGuidance.slice(0, 4).join(' ｜ ')}`);
  }
  if (dna.dialogueStyleGuide && dna.dialogueStyleGuide.length > 0) {
    lines.push(`- 对话与叙事调性指南：${dna.dialogueStyleGuide.slice(0, 4).join('；')}`);
  }
  if (lines.length === 0) {
    return '';
  }
  return [
    '【本书专属融书创作基因（写作与续写必须自然消化以下世界观、外挂机制、叙事节奏与对话调性；严禁把分析说明词或“参考样本”字样写进正文，严禁照抄原书名或原人名）】',
    ...lines,
  ].join('\n');
}
