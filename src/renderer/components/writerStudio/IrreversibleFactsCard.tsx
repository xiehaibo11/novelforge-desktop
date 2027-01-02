import { Plus, ShieldAlert, X } from 'lucide-react';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Input } from '../ui/Input';
import { isEnterKey } from '@renderer/components/ui/keyboard';

export interface IrreversibleFactsCardProps {
  readonly facts: readonly string[];
  readonly disabled: boolean;
  readonly onChange: (next: string[]) => void;
}

/** 不可逆铁账可视化卡片：作者随时可核查、删除误抽条目或手动增补（防幽灵设定污染后文） */
export function IrreversibleFactsCard({
  facts,
  disabled,
  onChange,
}: IrreversibleFactsCardProps): ReactElement {
  const [draft, setDraft] = useState<string>('');

  function handleAdd(): void {
    const trimmed = draft.trim().slice(0, 100);
    if (!trimmed) return;
    if (!facts.includes(trimmed)) {
      onChange([...facts, trimmed].slice(-60));
    }
    setDraft('');
  }

  return (
    <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2">
      <div className="flex items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-danger">
          <ShieldAlert className="w-3 h-3" />
          不可逆铁账 ({facts.length})
        </span>
        <span className="text-[10px] text-slate-500">已结大事 / 已耗尽道具 / 永久伤残</span>
      </div>
      <div className="flex gap-1.5">
        <Input
          size="xs"
          disabled={disabled}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (isEnterKey(e)) {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder="如：第31章大考已考完、某反派右臂垂废…"
          className="flex-1 min-w-0 w-auto px-2 text-xs bg-surface"
        />
        <Button
          variant="tinted"
          tone="warning"
          size="xs"
          disabled={disabled}
          onClick={handleAdd}
          aria-label="添加不可逆铁账"
          title="添加不可逆铁账"
          className="px-2"
        >
          <Plus className="w-3.5 h-3.5" />
        </Button>
      </div>
      {facts.length === 0 ? (
        <p className="text-[11px] text-slate-500">
          同步账本后自动沉淀已考完大事、已耗尽道具或角色永久伤残，发现 AI 记错可直接点叉删除。
        </p>
      ) : (
        <ul className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
          {facts.map((fact, idx) => (
            <li
              key={`${fact}-${idx}`}
              className="flex items-start justify-between gap-1.5 text-[11px] text-slate-300 bg-surface/80 border border-border rounded-lg px-2 py-1.5"
            >
              <span className="leading-relaxed">{fact}</span>
              <IconButton
                size="sm"
                tone="danger"
                disabled={disabled}
                onClick={() => onChange(facts.filter((_, i) => i !== idx))}
                aria-label="移除这条不可逆铁账"
                className="p-0 rounded text-slate-500 shrink-0 mt-0.5"
              >
                <X className="w-3 h-3" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
