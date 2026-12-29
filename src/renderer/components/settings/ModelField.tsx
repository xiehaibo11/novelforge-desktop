import { useEffect, useRef, useState } from 'react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { useDesktopApi } from '@renderer/hooks/useDesktopApi';
import { LLM_PROVIDER_PRESETS } from '@shared/constants';
import { isLlmConfigured } from '@shared/llmReady';
import type { AppSettings, ProviderModelList } from '@shared/types';
import { normalizeDraftSettings } from './settingsHelpers';

const MAX_CHIPS = 9;

interface ModelFieldProps {
  readonly wide: boolean;
  readonly draft: AppSettings;
  readonly setDraft: Dispatch<SetStateAction<AppSettings>>;
}

/** 模型名称：名单实时来自厂商；auto 自动跟随最新一代 */
export function ModelField({ wide, draft, setDraft }: ModelFieldProps): ReactElement {
  const { api } = useDesktopApi();
  const preset = draft.llm.providerPreset;
  const meta = LLM_PROVIDER_PRESETS[preset];
  const [list, setList] = useState<ProviderModelList | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef<number>(0);

  async function refresh(): Promise<void> {
    const ticket = ++requestRef.current;
    setLoading(true);
    setError(null);
    const res = await api.listLlmModels(normalizeDraftSettings(draft));
    if (ticket !== requestRef.current) return; // 期间换了来源，旧名单作废
    setLoading(false);
    if (res.ok) setList(res.data);
    else setError(res.error.message);
  }

  // 打开设置页或换来源时取一次；密钥、地址正在输入时不自动发请求，避免把没填完的内容发出去
  useEffect(() => {
    setList(null);
    setError(null);
    setLoading(false);
    if (isLlmConfigured(draft.llm)) void refresh();
    return () => {
      requestRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  const current = draft.llm.model.trim();
  const live = list?.models ?? [];
  const setModel = (model: string, timeoutMs?: number): void =>
    setDraft((prev) => ({ ...prev, llm: { ...prev.llm, model, timeoutMs: Math.max(prev.llm.timeoutMs, timeoutMs ?? 0) } }));
  const chips = [...new Set([...meta.suggestedModels, ...live])].slice(0, MAX_CHIPS);
  const autoLabel = list?.autoModel ? `auto（自动用最新：${list.autoModel}）` : 'auto（自动跟随最新）';
  const isRetired =
    preset !== 'custom' && live.length > 0 && current !== '' && !meta.suggestedModels.includes(current) && !live.includes(current);
  const isSlowTier = preset === 'gemini-oauth' && /-(?:high|xhigh)$/i.test(current);

  return (
    <div className={wide ? 'md:col-span-2' : ''}>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label className="block text-xs font-medium text-slate-300" htmlFor="llm-model">
          模型名称 (Model)
        </label>
        {preset !== 'claude-code' && (
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-accent disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
            {loading ? '正在向厂商查询…' : '获取最新型号'}
          </button>
        )}
      </div>
      <input
        id="llm-model"
        type="text"
        list="llm-model-options"
        value={draft.llm.model}
        onChange={(e) => setModel(e.target.value)}
        placeholder={meta.defaultModel || '输入模型名'}
        className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70"
      />
      <datalist id="llm-model-options">
        {live.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <span className="text-[11px] text-slate-400">快捷选择：</span>
          {chips.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModel(m)}
              className={`px-2 py-0.5 rounded-md text-[11px] font-mono border transition-colors ${
                current === m
                  ? 'bg-accent/15 text-accent border-accent/50 font-semibold'
                  : 'bg-surface text-slate-300 border-border hover:border-slate-500'
              }`}
            >
              {m === 'auto' ? autoLabel : m}
            </button>
          ))}
        </div>
      )}
      {error && <p className="mt-2 text-[11px] text-red-400">{error}</p>}
      {(isRetired || isSlowTier) && (
        <div className="mt-2.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
          <span className="flex-1 min-w-[200px]">
            {isRetired
              ? `厂商最新名单里已经没有 ${current}。写作时会自动换成接替它的型号，建议直接改用 auto，以后厂商更新也不用再管。`
              : `当前选用的是深度思考档位（${current}），写单章 4000 字时每幕可能思考超 90 秒。推荐用 auto（Google 当前默认型号 + 极速档位）。`}
          </span>
          <button
            type="button"
            onClick={() => setModel('auto', 180000)}
            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px] shrink-0 transition-colors"
          >
            改用 auto
          </button>
        </div>
      )}
    </div>
  );
}
