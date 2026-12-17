import type { ReactElement } from 'react';
import type { FusionConfigState } from './useFusionConfig';
import type { FusionSelectionState } from './useFusionSelection';
import { FUSION_GENRE_OPTIONS } from '@shared/constants';
import { BookMarked } from 'lucide-react';

export interface FusionChapterSettingsProps {
  readonly config: FusionConfigState;
  readonly selection: FusionSelectionState;
}

export function FusionChapterSettings({ config, selection }: FusionChapterSettingsProps): ReactElement {
  const { genreFocus, setGenreFocus, chapterCount, setChapterCount, fullBookReference, setFullBookReference, setReferenceBookId, customChapterInput, setCustomChapterInput } = config;
  const { selectedBooks, resolvedReferenceBook, refBookChapterCount } = selection;
  return (
    <>
      <div className="space-y-2 pt-2 border-t border-border/70">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">题材方向与细纲规模</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex flex-wrap items-center p-0.5 rounded-lg bg-surface border border-border text-[11px]">
              {[3, 5, 10, 30, 100].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    setFullBookReference(false);
                    setChapterCount(cnt);
                    setCustomChapterInput('');
                  }}
                  className={`px-2 py-1 rounded-md font-mono tabular-nums font-medium transition-colors ${
                    !fullBookReference && chapterCount === cnt
                      ? 'bg-accent text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cnt === 3
                    ? '黄金3章'
                    : cnt === 5
                      ? '前5章'
                      : cnt === 10
                        ? '前10章'
                        : cnt === 30
                          ? '前30章'
                          : '前100章'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setFullBookReference(true);
                  setCustomChapterInput('');
                  if (resolvedReferenceBook) {
                    setReferenceBookId(resolvedReferenceBook.id);
                  }
                  if (refBookChapterCount >= 3) {
                    setChapterCount(Math.min(2000, refBookChapterCount));
                  }
                }}
                title="直接按所选主参考书的全部章节数与分卷结构生成整书创作细纲"
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  fullBookReference
                    ? 'bg-cyber text-white shadow-sm'
                    : 'text-cyber hover:bg-cyber/10'
                }`}
              >
                {refBookChapterCount > 0
                  ? `整书全章 (${refBookChapterCount}章)`
                  : '整书全章 (自动拉取目录)'}
              </button>
            </div>

            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-surface border border-border text-[11px]">
              <span className="text-slate-400">自定义</span>
              <input
                type="number"
                min={3}
                max={2000}
                value={customChapterInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setCustomChapterInput(raw);
                  const parsed = Number(raw);
                  if (Number.isFinite(parsed) && parsed >= 3) {
                    setFullBookReference(false);
                    setChapterCount(Math.min(2000, Math.floor(parsed)));
                  }
                }}
                placeholder={String(chapterCount)}
                className="w-14 px-1.5 py-0.5 rounded bg-panel border border-border/70 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-accent/60"
              />
              <span className="text-slate-400">章</span>
            </div>
          </div>
        </div>

        {fullBookReference && resolvedReferenceBook && (
          <div className="p-2.5 rounded-lg bg-cyber/10 border border-cyber/30 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-cyber min-w-0 flex-1">
              <BookMarked className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                整书全章参考模式：将以《{resolvedReferenceBook.title.replace(/^《|》$/g, '')}》
                {refBookChapterCount > 0
                  ? `全书 ${refBookChapterCount} 章`
                  : '全书完整目录（生成时自动拉取）'}
                的分卷边界与每章节拍生成 100% 原创长篇细纲（LLM 深度精写前 12 章 + 全书各卷节拍自动排布）
              </span>
            </div>
            {selectedBooks.length >= 2 && (
              <label className="inline-flex items-center gap-1.5 shrink-0 text-slate-300">
                <span>主参考整书：</span>
                <select
                  value={resolvedReferenceBook.id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setReferenceBookId(nextId);
                    const picked = selectedBooks.find((b) => b.id === nextId);
                    const cnt = picked?.sourceChapterCount ?? picked?.sourceChapters?.length ?? 0;
                    if (cnt >= 3) {
                      setChapterCount(Math.min(2000, cnt));
                    }
                  }}
                  className="px-2 py-0.5 rounded bg-surface border border-border text-xs text-slate-100 max-w-[180px]"
                >
                  {selectedBooks.map((b) => {
                    const cnt = b.sourceChapterCount ?? b.sourceChapters?.length ?? 0;
                    return (
                      <option key={b.id} value={b.id}>
                        {b.title}
                        {cnt > 0 ? ` (${cnt}章)` : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FUSION_GENRE_OPTIONS.map((opt) => {
          const active = genreFocus === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              title={opt.desc}
              onClick={() => setGenreFocus(opt.value)}
              className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                active
                  ? 'bg-cyber/15 text-cyber border-cyber/50 font-semibold'
                  : 'bg-surface text-slate-400 border-border hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </>
  );
}
