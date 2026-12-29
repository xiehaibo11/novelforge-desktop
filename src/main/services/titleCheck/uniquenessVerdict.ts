// 书名全网查重结论的纯函数：由精确命中、近似命中与各来源检测结果判定状态与摘要文案。
import type {
  TitleConflictMatch,
  TitleSourceCheckDetail,
  TitleUniquenessStatus,
} from '../../../shared/types';

export interface TitleUniquenessVerdictInput {
  readonly exactMatches: readonly TitleConflictMatch[];
  readonly similarMatches: readonly TitleConflictMatch[];
  readonly remoteDetails: readonly TitleSourceCheckDetail[];
}

export interface TitleUniquenessVerdict {
  readonly status: TitleUniquenessStatus;
  readonly summary: string;
}

export function decideTitleUniqueness(input: TitleUniquenessVerdictInput): TitleUniquenessVerdict {
  const { exactMatches, similarMatches, remoteDetails } = input;
  const onlineOkCount = remoteDetails.filter((d) => d.ok).length;

  if (exactMatches.length > 0) {
    const sources = Array.from(new Set(exactMatches.map((m) => m.sourceLabel))).join('、');
    return {
      status: 'duplicate',
      summary: `检测到同名冲突（命中：${sources}），不可直接使用，请更换全网唯一书名。`,
    };
  }
  if (similarMatches.length > 0) {
    const top = similarMatches[0];
    return {
      status: 'similar',
      summary: `存在高度近似书名《${top.matchedTitle}》（${top.sourceLabel} · 相似度 ${top.similarity}%），建议微调差异化。`,
    };
  }
  if (onlineOkCount === 0) {
    return {
      status: 'offline-unchecked',
      summary: '当前网络离线，已通过本地书库与拆书库查重；联网后可复查全网平台。',
    };
  }
  if (!remoteDetails.some((detail) => detail.source === 'fanqie' && detail.ok)) {
    return {
      status: 'offline-unchecked',
      summary: '其他来源未见重名，番茄书库尚未完成查询，请重试。',
    };
  }
  return {
    status: 'unique',
    summary: `已通过 ${onlineOkCount}/4 个全网公开数据源与本地拆书库校验，未发现重名或高危撞名。`,
  };
}
