import type { DesktopApi } from '@shared/ipc';
import type { TitleUniquenessReport } from '@shared/types';
import { titleDeepVerdict, type TitleDeepVerdict } from '@shared/titleVerdict';

export interface DeepTitleCheckResult extends TitleDeepVerdict {
  readonly report?: TitleUniquenessReport;
}

/** 用一个书名之前强制刷新全网深度查重（不用缓存）；请求失败也算拦下。立项、设为书名、改书名都走这里 */
export async function deepCheckTitle(
  api: Pick<DesktopApi, 'checkTitlesUniqueness'>,
  title: string,
): Promise<DeepTitleCheckResult> {
  try {
    const res = await api.checkTitlesUniqueness([title], true);
    if (!res.ok) return { blocked: `深度查重失败：${res.error.message}`, note: null };
    const report = res.data[0];
    if (!report) return { blocked: '深度查重没有返回结果', note: null };
    return { ...titleDeepVerdict(report), report };
  } catch (err: unknown) {
    return { blocked: err instanceof Error ? `深度查重异常：${err.message}` : '深度查重异常', note: null };
  }
}
