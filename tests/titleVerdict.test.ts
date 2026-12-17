import { describe, expect, it } from 'vitest';
import { titleDeepVerdict } from '@shared/titleVerdict';
import type { TitleSourceCheckDetail, TitleUniquenessReport } from '@shared/types';

const source = (s: TitleSourceCheckDetail['source'], label: string, ok = true): TitleSourceCheckDetail => ({ source: s, label, ok, hitCount: 0 });
const ALL_OK = [source('local', '本地'), source('fanqie', '番茄'), source('zongheng', '纵横'), source('baike', '百科'), source('web-index', '全网索引')];

function report(status: TitleUniquenessReport['status'], checkedSources = ALL_OK): TitleUniquenessReport {
  return { title: '书名', normalizedTitle: '书名', status, maxSimilarity: 0, exactMatches: [], similarMatches: [], checkedSources, checkedAt: '2026-12-16T00:00:00Z', summary: `摘要:${status}` };
}

describe('书名深度查重结论', () => {
  it('全部来源查到且唯一才不带提醒地放行', () => {
    expect(titleDeepVerdict(report('unique'))).toEqual({ blocked: null, note: null });
  });

  it('重名或近似直接拦下并给出摘要', () => {
    expect(titleDeepVerdict(report('duplicate')).blocked).toBe('摘要:duplicate');
    expect(titleDeepVerdict(report('similar')).blocked).toBe('摘要:similar');
  });

  it('番茄没查到就拦下；只是纵横、百科等没查到则放行并提醒', () => {
    const noFanqie = ALL_OK.map((s) => (s.source === 'fanqie' ? { ...s, ok: false } : s));
    expect(titleDeepVerdict(report('unique', noFanqie)).blocked).toContain('番茄');
    expect(titleDeepVerdict(report('offline-unchecked', [source('local', '本地')])).blocked).toContain('番茄');
    const noBaike = ALL_OK.map((s) => (s.source === 'baike' ? { ...s, ok: false } : s));
    const verdict = titleDeepVerdict(report('unique', noBaike));
    expect(verdict.blocked).toBeNull();
    expect(verdict.note).toContain('百科暂时没查到');
  });
});
