import type { ReactElement } from 'react';
import { QUICK_FREE_STYLES } from './constants';
import type { FusionConfigState } from './useFusionConfig';
import { Dices, Plus, ShieldCheck, X } from 'lucide-react';

export interface FusionStylePickerProps {
  readonly config: FusionConfigState;
}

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
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
          <ShieldCheck className="w-3 h-3" />
          生成后自动全网查重
        </span>
      </div>

      {/* Open-ended Free Style Picker */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">
            自由风格（随意输入或留空不限范围）
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRandomizeFreeStyles}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-surface hover:bg-canvas text-cyber border border-cyber/35 transition-colors"
            >
              <Dices className="w-3 h-3" />
              随机混搭
            </button>
            {fusionStyles.length > 0 && (
              <button
                type="button"
                onClick={() => setFusionStyles([])}
                className="px-2 py-0.5 rounded-md text-[11px] bg-surface hover:bg-canvas text-slate-400 border border-border transition-colors"
              >
                清空（完全不限）
              </button>
            )}
          </div>
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={styleInput}
            onChange={(e) => setStyleInput(e.target.value)}
            onKeyDown={handleStyleInputKeyDown}
            placeholder="输入任意想要的风格按回车（如：暗黑悬疑、治愈日常、热血商战、蒸汽朋克…留空则完全随拆书自由发挥）"
            className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-surface border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
          />
          <button
            type="button"
            onClick={() => handleAddFreeStyle()}
            disabled={!styleInput.trim()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-panel hover:bg-canvas text-slate-200 border border-border disabled:opacity-45 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            添加
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {fusionStyles.length === 0 && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-accent/15 text-accent border border-accent/40">
              当前：不限风格 · 随拆书内容自由生成
            </span>
          )}
          {fusionStyles.map((tag) => (
            <button
              key={`active-style-${tag}`}
              type="button"
              onClick={() => handleToggleFreeStyle(tag)}
              title="点击移除该风格"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-accent text-white"
            >
              <span>{tag}</span>
              <X className="w-3 h-3" />
            </button>
          ))}
          {QUICK_FREE_STYLES.filter((tag) => !fusionStyles.includes(tag)).map((tag) => (
            <button
              key={`preset-style-${tag}`}
              type="button"
              onClick={() => handleToggleFreeStyle(tag)}
              className="px-2 py-0.5 rounded-md text-[11px] bg-surface text-slate-400 border border-border hover:text-slate-100 hover:border-slate-500 transition-colors"
            >
              + {tag}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
