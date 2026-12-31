import type { Dispatch, SetStateAction } from 'react';
import type { ReactElement } from 'react';
import type { AppSettings, CliAuthProvider } from '@shared/types';
import { Field } from '../ui/Field';
import { Input } from '../ui/Input';
import { ToggleChip } from '../ui/ToggleChip';
import { cn } from '../ui/cn';

export interface LlmTuningFieldsProps {
  readonly cliProvider: CliAuthProvider | null;
  readonly draft: AppSettings;
  readonly setDraft: Dispatch<SetStateAction<AppSettings>>;
}

const TIMEOUT_PRESETS = [
  { label: '60s', value: 60000 },
  { label: '90s 推荐', value: 90000 },
  { label: '180s 长文', value: 180000 },
  { label: '300s 推理', value: 300000 },
] as const;

const BOX = 'p-3.5 rounded-xl bg-panel/70 border border-border space-y-2';

export function LlmTuningFields({ cliProvider, draft, setDraft }: LlmTuningFieldsProps): ReactElement {
  const patchLlm = (patch: Partial<AppSettings['llm']>): void =>
    setDraft((prev) => ({ ...prev, llm: { ...prev.llm, ...patch } }));

  return (
    <>
      {/* 采样温度：只对走 API 的来源有意义 */}
      {!cliProvider && (
        <Field
          id="llm-temp"
          label="采样温度 (Temperature)"
          aside={
            <span className="text-xs font-mono tabular-nums font-bold text-cyber-ink">
              {draft.llm.temperature.toFixed(2)}
            </span>
          }
          hint="网文脑洞与玩梗建议 0.70–0.90；严谨拆书建议 0.30–0.50"
          className={BOX}
        >
          <input
            id="llm-temp"
            type="range"
            min={0}
            max={1.5}
            step={0.05}
            value={draft.llm.temperature}
            onChange={(e) => patchLlm({ temperature: Number(e.target.value) })}
            className="w-full studio-slider studio-slider-cyber"
          />
        </Field>
      )}

      <Field
        id="llm-timeout"
        label="单次请求超时 (ms)"
        aside={
          <div className="flex flex-wrap items-center gap-1">
            {TIMEOUT_PRESETS.map((opt) => (
              <ToggleChip
                key={opt.value}
                size="xs"
                selected={draft.llm.timeoutMs === opt.value}
                onClick={() => patchLlm({ timeoutMs: opt.value })}
              >
                {opt.label}
              </ToggleChip>
            ))}
          </div>
        }
        hint="融书蓝图、长章续写与深度去 AI 味自动保障至少 150–180 秒窗口，并自动继承系统代理；超时会直接报错，不会拿模板内容顶替"
        className={cn(BOX, cliProvider && 'md:col-span-2')}
      >
        <Input
          type="number"
          size="sm"
          min={3000}
          max={300000}
          step={1000}
          value={draft.llm.timeoutMs}
          onChange={(e) => patchLlm({ timeoutMs: Number(e.target.value) })}
          className="bg-surface text-sm font-mono tabular-nums"
        />
      </Field>
    </>
  );
}
