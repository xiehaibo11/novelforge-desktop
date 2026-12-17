import type { Dispatch, SetStateAction } from 'react';
import type { ReactElement } from 'react';
import type { AppSettings, CliAuthProvider } from '@shared/types';

export interface LlmTuningFieldsProps {
  readonly cliProvider: CliAuthProvider | null;
  readonly draft: AppSettings;
  readonly setDraft: Dispatch<SetStateAction<AppSettings>>;
}

export function LlmTuningFields({ cliProvider, draft, setDraft }: LlmTuningFieldsProps): ReactElement {
  return (
    <>
                {/* Temperature Slider (applicable to API providers) */}
                {!cliProvider && (
                  <div className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-2">
                    <div className="flex items-center justify-between">
                      <label htmlFor="llm-temp" className="text-xs font-medium text-slate-300">
                        采样温度 (Temperature)
                      </label>
                      <span className="text-xs font-mono tabular-nums font-bold text-cyber">
                        {draft.llm.temperature.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="llm-temp"
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={draft.llm.temperature}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          llm: { ...prev.llm, temperature: Number(e.target.value) },
                        }))
                      }
                      className="w-full studio-slider studio-slider-cyber"
                    />
                    <p className="text-[11px] text-slate-400">
                      网文脑洞与玩梗建议 0.70–0.90；严谨拆书建议 0.30–0.50
                    </p>
                  </div>
                )}

                {/* Timeout */}
                <div
                  className={`p-3.5 rounded-xl bg-panel/70 border border-border space-y-2 ${
                    cliProvider ? 'md:col-span-2' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="llm-timeout" className="block text-xs font-medium text-slate-300">
                      单次请求超时 (ms)
                    </label>
                    <div className="flex flex-wrap items-center gap-1">
                      {[
                        { label: '60s', value: 60000 },
                        { label: '90s 推荐', value: 90000 },
                        { label: '180s 长文', value: 180000 },
                        { label: '300s 推理', value: 300000 },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              llm: { ...prev.llm, timeoutMs: opt.value },
                            }))
                          }
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium border transition-colors ${
                            draft.llm.timeoutMs === opt.value
                              ? 'bg-cyber/15 text-cyber border-cyber/45'
                              : 'bg-surface/80 text-slate-400 border-border hover:text-slate-200 hover:border-cyber/35'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    id="llm-timeout"
                    type="number"
                    min={3000}
                    max={300000}
                    step={1000}
                    value={draft.llm.timeoutMs}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        llm: { ...prev.llm, timeoutMs: Number(e.target.value) },
                      }))
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-cyber/70"
                  />
                  <p className="text-[11px] text-slate-400">
                    融书蓝图、长章续写与深度去 AI 味自动保障至少 150–180 秒窗口，并自动继承系统代理；超时后优雅回退本地引擎
                  </p>
                </div>
    </>
  );
}
