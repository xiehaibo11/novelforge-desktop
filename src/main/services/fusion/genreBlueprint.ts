import type { DeconstructedBook, FusionGenreFocus, FusionWeights } from '../../../shared/types';
import { buildFreeMixGenrePack, buildSuspenseGenrePack, buildUrbanGenrePack } from './genreBlueprintsA';
import { buildHistoryGenrePack, buildRomanceGenrePack } from './genreBlueprintsB';
import { buildCoderIsekaiGenrePack, buildScifiGenrePack, buildXuanhuanGenrePack } from './genreBlueprintsC';
import type { GenreBlueprintPack } from './genreBlueprintTypes';
import type { DynamicTitleContext } from './titleContext';
import { cleanBookName } from './utils';

export function buildGenreBlueprintPack(
  genre: Exclude<FusionGenreFocus, 'auto'>,
  weights: FusionWeights,
  worldSrc?: DeconstructedBook,
  gfSrc?: DeconstructedBook,
  comedySrc?: DeconstructedBook,
  titleCtx?: DynamicTitleContext,
): GenreBlueprintPack {
  const worldSrcName = worldSrc ? cleanBookName(worldSrc.title) : '';
  const gfSrcName = gfSrc ? cleanBookName(gfSrc.title) : '';
  const comedySrcName = comedySrc ? cleanBookName(comedySrc.title) : '';

  if (genre === 'free-mix') {
    return buildFreeMixGenrePack(weights, worldSrc, gfSrc, comedySrc, titleCtx, worldSrcName, gfSrcName, comedySrcName);
  }
  if (genre === 'suspense') {
    return buildSuspenseGenrePack(weights, worldSrcName, gfSrcName, comedySrcName);
  }
  if (genre === 'urban') {
    return buildUrbanGenrePack(weights, worldSrcName, gfSrcName, comedySrcName);
  }
  if (genre === 'romance') {
    return buildRomanceGenrePack(weights, worldSrcName, gfSrcName, comedySrcName);
  }
  if (genre === 'history') {
    return buildHistoryGenrePack(weights, worldSrcName, gfSrcName, comedySrcName);
  }
  if (genre === 'scifi') {
    return buildScifiGenrePack(weights, worldSrcName, gfSrcName, comedySrcName);
  }
  if (genre === 'xuanhuan') {
    return buildXuanhuanGenrePack(weights, worldSrcName, gfSrcName, comedySrcName, worldSrc, gfSrc, comedySrc, titleCtx);
  }
  // Default: 'coder-isekai' (preserves existing signature blueprint quality & tests)
  return buildCoderIsekaiGenrePack(weights, worldSrcName, gfSrcName, comedySrcName);
}
