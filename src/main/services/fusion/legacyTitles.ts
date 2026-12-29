import type { FusionBlueprint, TitleIdea } from '../../../shared/types';
import { isShortBookTitle } from '../../../shared/bookTitle';
import { buildPlotTitles } from './titleIdeas';

// 旧版自动生成的长标题只在展示时替换。保留原候选 ID，便于作者主动换名时准确写回。
// 不能复用旧名的查重结果。融书台会按新候选重新查重，立项时再强制复查。
function needsShortName(idea: TitleIdea): boolean {
  return !!idea && typeof idea.title === 'string' && /^title-(?:llm|gen|safe)-/.test(idea.id) && !isShortBookTitle(idea.title);
}

export function withShortNames(blueprint: FusionBlueprint): FusionBlueprint {
  const titles = blueprint.recommendedTitles;
  if (!Array.isArray(titles) || !titles.some(needsShortName)) return blueprint;
  const basis = blueprint.titleBasis ?? blueprint;
  if (!Array.isArray(basis.goldenThreeChapters) || !Array.isArray(blueprint.sourceBookTitles) ||
    !titles.every((item) => typeof item?.title === 'string') ||
    !blueprint.sourceBookTitles.every((name) => typeof name === 'string') ||
    ![basis.logline, basis.worldRule, basis.goldenFinger].every((s) => typeof s === 'string')) return blueprint;
  const suggestions = buildPlotTitles({
    ...basis, goldenThreeChapters: basis.goldenThreeChapters.filter(Boolean),
  }, {
    sources: blueprint.sourceBookTitles,
    avoid: titles.filter((t) => !needsShortName(t)).map((t) => t.title),
    count: titles.filter(needsShortName).length,
  });
  let index = 0;
  const recommendedTitles = titles.flatMap((title) => {
    if (!needsShortName(title)) return [title];
    const idea = suggestions[index++];
    return idea ? [{ ...idea, id: title.id }] : [];
  });
  return { ...blueprint, recommendedTitles };
}
