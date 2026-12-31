import { useState } from 'react';
import type { ReactElement } from 'react';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import { Button } from '../Button';
import { ConfirmDialog } from '../ConfirmDialog';
import { Dialog, DialogClose, DialogContent, DialogFooter } from '../Dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../DropdownMenu';
import { Field } from '../Field';
import { Input } from '../Input';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '../Popover';
import { Tooltip } from '../Tooltip';
import { Row, Section } from './galleryParts';

export interface GalleryOverlaysProps {
  /** 截图模式：弹层全部摆开，弹窗画在页面里的框内；'busy' 再加上锁定和执行中 */
  readonly shot: string | null;
}

// 框上加 transform，里面 fixed 定位的遮罩和弹窗就只铺满这个框，不盖住整页
const FRAME_CLASS = 'relative h-64 rounded-xl border border-dashed border-border overflow-hidden [transform:translateZ(0)]';

export function GalleryOverlays({ shot }: GalleryOverlaysProps): ReactElement {
  const pinned = shot !== null;
  const busy = shot === 'busy';
  const [dialogOpen, setDialogOpen] = useState<boolean>(pinned);
  const [confirmOpen, setConfirmOpen] = useState<boolean>(pinned);
  const [dialogFrame, setDialogFrame] = useState<HTMLDivElement | null>(null);
  const [confirmFrame, setConfirmFrame] = useState<HTMLDivElement | null>(null);
  // 截图模式下固定打开；平时不传 open，交给组件自己管
  const forceOpen = pinned ? { open: true } : {};

  return (
    <Section title="Tooltip · Popover · DropdownMenu · Dialog · ConfirmDialog">
      <Row label="弹层" className="items-start gap-12 pb-44">
        <Tooltip content="说明文字：悬停或聚焦时出现" side="bottom" {...forceOpen}>
          <Button>悬停看提示</Button>
        </Tooltip>
        <Tooltip content="禁用的按钮也能出提示" side="bottom">
          <Button disabled>禁用按钮</Button>
        </Tooltip>

        <Popover {...forceOpen}>
          <PopoverTrigger asChild>
            <Button>打开气泡</Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56 space-y-2">
            <p className="text-xs font-semibold text-slate-100">气泡标题</p>
            <p className="text-[11px] text-slate-400 leading-relaxed">放筛选项、小表单这类内容。按 Esc 或点外面关闭。</p>
            <PopoverClose asChild>
              <Button size="xs" variant="tinted">
                知道了
              </Button>
            </PopoverClose>
          </PopoverContent>
        </Popover>

        <Button variant="tinted" onClick={() => setDialogOpen(true)}>
          打开弹窗
        </Button>
        <Button variant="danger" onClick={() => setConfirmOpen(true)}>
          打开二次确认
        </Button>

        <DropdownMenu modal={false} {...forceOpen}>
          <DropdownMenuTrigger asChild>
            <Button>打开菜单</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>这本书</DropdownMenuLabel>
            <DropdownMenuItem>
              <Pencil className="w-3.5 h-3.5" />
              改名
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Copy className="w-3.5 h-3.5" />
              复制一份
            </DropdownMenuItem>
            <DropdownMenuItem disabled>不可用的项</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem tone="danger">
              <Trash2 className="w-3.5 h-3.5" />
              删除
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Row>

      {pinned && (
        <div className="grid grid-cols-2 gap-3">
          <div ref={setDialogFrame} className={FRAME_CLASS} />
          <div ref={setConfirmFrame} className={FRAME_CLASS} />
        </div>
      )}

      <Dialog open={dialogOpen && (!pinned || dialogFrame !== null)} onOpenChange={setDialogOpen}>
        <DialogContent
          title="编辑技能"
          description="弹窗的说明文字。保存时可以锁住，Esc 和点遮罩都关不掉。"
          size="sm"
          locked={busy}
          container={pinned ? dialogFrame : undefined}
        >
          <Field label="技能名称">
            <Input defaultValue="黄金三章" />
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button disabled={busy}>取消</Button>
            </DialogClose>
            <Button variant="primary" disabled={busy}>
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen && (!pinned || confirmFrame !== null)}
        onOpenChange={setConfirmOpen}
        title="删除《示例作品》？"
        description="章节、人物卡和聊天记录会一起删除，无法恢复。"
        confirmLabel="删除"
        tone="danger"
        busy={busy}
        onConfirm={() => setConfirmOpen(false)}
        container={pinned ? confirmFrame : undefined}
      />
    </Section>
  );
}
