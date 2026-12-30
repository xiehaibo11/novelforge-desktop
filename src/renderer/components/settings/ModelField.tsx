import { useEffect, useRef, useState } from 'react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { useDesktopApi } from '@renderer/hooks/useDesktopApi';
import { LLM_PROVIDER_PRESETS } from '@shared/constants';
import { isLlmConfigured } from '@shared/llmReady';
import type { AppSettings, ProviderModelList } from '@shared/types';
import { normalizeDraftSettings } from './settingsHelpers';

const DEFAULT_CHIPS = 10;

interface ModelFieldProps {
  readonly wide: boolean;
  readonly draft: AppSettings;
  readonly setDraft: Dispatch<SetStateAction<AppSettings>>;
}

/** 模型名称：名单实时来自厂商；auto 自动跟随最新一代；支持单独指定去 AI 味/精修模型 */
export function ModelField({ wide, draft, setDraft }: ModelFieldProps): ReactElement {
  const { api } = useDesktopApi();
  const preset = draft.llm.providerPreset;
  const meta = LLM_PROVIDER_PRESETS[preset];
  const [list, setList] = useState<ProviderModelList | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showAllChips, setShowAllChips] = useState<boolean>(false);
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
    setShowAllChips(false);
    if (isLlmConfigured(draft.llm)) void refresh();
    return () => {
      requestRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  const current = draft.llm.model.trim();
  const currentDeAi = (draft.llm.deAiModel ?? '').trim();
  const live = list?.models ?? [];
  const setModel = (model: string, timeoutMs?: number): void =>
    setDraft((prev) => ({
      ...prev,
      llm: { ...prev.llm, model, timeoutMs: Math.max(prev.llm.timeoutMs, timeoutMs ?? 0) },
    }));
  const setDeAiModel = (deAiModel: string): void =>
    setDraft((prev) => {
      const trimmed = deAiModel.trim();
      const { deAiModel: _old, ...rest } = prev.llm;
      return { ...prev, llm: trimmed ? { ...rest, deAiModel } : rest };
    });

  const allChips = [...new Set([...meta.suggestedModels, ...live])];
  const visibleChips = showAllChips ? allChips : allChips.slice(0, DEFAULT_CHIPS);
  const autoLabel = list?.autoModel ? `auto（自动用最新：${list.autoModel}）` : 'auto（自动跟随最新）';
  const isRetired =
    preset !== 'custom' && live.length > 0 && current !== '' && !meta.suggestedModels.includes(current) && !live.includes(current);
  const isHighTier = preset === 'gemini-oauth' && /-(?:high|xhigh)$/i.test(current);
  const needsLongerTimeout = isHighTier && draft.llm.timeoutMs < 240000;
  const deAiChips = live.filter((m) => m !== current).slice(0, showAllChips ? live.length : 8);

  return (
    <div className={`${wide ? 'md:col-span-2' : ''} space-y-3`}>
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label className="block text-xs font-medium text-slate-300" htmlFor="llm-model">
            主模型名称（写作与策划）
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
        {visibleChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span className="text-[11px] text-slate-400">快捷选择：</span>
            {visibleChips.map((m) => (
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
            {allChips.length > DEFAULT_CHIPS && (
              <button
                type="button"
                onClick={() => setShowAllChips((v) => !v)}
                className="px-2 py-0.5 rounded-md text-[11px] text-cyber hover:text-accent border border-border bg-surface/60"
              >
                {showAllChips ? '收起' : `展开全部 (${allChips.length})`}
              </button>
            )}
          </div>
        )}
        {error && <p className="mt-2 text-[11px] text-red-400">{error}</p>}
        {isRetired && (
          <div className="mt-2.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
            <span className="flex-1 min-w-[200px]">
              厂商最新名单里已经没有 {current}。写作时会自动换成接替它的型号，建议直接改用 auto，以后厂商更新也不用再管。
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
        {!isRetired && needsLongerTimeout && (
          <div className="mt-2.5 p-2.5 rounded-xl bg-cyber/10 border border-cyber/30 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
            <span className="flex-1 min-w-[200px]">
              当前选用高思考档位（{current}），写正文更稳；分场/记账/核对会自动降档提速，超时会逐级降一档重试。建议把单次超时设为 240s。
            </span>
            <button
              type="button"
              onClick={() => setModel(current, 240000)}
              className="px-2.5 py-1 rounded-lg bg-cyber hover:opacity-90 text-slate-950 font-semibold text-[11px] shrink-0 transition-opacity"
            >
              超时设为 240s
            </button>
          </div>
        )}
      </div>

      {/* Optional dedicated De-AI / Polish model (breaks same-model self-review blind spot) */}
      <div className="p-3 rounded-xl bg-panel/60 border border-border/80 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-medium text-slate-300" htmlFor="llm-deai-model">
            检测与一键精修专用模型（选填 · 留空则跟随主模型）
          </label>
          {currentDeAi && (
            <button
              type="button"
              onClick={() => setDeAiModel('')}
              className="text-[11px] text-slate-400 hover:text-accent"
            >
              清除（跟随主模型）
            </button>
          )}
        </div>
        <input
          id="llm-deai-model"
          type="text"
          list="llm-model-options"
          value={draft.llm.deAiModel ?? ''}
          onChange={(e) => setDeAiModel(e.target.value)}
          placeholder="留空则与主模型一致；可填同账号另一型号做交叉去 AI 味"
          className="w-full px-3 py-2 rounded-lg bg-surface border border-border text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70"
        />
        {deAiChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            <span className="text-[10px] text-slate-400">交叉精修：</span>
            {deAiChips.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDeAiModel(m)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                  currentDeAi === m
                    ? 'bg-cyber/15 text-cyber border-cyber/50 font-semibold'
                    : 'bg-surface/80 text-slate-400 border-border hover:text-slate-200 hover:border-slate-500'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        )}
        <p className="text-[10px] text-slate-400 leading-relaxed">
          用 Google 模型写正文时，可在这里指定另一系列或同账号内的 Claude 模型专门负责 AI 味检测与发布中心「一键精修」，打破同模型自审盲区。
        </p>
      </div>
    </div>
  );
}
