import type { ReactElement } from 'react';
import { Plus, X } from 'lucide-react';
import { DEAI_GENRE_PROFILES } from '@shared/constants';
import { PRESET_CUSTOM_CLICHES } from './deAiLabFormat';
import type { DeAiDraftActions } from './useDeAiDraftActions';
import type { DeAiLabState } from './useDeAiLabState';

export type DeAiGenreStripProps = Pick<
  DeAiLabState,
  'genreProfile' | 'autoGenreProfile' | 'setGenreProfile' | 'customCliches' | 'customClicheInput' | 'setCustomClicheInput'
> &
  Pick<DeAiDraftActions, 'handleAddCustomCliche' | 'handleRemoveCustomCliche'>;

export function DeAiGenreStrip({
  genreProfile,
  autoGenreProfile,
  setGenreProfile,
  customCliches,
  customClicheInput,
  setCustomClicheInput,
  handleAddCustomCliche,
  handleRemoveCustomCliche,
}: DeAiGenreStripProps): ReactElement {
  return (
    <>
        {/* Genre Profile + Custom Cliche Blacklist Strip */}
        <div className="w-full pt-3 border-t border-border/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">
              题材语感{genreProfile === autoGenreProfile ? '（按本书题材自动）' : '（手动）'}：
            </span>
            {DEAI_GENRE_PROFILES.map((profile) => {
              const active = genreProfile === profile.value;
              return (
                <button
                  key={profile.value}
                  type="button"
                  title={profile.hint}
                  onClick={() => setGenreProfile(profile.value)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                    active
                      ? 'bg-cyber/15 text-cyber border-cyber/50 font-semibold'
                      : 'bg-panel text-slate-400 border-border hover:text-slate-200'
                  }`}
                >
                  {profile.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400">自定义违禁词：</span>
            {customCliches.map((word) => (
              <span
                key={word}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-rose-500/15 text-rose-200 border border-rose-500/35"
              >
                {word}
                <button
                  type="button"
                  onClick={() => handleRemoveCustomCliche(word)}
                  aria-label={`删除违禁词 ${word}`}
                  className="hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <div className="inline-flex items-center gap-1">
              <input
                type="text"
                value={customClicheInput}
                onChange={(e) => setCustomClicheInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomCliche();
                  }
                }}
                placeholder="输入套话回车添加…"
                className="w-[140px] px-2.5 py-1 rounded-lg bg-panel border border-border text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
              />
              <button
                type="button"
                onClick={() => handleAddCustomCliche()}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] bg-panel hover:bg-canvas text-slate-300 border border-border"
              >
                <Plus className="w-3 h-3" />
                添加
              </button>
            </div>
            {PRESET_CUSTOM_CLICHES.filter((w) => !customCliches.includes(w))
              .slice(0, 3)
              .map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAddCustomCliche(preset)}
                  className="px-1.5 py-0.5 rounded text-[10px] bg-panel/60 hover:bg-panel text-slate-400 border border-border/70"
                >
                  +{preset}
                </button>
              ))}
          </div>
        </div>
    </>
  );
}
