// 书名深度查重结论（跨进程纯函数）：选定书名、立项开书前都用它把关，书名不能与全网已有作品重复。
import type { TitleUniquenessReport } from './types';

export interface TitleDeepVerdict {
  /** 不能使用的原因（直接给作者看）；null 表示可以用 */
  readonly blocked: string | null;
  /** 可以用但要提醒作者的事（部分站点暂时没查到） */
  readonly note: string | null;
}

/**
 * 在番茄发书，番茄撞名才会被拒：番茄必须查到且没有同名、高度近似书名才放行；
 * 纵横、百科、全网索引临时查不到只提醒、不拦截，避免某个站点抽风就立不了项。
 */
export function titleDeepVerdict(report: TitleUniquenessReport): TitleDeepVerdict {
  if (report.status === 'duplicate' || report.status === 'similar') {
    return { blocked: report.summary, note: null };
  }
  const fanqie = report.checkedSources.find((s) => s.source === 'fanqie');
  if (!fanqie?.ok) {
    return { blocked: '番茄书库查重没有完成，无法确认在番茄不重名，请联网后重试', note: null };
  }
  const failed = report.checkedSources.filter((s) => s.source !== 'local' && !s.ok).map((s) => s.label);
  return {
    blocked: null,
    note: failed.length > 0 ? `${failed.join('、')}暂时没查到，番茄已确认不重名` : null,
  };
}
