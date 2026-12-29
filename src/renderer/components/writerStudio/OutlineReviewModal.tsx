import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { ListChecks, Loader2, RefreshCw, Save, Sparkles, X } from 'lucide-react';
import type { ChapterOutlineRationale } from '@shared/types';
import { chapterTitleBody, isPlaceholderChapterTitle } from '@shared/chapterTitle';
import type { OutlineFields, OutlineProposal, OutlineReviewState } from './useOutlineReview';

export interface OutlineReviewModalProps {
  readonly review: OutlineReviewState;
  readonly busy: boolean;
  readonly requestProposal: () => Promise<OutlineProposal>;
  readonly onConfirm: (fields: OutlineFields, startWriting: boolean) => Promise<void>;
  readonly onClose: () => void;
}

type BeatKey = 'outlineHook' | 'outlineConflict' | 'outlinePayoff';

const BEATS: ReadonlyArray<{ key: BeatKey; why: keyof ChapterOutlineRationale; label: string; selfCheck: string }> = [
  { key: 'outlineHook', why: 'hook', label: '开篇钩子', selfCheck: '开头 300 字里有没有让人想往下翻的事？是不是接上了上一章的结尾？' },
  { key: 'outlineConflict', why: 'conflict', label: '核心冲突', selfCheck: '主角这章想要什么？谁在拦他？压力是不是一步步加码？' },
  { key: 'outlinePayoff', why: 'payoff', label: '章节爽点', selfCheck: '读者憋的那口气这章出了吗？主角拿到了什么具体好处（实力、资源、打脸）？' },
];

function fromChapter(review: OutlineReviewState): OutlineFields {
  const ch = review.chapter;
  return {
    title: review.needsPlan ? '' : chapterTitleBody(ch.title),
    outlineHook: ch.outlineHook,
    outlineConflict: ch.outlineConflict,
    outlinePayoff: ch.outlinePayoff,
    memeLine: ch.memeLine,
  };
}

const keep = (mine: string, theirs: string): string => (mine.trim() ? mine : theirs);

/** 先确认细纲再开写：AI 出方案并讲理由，作者改好、确认后才开始四幕写作 */
export function OutlineReviewModal({ review, busy, requestProposal, onConfirm, onClose }: OutlineReviewModalProps): ReactElement {
  const [fields, setFields] = useState<OutlineFields>(() => fromChapter(review));
  const [rationale, setRationale] = useState<ChapterOutlineRationale | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const aliveRef = useRef<boolean>(true);

  async function plan(keepMine: boolean): Promise<void> {
    setLoading(true);
    setMessage(null);
    try {
      const p = await requestProposal();
      if (!aliveRef.current) return;
      // 首次规划保留作者已经填的细纲；「换一版」整套替换
      setFields((prev) =>
        keepMine
          ? {
              title: chapterTitleBody(p.fields.title),
              outlineHook: keep(prev.outlineHook, p.fields.outlineHook),
              outlineConflict: keep(prev.outlineConflict, p.fields.outlineConflict),
              outlinePayoff: keep(prev.outlinePayoff, p.fields.outlinePayoff),
              memeLine: keep(prev.memeLine, p.fields.memeLine),
            }
          : { ...p.fields, title: chapterTitleBody(p.fields.title) },
      );
      setRationale(p.rationale);
      if (p.note) setMessage({ tone: 'info', text: p.note });
    } catch (err: unknown) {
      if (aliveRef.current) setMessage({ tone: 'error', text: `规划失败：${err instanceof Error ? err.message : '未知错误'}，可以点「换一版」重试或自己填写` });
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }

  useEffect(() => {
    aliveRef.current = true;
    if (review.needsPlan) void plan(true);
    return () => {
      aliveRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review.chapter.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  async function submit(startWriting: boolean): Promise<void> {
    setSaving(true);
    try {
      await onConfirm(fields, startWriting);
    } finally {
      if (aliveRef.current) setSaving(false);
    }
  }

  const titleOk = fields.title.trim().length > 0 && !isPlaceholderChapterTitle(fields.title);
  const beatsOk = BEATS.some((b) => fields[b.key].trim().length > 0);
  const canSave = titleOk && beatsOk && !loading && !saving;
  const inputCls = 'w-full rounded-lg bg-canvas border border-border px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyber/60';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div role="dialog" aria-modal="true" aria-label="确认本章细纲" className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-surface p-5 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
              <ListChecks className="w-4 h-4 text-accent" />
              先确认第 {review.chapter.chapterNo} 章细纲，再开写
            </h2>
            <p className="text-xs text-slate-400 mt-1">AI 只出方案，你来拍板。细纲决定这章写什么，花一分钟看一遍、改一改，比写完 4000 字再返工省事得多。</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="关闭" className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-panel disabled:opacity-40">
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading && (
          <div className="flex items-center gap-2 rounded-lg border border-cyber/30 bg-cyber/10 px-3 py-2 text-xs text-cyber">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            正在根据前两章剧情、角色卡和记忆账本规划本章…
          </div>
        )}
        {message && <p className={`text-xs ${message.tone === 'error' ? 'text-red-400' : 'text-amber-300'}`}>{message.text}</p>}

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300">章节标题</label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400 font-mono shrink-0">第{review.chapter.chapterNo}章：</span>
            <input value={fields.title} onChange={(e) => setFields({ ...fields, title: e.target.value })} placeholder="8–16 字，点出本章看点" className={inputCls} />
          </div>
          {rationale?.title && <p className="text-xs text-cyber">AI 的思路：{rationale.title}</p>}
          <p className="text-[11px] text-slate-500">自己检查：只看标题，读者知道这章大概有什么看点吗？和细纲写的事对得上吗？</p>
        </div>

        {BEATS.map((b) => (
          <div key={b.key} className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">{b.label}</label>
            <textarea rows={2} value={fields[b.key]} onChange={(e) => setFields({ ...fields, [b.key]: e.target.value })} className={`${inputCls} resize-y leading-relaxed`} />
            {rationale?.[b.why] && <p className="text-xs text-cyber">AI 的思路：{rationale[b.why]}</p>}
            <p className="text-[11px] text-slate-500">自己检查：{b.selfCheck}</p>
          </div>
        ))}

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300">本章金句（可选）</label>
          <input value={fields.memeLine} onChange={(e) => setFields({ ...fields, memeLine: e.target.value })} className={inputCls} />
          <p className="text-[11px] text-slate-500">自己检查：这句话像不像这个人物会说的？读者会不会想截图？</p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button type="button" onClick={() => void plan(false)} disabled={loading || saving} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm bg-panel hover:bg-canvas text-slate-200 border border-border disabled:opacity-45">
            <RefreshCw className="w-4 h-4" />
            换一版
          </button>
          <button type="button" onClick={() => void submit(false)} disabled={!canSave} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm bg-panel hover:bg-canvas text-slate-200 border border-border disabled:opacity-45">
            <Save className="w-4 h-4" />
            只保存细纲
          </button>
          <button type="button" onClick={() => void submit(true)} disabled={!canSave || busy} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-accent hover:bg-orange-500 text-white disabled:opacity-45">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            确认细纲，开始四幕写作
          </button>
        </div>
      </div>
    </div>
  );
}
