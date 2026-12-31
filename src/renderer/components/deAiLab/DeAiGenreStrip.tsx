import type { ReactElement } from 'react';
import { Plus, X } from 'lucide-react';
import { DEAI_GENRE_PROFILES } from '@shared/constants';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { ToggleChip } from '../ui/ToggleChip';
import { cn, FOCUS_RING } from '../ui/cn';
import { isEnterKey } from '../ui/keyboard';
import { PRESET_CUSTOM_CLICHES } from './deAiLabFormat';
import type { DeAiDraftActions } from './useDeAiDraftActions';
import type { DeAiLabState } from './useDeAiLabState';

export type DeAiGenreStripProps = Pick<
  DeAiLabState,
  'genreProfile' | 'autoGenreProfile' | 'setGenreProfile' | 'customCliches' | 'customClicheInput' | 'setCustomClicheInput'
> &
  Pick<DeAiDraftActions, 'handleAddCustomCliche' | 'handleRemoveCustomCliche'>;

/** 题材语感 + 自定义违禁词 */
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
    <div className="w-full pt-3 border-t border-border/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-400 mr-1">
          题材语感{genreProfile === autoGenreProfile ? '（按本书题材自动）' : '（手动）'}：
        </span>
        {DEAI_GENRE_PROFILES.map((profile) => (
          <ToggleChip
            key={profile.value}
            title={profile.hint}
            selected={genreProfile === profile.value}
            onClick={() => setGenreProfile(profile.value)}
          >
            {profile.label}
          </ToggleChip>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-400">自定义违禁词：</span>
        {customCliches.map((word) => (
          <Badge key={word} tone="danger" size="sm">
            {word}
            <button
              type="button"
              onClick={() => handleRemoveCustomCliche(word)}
              aria-label={`删除违禁词 ${word}`}
              className={cn('rounded hover:opacity-60', FOCUS_RING)}
            >
              <X className="w-3 h-3" />
            </button>
          </Badge>
        ))}
        <div className="inline-flex items-center gap-1">
          <Input
            size="xs"
            aria-label="添加自定义违禁词"
            value={customClicheInput}
            onChange={(e) => setCustomClicheInput(e.target.value)}
            onKeyDown={(e) => {
              if (isEnterKey(e)) {
                e.preventDefault();
                handleAddCustomCliche();
              }
            }}
            placeholder="输入套话回车添加…"
            className="w-[140px]"
          />
          <Button size="xs" onClick={() => handleAddCustomCliche()} className="gap-0.5 px-2 font-normal text-slate-300">
            <Plus className="w-3 h-3" />
            添加
          </Button>
        </div>
        {PRESET_CUSTOM_CLICHES.filter((w) => !customCliches.includes(w))
          .slice(0, 3)
          .map((preset) => (
            <Button
              key={preset}
              size="xs"
              onClick={() => handleAddCustomCliche(preset)}
              className="px-1.5 py-0.5 rounded text-[10px] font-normal text-slate-400"
            >
              +{preset}
            </Button>
          ))}
      </div>
    </div>
  );
}
