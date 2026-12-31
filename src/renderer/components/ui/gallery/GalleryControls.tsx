import type { ReactElement } from 'react';
import { Pencil, Trash2, Wand2 } from 'lucide-react';
import { Badge } from '../Badge';
import { Button } from '../Button';
import type { ButtonProps } from '../Button';
import { IconButton } from '../IconButton';
import { Progress } from '../Progress';
import { Spinner } from '../Spinner';
import { ToggleChip } from '../ToggleChip';
import { cn } from '../cn';
import { FORCED_RING, Row, Section } from './galleryParts';

const TONES = ['cyber', 'accent', 'success', 'warning'] as const;
const BADGE_TONES = ['neutral', 'accent', 'cyber', 'success', 'warning', 'danger'] as const;
const SIZES = ['xs', 'sm', 'md', 'lg'] as const;

function ButtonStates({ label, ...look }: Pick<ButtonProps, 'variant' | 'tone'> & { readonly label: string }): ReactElement {
  return (
    <Row label={label}>
      <Button {...look}>默认</Button>
      <Button {...look}>
        <Wand2 className="w-3.5 h-3.5" />
        带图标
      </Button>
      <Button {...look} disabled>
        禁用
      </Button>
      <Button {...look} disabled>
        <Spinner />
        处理中…
      </Button>
      <Button {...look} className={FORCED_RING}>
        焦点
      </Button>
    </Row>
  );
}

/** 同一组彩色控件放在三种底色上，看字和底的对比 */
function OnBackground({ name, className }: { readonly name: string; readonly className: string }): ReactElement {
  return (
    <div className={cn('rounded-xl border border-border p-3 space-y-2', className)}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
        <span className="font-mono text-[11px] text-slate-500">{name}</span>
        <span className="text-slate-100">正文</span>
        <span className="text-slate-300">次要</span>
        <span className="text-slate-400">说明</span>
        <span className="text-slate-500">提示</span>
        <span className="text-accent-ink">品牌色字</span>
        <span className="text-cyber-ink">辅助色字</span>
        <span className="text-success">成功</span>
        <span className="text-warning">警告</span>
        <span className="text-danger">危险</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button size="xs" variant="primary">主操作</Button>
        <Button size="xs">普通</Button>
        {TONES.map((tone) => (
          <Button key={tone} size="xs" variant="tinted" tone={tone}>
            {tone}
          </Button>
        ))}
        <Button size="xs" variant="danger">删除</Button>
        <Button size="xs" variant="ghost">幽灵</Button>
        <Button size="xs" variant="link">链接</Button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {BADGE_TONES.map((tone) => (
          <Badge key={tone} tone={tone} size="sm">
            {tone}
          </Badge>
        ))}
        <ToggleChip selected={false}>未选</ToggleChip>
        <ToggleChip selected>已选</ToggleChip>
        <ToggleChip selected tone="accent">已选</ToggleChip>
        <IconButton aria-label="编辑">
          <Pencil className="w-3.5 h-3.5" />
        </IconButton>
      </div>
    </div>
  );
}

export function GalleryControls(): ReactElement {
  return (
    <>
      <Section title="Button 按钮">
        <ButtonStates label="primary" variant="primary" />
        <ButtonStates label="secondary" variant="secondary" />
        {TONES.map((tone) => (
          <ButtonStates key={tone} label={`tinted · ${tone}`} variant="tinted" tone={tone} />
        ))}
        <ButtonStates label="ghost" variant="ghost" />
        <ButtonStates label="danger" variant="danger" />
        <ButtonStates label="link" variant="link" />
        <Row label="尺寸 xs–lg">
          {SIZES.map((size) => (
            <Button key={size} size={size} variant="primary">
              主操作 {size}
            </Button>
          ))}
          {SIZES.map((size) => (
            <Button key={size} size={size}>
              普通 {size}
            </Button>
          ))}
        </Row>
      </Section>

      <Section title="IconButton · Badge · ToggleChip · Spinner · Progress">
        <Row label="IconButton">
          <IconButton aria-label="编辑">
            <Pencil className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton aria-label="编辑（小）" size="sm">
            <Pencil className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton aria-label="删除" tone="danger">
            <Trash2 className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton aria-label="禁用" disabled>
            <Trash2 className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton aria-label="焦点" className={FORCED_RING}>
            <Pencil className="w-3.5 h-3.5" />
          </IconButton>
        </Row>
        {(['xs', 'sm', 'md'] as const).map((size) => (
          <Row key={size} label={`Badge ${size}`}>
            {BADGE_TONES.map((tone) => (
              <Badge key={tone} tone={tone} size={size}>
                {tone}
              </Badge>
            ))}
            {BADGE_TONES.map((tone) => (
              <Badge key={tone} tone={tone} size={size} pill>
                圆角
              </Badge>
            ))}
          </Row>
        ))}
        {(['cyber', 'accent'] as const).map((tone) => (
          <Row key={tone} label={`ToggleChip ${tone}`}>
            {SIZES.map((size) => (
              <ToggleChip key={size} tone={tone} size={size} selected={false}>
                未选 {size}
              </ToggleChip>
            ))}
            {SIZES.map((size) => (
              <ToggleChip key={size} tone={tone} size={size} selected>
                已选 {size}
              </ToggleChip>
            ))}
            <ToggleChip tone={tone} selected disabled>
              禁用
            </ToggleChip>
            <ToggleChip tone={tone} selected={false} className={FORCED_RING}>
              焦点
            </ToggleChip>
          </Row>
        ))}
        <Row label="Spinner">
          <Spinner />
          <Spinner className="w-5 h-5 text-cyber-ink" />
          <Spinner className="w-5 h-5 text-accent-ink" />
        </Row>
        <Row label="Progress">
          {(['accent', 'cyber', 'success', 'warning', 'danger'] as const).map((tone, i) => (
            <Progress key={tone} tone={tone} value={20 + i * 20} label={tone} className="w-32" />
          ))}
        </Row>
      </Section>

      <Section title="三种底色上的文字和彩色控件">
        <OnBackground name="bg-canvas" className="bg-canvas" />
        <OnBackground name="bg-surface" className="bg-surface" />
        <OnBackground name="bg-panel" className="bg-panel" />
      </Section>
    </>
  );
}
