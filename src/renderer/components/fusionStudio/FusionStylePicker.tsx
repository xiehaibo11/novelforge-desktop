import type { ReactElement } from 'react';
import { QUICK_FREE_STYLES } from './constants';
import type { FusionConfigState } from './useFusionConfig';
import { Dices, Plus, ShieldCheck, X } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { ToggleChip } from '../ui/ToggleChip';

export interface FusionStylePickerProps {
  readonly config: FusionConfigState;
}

// 这一块底色是灰的，小按钮和小标签用白底才分得开
const SMALL_BUTTON_CLASS = 'gap-1 px-2 py-0.5 rounded-md font-normal bg-surface';

/** 是否只按拆书内容生成，以及自由风格标签 */
export function FusionStylePicker({ config }: FusionStylePickerProps): ReactElement {
  const { sourceDrivenOnly, setSourceDrivenOnly, fusionStyles, setFusionStyles, styleInput, setStyleInput, handleAddFreeStyle, handleToggleFreeStyle, handleRandomizeFreeStyles, handleStyleInputKeyDown } = config;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border/70">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-200 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={sourceDrivenOnly}
            onChange={(e) => setSourceDrivenOnly(e.target.checked)}
            className="rounded border-border accent-accent"
          />
          <span>完全按所选拆书内容生成标题与大纲（不套用旧项目/程序员模板）</span>
        </label>
        <Badge tone="success" size="sm" className="font-normal">
          <ShieldCheck className="w-3 h-3" />
          生成后自动全网查重
        </Badge>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">自由风格（随意输入或留空不限范围）</span>
          <div className="flex items-center gap-1.5">
            <Button size="xs" onClick={handleRandomizeFreeStyles} className={`${SMALL_BUTTON_CLASS} text-cyber-ink border-cyber/35`}>
              <Dices className="w-3 h-3" />
              随机混搭
            </Button>
            {fusionStyles.length > 0 && (
              <Button size="xs" onClick={() => setFusionStyles([])} className={`${SMALL_BUTTON_CLASS} text-slate-400`}>
                清空（完全不限）
              </Button>
            )}
          </div>
        </div>

        <div className="flex gap-1.5">
          <Input
            size="sm"
            aria-label="自由风格"
            value={styleInput}
            onChange={(e) => setStyleInput(e.target.value)}
            onKeyDown={handleStyleInputKeyDown}
            placeholder="输入任意想要的风格按回车（如：暗黑悬疑、治愈日常、热血商战、蒸汽朋克…留空则完全随拆书自由发挥）"
            className="flex-1 min-w-0 bg-surface"
          />
          <Button onClick={() => handleAddFreeStyle()} disabled={!styleInput.trim()} className="gap-1 font-semibold shrink-0">
            <Plus className="w-3.5 h-3.5" />
            添加
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {fusionStyles.length === 0 && (
            <Badge tone="accent" size="sm" className="shrink border-accent/40">
              当前：不限风格 · 随拆书内容自由生成
            </Badge>
          )}
          {fusionStyles.map((tag) => (
            <ToggleChip
              key={`active-style-${tag}`}
              selected
              tone="accent"
              size="sm"
              onClick={() => handleToggleFreeStyle(tag)}
              title="点击移除该风格"
              className="gap-1"
            >
              <span>{tag}</span>
              <X className="w-3 h-3" />
            </ToggleChip>
          ))}
          {QUICK_FREE_STYLES.filter((tag) => !fusionStyles.includes(tag)).map((tag) => (
            <ToggleChip
              key={`preset-style-${tag}`}
              selected={false}
              size="sm"
              onClick={() => handleToggleFreeStyle(tag)}
              className="bg-surface text-slate-400 font-normal hover:text-slate-100"
            >
              + {tag}
            </ToggleChip>
          ))}
        </div>
      </div>
    </>
  );
}
