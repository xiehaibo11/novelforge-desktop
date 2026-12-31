import type { ReactElement } from 'react';
import { GitMerge } from 'lucide-react';
import type { FusionRecommendRequest, FusionRecommendResponse } from '@shared/types';
import { Badge } from '../ui/Badge';

export interface FusionCompanionTitleProps {
  readonly seedBook: FusionRecommendRequest['seedBook'];
}

/** 弹窗标题：名称 + 主书 */
export function FusionCompanionTitle({ seedBook }: FusionCompanionTitleProps): ReactElement {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <GitMerge className="w-4 h-4 text-accent-ink" />
      智能推荐相近融书搭档
      <Badge tone="cyber" size="sm" pill className="shrink">
        主书：《{seedBook.title.replace(/^《|》$/g, '')}》
      </Badge>
    </span>
  );
}

export interface FusionCompanionSubtitleProps {
  readonly seedBook: FusionRecommendRequest['seedBook'];
  readonly response: FusionRecommendResponse | null;
}

/** 标题下的一行：作者、分类、已检索的相似赛道 */
export function FusionCompanionSubtitle({ seedBook, response }: FusionCompanionSubtitleProps): ReactElement {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span>{seedBook.author}</span>
      <span>·</span>
      <span className="text-cyber-ink font-medium">{seedBook.category}</span>
      {response && response.matchedCategoryNames.length > 0 && (
        <>
          <span>·</span>
          <span>已检索相似赛道：{response.matchedCategoryNames.join(' / ')}</span>
        </>
      )}
    </span>
  );
}
