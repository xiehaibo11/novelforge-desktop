import { CalendarClock, Loader2, QrCode, ShieldCheck } from 'lucide-react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { PublishSubTab } from './types';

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
  savingSchedule,
  checkingQuality,
  handleAutoSchedule,
  handleRunQualityCheck,
  setSubTab,
}: ScheduleGateBarProps): ReactElement {
  return (
    <div className="p-4 rounded-2xl bg-surface border border-border space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-semibold text-slate-100">长篇连载自动排期器</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRunQualityCheck()}
            disabled={checkingQuality}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
          >
            {checkingQuality ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            发布前质检（字数 + AI味）
          </button>
          <button
            type="button"
            onClick={() => setSubTab('portal')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent/15 hover:bg-accent/25 text-accent border border-accent/40 transition-colors"
          >
            <QrCode className="w-3.5 h-3.5" />
            去 8 大网文平台扫码登录发书 →
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs items-end">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">默认卷名</label>
          <input
            type="text"
            value={defaultVolumeName}
            onChange={(e) => setDefaultVolumeName(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-slate-100"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">起更日期</label>
          <input
            type="date"
            value={scheduleStartDate}
            onChange={(e) => setScheduleStartDate(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-slate-100 font-mono"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">连载节奏</label>
          <select
            value={chaptersPerDay}
            onChange={(e) => setChaptersPerDay(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-slate-100"
          >
            <option value={1}>日更 1 章（4000字/天）</option>
            <option value={2}>日更 2 章（8000字/天）</option>
            <option value={0}>隔日 1 章（稳健存稿）</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">首更时刻</label>
          <input
            type="time"
            value={slotTime1}
            onChange={(e) => setSlotTime1(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-slate-100 font-mono"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">次更时刻（双更用）</label>
          <input
            type="time"
            value={slotTime2}
            disabled={chaptersPerDay !== 2}
            onChange={(e) => setSlotTime2(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-slate-100 font-mono disabled:opacity-40"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleAutoSchedule()}
          disabled={savingSchedule}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-50"
        >
          {savingSchedule ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <CalendarClock className="w-3.5 h-3.5" />
          )}
          一键排满连载日历
        </button>
      </div>
    </div>
  );
}
