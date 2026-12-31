import { useState } from 'react';
import { CalendarClock, QrCode, ShieldCheck } from 'lucide-react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { PublishSubTab } from './types';
import { cn } from '../ui/cn';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Field } from '../ui/Field';
import { Input, inputVariants } from '../ui/Input';
import { Spinner } from '../ui/Spinner';

export interface ScheduleGateBarProps {
  readonly chaptersPerDay: number;
  readonly setChaptersPerDay: Dispatch<SetStateAction<number>>;
  readonly scheduleStartDate: string;
  readonly setScheduleStartDate: Dispatch<SetStateAction<string>>;
  readonly slotTime1: string;
  readonly setSlotTime1: Dispatch<SetStateAction<string>>;
  readonly slotTime2: string;
  readonly setSlotTime2: Dispatch<SetStateAction<string>>;
  readonly defaultVolumeName: string;
  readonly setDefaultVolumeName: Dispatch<SetStateAction<string>>;
  /** 未发布章节里已经有排期时间：再排一次会覆盖，先弹窗确认 */
  readonly hasSchedule: boolean;
  readonly savingSchedule: boolean;
  readonly checkingQuality: boolean;
  readonly handleAutoSchedule: () => Promise<void>;
  readonly handleRunQualityCheck: () => Promise<void>;
  readonly setSubTab: Dispatch<SetStateAction<PublishSubTab>>;
}

export function ScheduleGateBar({
  chaptersPerDay,
  setChaptersPerDay,
  scheduleStartDate,
  setScheduleStartDate,
  slotTime1,
  setSlotTime1,
  slotTime2,
  setSlotTime2,
  defaultVolumeName,
  setDefaultVolumeName,
  hasSchedule,
  savingSchedule,
  checkingQuality,
  handleAutoSchedule,
  handleRunQualityCheck,
  setSubTab,
}: ScheduleGateBarProps): ReactElement {
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  return (
    <div className="p-4 rounded-2xl bg-surface border border-border space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-semibold text-slate-100">长篇连载自动排期器</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="tinted" tone="cyber" size="sm" onClick={() => void handleRunQualityCheck()} disabled={checkingQuality}>
            {checkingQuality ? <Spinner /> : <ShieldCheck className="w-3.5 h-3.5" />}
            发布前质检（字数 + AI味）
          </Button>
          <Button variant="tinted" tone="accent" size="sm" onClick={() => setSubTab('portal')}>
            <QrCode className="w-3.5 h-3.5" />
            去 8 大网文平台扫码登录发书 →
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs items-end">
        <Field label="默认卷名">
          <Input size="sm" value={defaultVolumeName} onChange={(e) => setDefaultVolumeName(e.target.value)} />
        </Field>
        <Field label="起更日期">
          <Input
            size="sm"
            type="date"
            value={scheduleStartDate}
            onChange={(e) => setScheduleStartDate(e.target.value)}
            className="font-mono"
          />
        </Field>
        <Field label="连载节奏" id="schedule-chapters-per-day">
          <select
            id="schedule-chapters-per-day"
            value={chaptersPerDay}
            onChange={(e) => setChaptersPerDay(Number(e.target.value))}
            className={cn(inputVariants({ size: 'sm' }), 'w-full')}
          >
            <option value={1}>日更 1 章（4000字/天）</option>
            <option value={2}>日更 2 章（8000字/天）</option>
            <option value={0}>隔日 1 章（稳健存稿）</option>
          </select>
        </Field>
        <Field label="首更时刻">
          <Input size="sm" type="time" value={slotTime1} onChange={(e) => setSlotTime1(e.target.value)} className="font-mono" />
        </Field>
        <Field label="次更时刻（双更用）">
          <Input
            size="sm"
            type="time"
            value={slotTime2}
            disabled={chaptersPerDay !== 2}
            onChange={(e) => setSlotTime2(e.target.value)}
            className="font-mono"
          />
        </Field>
        <Button
          variant="primary"
          size="md"
          className="w-full"
          onClick={() => (hasSchedule ? setConfirmOpen(true) : void handleAutoSchedule())}
          disabled={savingSchedule}
        >
          {savingSchedule ? <Spinner /> : <CalendarClock className="w-3.5 h-3.5" />}
          一键排满连载日历
        </Button>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="覆盖已排好的连载日历？"
        description="未发布的章节已有排期时间。再排一次会按新的起更日期和节奏覆盖，原来的排期找不回来。"
        confirmLabel="覆盖排期"
        tone="danger"
        busy={savingSchedule}
        onConfirm={() => {
          setConfirmOpen(false);
          void handleAutoSchedule();
        }}
      />
    </div>
  );
}
