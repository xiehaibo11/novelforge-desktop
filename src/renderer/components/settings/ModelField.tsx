import { useEffect, useRef, useState } from 'react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { RefreshCw } from 'lucide-react';
import { useDesktopApi } from '@renderer/hooks/useDesktopApi';
import { LLM_PROVIDER_PRESETS } from '@shared/constants';
import { isLlmConfigured } from '@shared/llmReady';
import type { AppSettings, ProviderModelList } from '@shared/types';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Input } from '../ui/Input';
import { Spinner } from '../ui/Spinner';
import { ToggleChip } from '../ui/ToggleChip';
import { cn } from '../ui/cn';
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
    <div className={cn(wide && 'md:col-span-2', 'space-y-3')}>
      <div>
        <Field
          label="主模型名称（写作与策划）"
          id="llm-model"
          aside={
            preset !== 'claude-code' && (
              <Button variant="link" size="xs" onClick={() => void refresh()} disabled={loading} className="gap-1">
                {loading ? <Spinner className="w-3 h-3" /> : <RefreshCw className="w-3 h-3" />}
                {loading ? '正在向厂商查询…' : '获取最新型号'}
              </Button>
            )
          }
        >
          <Input
            type="text"
            list="llm-model-options"
            value={draft.llm.model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={meta.defaultModel || '输入模型名'}
            className="font-mono"
          />
        </Field>
        <datalist id="llm-model-options">
          {live.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
        {visibleChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span className="text-[11px] text-slate-400">快捷选择：</span>
            {visibleChips.map((m) => (
              <ToggleChip
                key={m}
                tone="accent"
                size="sm"
                selected={current === m}
                onClick={() => setModel(m)}
                className="font-mono"
              >
                {m === 'auto' ? autoLabel : m}
              </ToggleChip>
            ))}
            {allChips.length > DEFAULT_CHIPS && (
              <Button
                size="xs"
                aria-expanded={showAllChips}
                onClick={() => setShowAllChips((v) => !v)}
                className="px-2 py-0.5 rounded-md bg-surface/60 text-cyber-ink font-normal"
              >
                {showAllChips ? '收起' : `展开全部 (${allChips.length})`}
              </Button>
            )}
          </div>
        )}
        {error && <p className="mt-2 text-[11px] text-danger">{error}</p>}
        {isRetired && (
          <div className="mt-2.5 p-2.5 rounded-xl bg-warning/10 border border-warning/35 flex flex-wrap items-center justify-between gap-2 text-xs text-warning">
            <span className="flex-1 min-w-[200px]">
              厂商最新名单里已经没有 {current}。写作时会自动换成接替它的型号，建议直接改用 auto，以后厂商更新也不用再管。
            </span>
            <Button variant="primary" size="xs" onClick={() => setModel('auto', 180000)} className="shrink-0">
              改用 auto
            </Button>
          </div>
        )}
        {!isRetired && needsLongerTimeout && (
          <div className="mt-2.5 p-2.5 rounded-xl bg-cyber/10 border border-cyber/30 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
            <span className="flex-1 min-w-[200px]">
              当前选用高思考档位（{current}），写正文更稳；分场/记账/核对会自动降档提速，超时会逐级降一档重试。建议把单次超时设为 240s。
            </span>
            <Button variant="primary" size="xs" onClick={() => setModel(current, 240000)} className="shrink-0">
              超时设为 240s
            </Button>
          </div>
        )}
      </div>

      {/* 可以另选一个模型专门做检测和精修，避免同一个模型自己审自己 */}
      <div className="p-3 rounded-xl bg-panel/60 border border-border/80 space-y-1.5">
        <Field
          label="检测与一键精修专用模型（选填 · 留空则跟随主模型）"
          id="llm-deai-model"
          aside={
            currentDeAi && (
              <Button variant="link" size="xs" onClick={() => setDeAiModel('')} className="font-normal">
                清除（跟随主模型）
              </Button>
            )
          }
        >
          <Input
            type="text"
            size="sm"
            list="llm-model-options"
            value={draft.llm.deAiModel ?? ''}
            onChange={(e) => setDeAiModel(e.target.value)}
            placeholder="留空则与主模型一致；可填同账号另一型号做交叉去 AI 味"
            className="py-2 bg-surface font-mono"
          />
        </Field>
        {deAiChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            <span className="text-[10px] text-slate-400">交叉精修：</span>
            {deAiChips.map((m) => (
              <ToggleChip
                key={m}
                size="xs"
                selected={currentDeAi === m}
                onClick={() => setDeAiModel(m)}
                className="font-mono"
              >
                {m}
              </ToggleChip>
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
