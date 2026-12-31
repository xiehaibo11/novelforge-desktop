import { createContext, useContext } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { cn, FOCUS_RING } from './cn';

type TabsVariant = 'pills' | 'segmented';

const TabsVariantContext = createContext<TabsVariant>('pills');

export interface TabsProps<T extends string> {
  readonly value: T;
  readonly onValueChange: (value: T) => void;
  readonly className?: string;
  readonly children: ReactNode;
}

/** 标签页。方向键在标签间移动；只渲染当前标签的内容 */
export function Tabs<T extends string>({ value, onValueChange, className, children }: TabsProps<T>): ReactElement {
  return (
    // 取值只会来自下面的 TabsTrigger，类型由调用处的 T 保证
    <TabsPrimitive.Root value={value} onValueChange={(next) => onValueChange(next as T)} className={className}>
      {children}
    </TabsPrimitive.Root>
  );
}

export interface TabsListProps {
  /** pills：一排独立的胶囊；segmented：装在一个槽里的分段 */
  readonly variant?: TabsVariant;
  readonly 'aria-label'?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function TabsList({ variant = 'pills', className, children, ...rest }: TabsListProps): ReactElement {
  return (
    <TabsVariantContext.Provider value={variant}>
      <TabsPrimitive.List
        className={cn(
          'inline-flex items-center',
          variant === 'pills' ? 'gap-2' : 'p-0.5 rounded-xl bg-panel border border-border',
          className,
        )}
        {...rest}
      >
        {children}
      </TabsPrimitive.List>
    </TabsVariantContext.Provider>
  );
}

const TRIGGER_CLASS: Record<TabsVariant, string> = {
  // 选中是品牌色实底
  pills:
    'px-3.5 py-1.5 rounded-xl border border-border bg-panel data-[state=active]:bg-accent data-[state=active]:border-accent data-[state=active]:text-white data-[state=active]:shadow-sm',
  // 选中是浮起的白底
  segmented:
    'px-3 py-1.5 rounded-lg data-[state=active]:bg-surface data-[state=active]:text-accent-ink data-[state=active]:shadow-sm',
};

export interface TabsTriggerProps {
  readonly value: string;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

export function TabsTrigger({ className, ...rest }: TabsTriggerProps): ReactElement {
  const variant = useContext(TabsVariantContext);
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'text-xs font-semibold text-slate-400 transition-colors data-[state=inactive]:hover:text-slate-100 disabled:opacity-50',
        TRIGGER_CLASS[variant],
        FOCUS_RING,
        className,
      )}
      {...rest}
    />
  );
}

export interface TabsContentProps {
  readonly value: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function TabsContent({ className, ...rest }: TabsContentProps): ReactElement {
  // 内容区本身能被 Tab 键选中，所以也要有焦点环
  return <TabsPrimitive.Content className={cn('rounded-lg', FOCUS_RING, className)} {...rest} />;
}
