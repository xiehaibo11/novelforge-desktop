import { createContext, useContext, useId } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { cn } from './cn';

interface FieldIds {
  readonly id: string;
  readonly hintId: string | undefined;
}

const FieldContext = createContext<FieldIds | null>(null);

/** 给 Field 里的输入控件用：拿到 label 指向的 id 和说明文字的 id */
export function useFieldControl(ownId?: string): { readonly id: string | undefined; readonly 'aria-describedby': string | undefined } {
  const field = useContext(FieldContext);
  return { id: ownId ?? field?.id, 'aria-describedby': field?.hintId };
}

export interface FieldProps {
  readonly label: ReactNode;
  /** 标签同一行右侧的内容，如「刷新」按钮或当前数值 */
  readonly aside?: ReactNode;
  /** 输入框下方的说明 */
  readonly hint?: ReactNode;
  /** 需要固定 id 时才给，不给自动生成 */
  readonly id?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

/** 标签 + 输入控件 + 说明。里面的 Input / Textarea 会自动和标签连上，点标签就聚焦 */
export function Field({ label, aside, hint, id, className, children }: FieldProps): ReactElement {
  const autoId = useId();
  const controlId = id ?? autoId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const labelEl = (
    <label htmlFor={controlId} className="block text-xs font-medium text-slate-300">
      {label}
    </label>
  );
  return (
    <FieldContext.Provider value={{ id: controlId, hintId }}>
      <div className={cn('space-y-1.5', className)}>
        {aside ? <div className="flex flex-wrap items-center justify-between gap-2">{labelEl}{aside}</div> : labelEl}
        {children}
        {hint && (
          <p id={hintId} className="text-[11px] text-slate-400">
            {hint}
          </p>
        )}
      </div>
    </FieldContext.Provider>
  );
}
