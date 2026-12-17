import { useMemo } from 'react';
import type { WriterFusionDna } from '@shared/types';
import type { WriterStudioFusionState, WriterFusionInput } from './writerStudioTypes';

export function useWriterFusionContext(ctx: WriterFusionInput): WriterStudioFusionState {
  const {
    project, foreshadows, deconstructedBooks, fusionHistory,
  } = ctx;
  // 严格限定仅使用「当前作品自身」绑定的融书蓝图与拆书源基因，绝不串入全局其他书的旧拆书或别的新蓝图
  const activeFusionDna: WriterFusionDna | undefined = useMemo(() => {
    if (project.fusionDna) {
      return project.fusionDna;
    }
    if (!project.sourceBlueprintId) {
      return undefined;
    }
    const linkedBp = fusionHistory.find((bp) => bp.id === project.sourceBlueprintId);
    if (!linkedBp) {
      return undefined;
    }
    const idSet = new Set(linkedBp.sourceBookIds ?? project.sourceBookIds ?? []);
    const titleSet = new Set(
      linkedBp.sourceBookTitles.map((t) => t.replace(/^《|》$/g, '').trim()).filter(Boolean),
    );
    const linkedBooks =
      idSet.size > 0
        ? deconstructedBooks.filter((b) => idSet.has(b.id) || idSet.has(b.bookId))
        : deconstructedBooks.filter((b) => titleSet.has(b.title.replace(/^《|》$/g, '').trim()));

    const cleanSpec = (raw: string): string =>
      raw
        .replace(/【[^】]*】/g, '')
        .replace(/（(?:世界观|金手指|节奏|爽点|玩梗)?权重\s*\d+%）/g, '')
        .replace(/《[^》]+》/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    const fusionTraits: string[] = [];
    for (const row of linkedBp.fusionMatrix ?? []) {
      const cleaned = cleanSpec(row.extractedTrait);
      if (cleaned.length >= 6) {
        fusionTraits.push(cleaned.slice(0, 120));
      }
    }
    for (const b of linkedBooks) {
      if (fusionTraits.length >= 6) break;
      const cleaned = cleanSpec(b.coreHook);
      if (cleaned.length >= 6 && !fusionTraits.includes(cleaned)) {
        fusionTraits.push(cleaned.slice(0, 120));
      }
    }

    const pacingGuidance = Array.from(
      new Set(
        linkedBooks
          .flatMap((b) => b.pacingBeats.slice(-2))
          .map((s) => cleanSpec(s))
          .filter((s) => s.length > 0),
      ),
    ).slice(0, 4);

    const dialogueStyleGuide = Array.from(
      new Set([
        ...linkedBp.dialogueStyleGuide.map((s) => cleanSpec(s)).filter(Boolean),
        ...linkedBooks.flatMap((b) => b.comedyAndMemeTechniques.slice(0, 1).map((s) => cleanSpec(s)).filter(Boolean)),
      ]),
    ).slice(0, 4);

    const cleanWorldRule = cleanSpec(linkedBp.worldRule);
    const cleanGoldenFinger = cleanSpec(linkedBp.goldenFinger);

    return {
      blueprintId: linkedBp.id,
      ...(linkedBp.sourceBookIds ? { sourceBookIds: linkedBp.sourceBookIds } : {}),
      sourceTitles: [...linkedBp.sourceBookTitles],
      ...(cleanWorldRule ? { worldRule: cleanWorldRule } : {}),
      ...(cleanGoldenFinger ? { goldenFinger: cleanGoldenFinger } : {}),
      fusionTraits: fusionTraits.slice(0, 6),
      ...(pacingGuidance.length > 0 ? { pacingGuidance } : {}),
      ...(dialogueStyleGuide.length > 0 ? { dialogueStyleGuide } : {}),
    };
  }, [deconstructedBooks, fusionHistory, project.fusionDna, project.sourceBlueprintId, project.sourceBookIds]);

  // 严格依据「当前书」的专属融书基因、金手指与未解伏笔动态生成干净剧情指令（不含分析元词）
  const dynamicFusionChips: ReadonlyArray<{ readonly label: string; readonly instruction: string }> =
    useMemo(() => {
      const chips: Array<{ label: string; instruction: string }> = [];
      const cleanGf = project.goldenFinger
        .replace(/【[^】]*】/g, '')
        .replace(/（[^）]*权重[^）]*）/g, '')
        .replace(/《[^》]+》/g, '')
        .replace(/[•·]/g, '')
        .trim()
        .slice(0, 26);
      if (cleanGf.length >= 4) {
        chips.push({
          label: '触发金手指反杀',
          instruction: `围绕「${cleanGf}」的核心能力，借关键细节反制对手并拿走筹码`,
        });
      }
      if (activeFusionDna?.worldRule) {
        chips.push({
          label: '撬动世界底层规则',
          instruction: `利用本书核心规则漏洞扭转局势，让对手在自己最得意的领域翻车`,
        });
      }
      const openFs = foreshadows.find((f) => f.status === 'open');
      if (openFs) {
        chips.push({
          label: `推进伏笔·${openFs.title.slice(0, 8)}`,
          instruction: `在当前冲突收尾处自然露出「${openFs.title}」的线索，拉高章末悬念`,
        });
      }
      if (project.styles.length > 0) {
        const styleTag = project.styles.slice(0, 2).join('×');
        chips.push({
          label: `强化·${styleTag}`,
          instruction: `用更密集的短句交锋与细节动作强化「${styleTag}」的节奏爽感`,
        });
      }
      return chips.slice(0, 4);
    }, [activeFusionDna, foreshadows, project.goldenFinger, project.styles]);


  return {
    activeFusionDna,
    dynamicFusionChips,
  };
}
