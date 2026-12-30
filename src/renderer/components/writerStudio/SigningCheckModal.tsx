import { useEffect, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Stamp, X, XCircle } from 'lucide-react';
import type { DesktopApi } from '@shared/ipc';
import type { ChapterItem } from '@shared/types';
import { checkSigningBasics, SIGNING_MODES, type SigningCheckItem, type SigningMode, type SigningProgress } from '@shared/signing';

export interface SigningCheckModalProps {
  readonly api: DesktopApi;
  readonly chapters: readonly ChapterItem[];
  readonly mode: SigningMode;
  readonly onModeChange: (mode: SigningMode) => void;
  readonly progress: SigningProgress;
  readonly onOpenCreatorPortal?: () => void;
  readonly onClose: () => void;
}

type AiCheckState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | { readonly status: 'done'; readonly item: SigningCheckItem };

const STATUS_ICON = {
  pass: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />,
  warn: <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />,
  fail: <XCircle className="w-4 h-4 text-red-400 shrink-0" />,
} as const;

const WANBEN_RULES: readonly string[] = [
  '据 2026 年 10 月的报道，Lv.0 / Lv.1 作者此后新建的书只能走完本签约：整本写完再申请，之前建的书不受影响。',
  '条件：故事写到结局；字数到所属品类要求的 15 万或 30 万字（按品类定，不能自选，以作家后台为准）；封面和书名都不能是默认的。',
  '可以边写边上传，申请前写完就行；签约前作品不对读者展示，也没有稿费。',
  '同一本书一共只有 3 次申请机会；审核通过后 7 天内要签完合同；每天只能新建 1 本书。',
  '平台在严查滥用 AI 批量生成的低质内容（拒签、限流、下架），AI 只能辅助，情节和取舍要你自己把关。',
];

const BANLIANZAI_RULES: readonly string[] = [
  '2026 年 12 月 4 日起开放，各等级作者都能用，只限部分品类；建书时选定，之后不能改，以作家后台为准。',
  '条件：写到 30 万字就能申请，不用写到结局，签约后可以一直连载；封面和书名都不能是默认的。',
  '签约前作品不对读者展示；申请签约后已交的正文会锁定，前后矛盾要在申请之前改完。',
  '同一本书一共只有 3 次申请机会。',
  '平台在严查滥用 AI 批量生成的低质内容（拒签、限流、下架），AI 只能辅助，情节和取舍要你自己把关。',
];

const LIANZAI_RULES: readonly string[] = [
  '只适用于 Lv.0 / Lv.1 以外的作者，或 2026 年 10 月之前建的书。',
  '实名认证后，已发布字数到 2 万 / 5 万 / 8 万字各有 1 次申请机会，作家后台「作品管理」会自动出现「申请签约」按钮。',
  '评估没通过要改稿并写到下一档才能再申请；3 次都失败这本书就不能签了，别一到 2 万字就急着交。',
  '流程：安全审核 1–3 个工作日 → 编辑评估 1–5 个工作日 → 站内信通知 → 21 天内签合同。',
  '编辑看：题材、节奏、人设、开篇、代入感、主线，以及有没有低俗、语句不通、故事性弱、侵权。签约后写到 8 万字可开启推荐。',
];

/** 签约前体检：基础检查本地即时算，AI 味看章节上存的 AI 检测分 */
export function SigningCheckModal({ api, chapters, mode, onModeChange, progress, onOpenCreatorPortal, onClose }: SigningCheckModalProps): ReactElement {
  const basics = useMemo(() => checkSigningBasics(chapters, progress.totalWords, mode), [chapters, progress.totalWords, mode]);
  const thresholds = SIGNING_MODES[mode].thresholds;
  const rules = mode === 'lianzai' ? LIANZAI_RULES : mode === 'banlianzai' ? BANLIANZAI_RULES : WANBEN_RULES;
  const [aiCheck, setAiCheck] = useState<AiCheckState>({ status: 'loading' });
  const [retryTick, setRetryTick] = useState<number>(0);

  useEffect(() => {
    let alive = true;
    setAiCheck({ status: 'loading' });
    api
      .checkPublishQuality([])
      .then((res) => {
        if (!alive) return;
        if (!res.ok) {
          setAiCheck({ status: 'error', message: res.error.message });
          return;
        }
        const flagged = res.data.filter((r) => r.issues.some((i) => i.startsWith('AI 味')));
        const untested = res.data.filter((r) => r.wordCount > 0 && r.aiScore === undefined).length;
        setAiCheck({
          status: 'done',
          item: {
            id: 'ai',
            label: 'AI 味不超标',
            status: flagged.length === 0 && untested === 0 ? 'pass' : 'warn',
            detail:
              flagged.length === 0
                ? untested === 0
                  ? '每章 AI 味评分都在发布中心设定的阈值内'
                  : `还有 ${untested} 章没检测，去「去AI味与检测」点「全书章节 AI 体检」`
                : `${flagged.slice(0, 6).map((r) => `第${r.chapterNo}章（${r.aiScore}分）`).join('、')} 偏高，建议先用「去AI味精修」`,
          },
        });
      })
      .catch((err: unknown) => {
        if (alive) setAiCheck({ status: 'error', message: err instanceof Error ? err.message : 'AI 味检测异常' });
      });
    return () => {
      alive = false;
    };
  }, [api, chapters, retryTick]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const items = aiCheck.status === 'done' ? [...basics, aiCheck.item] : basics;
  const hasFail = items.some((i) => i.status === 'fail');
  const verdict =
    progress.reachedTier === 0
      ? `还没到 ${(thresholds[0] ?? 0) / 10000} 万字，还差 ${progress.remaining.toLocaleString()} 字（约 ${progress.chaptersToNext} 章）；先把每章写扎实，到了再来体检。`
      : hasFail
        ? '还有必须处理的问题（红色），改完再申请，别浪费签约机会。'
        : mode === 'lianzai'
          ? '基础体检通过。开篇 1–3 章建议各跑一次「主编审稿」，再去作家后台申请（以后台显示的「申请签约」按钮为准）。'
          : `基础体检通过。确认${mode === 'banlianzai' ? '' : '结局写完、'}封面书名已换，开篇几章各跑一次「主编审稿」，再去作家后台申请（一本书只有 3 次机会）。`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="签约前体检"
        className="w-full max-w-xl max-h-[86vh] overflow-y-auto rounded-2xl border border-border bg-surface p-5 space-y-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
            <Stamp className="w-4 h-4 text-accent" />
            签约前体检（番茄长篇）
          </h2>
          <button type="button" onClick={onClose} aria-label="关闭" className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-panel">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(SIGNING_MODES) as SigningMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onModeChange(m)}
              aria-pressed={m === mode}
              className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                m === mode ? 'bg-accent/20 text-accent border-accent/50' : 'bg-panel text-slate-300 border-border hover:bg-canvas'
              }`}
            >
              {SIGNING_MODES[m].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {thresholds.map((t, idx) => (
            <span
              key={t}
              className={`px-2.5 py-1 rounded-full text-xs font-mono tabular-nums border ${
                idx < progress.reachedTier ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' : 'bg-panel text-slate-400 border-border'
              }`}
            >
              {idx < progress.reachedTier ? '✓ ' : ''}
              {t / 10000} 万字档
            </span>
          ))}
          <span className="ml-auto text-xs text-slate-400 font-mono tabular-nums">本地 {progress.totalWords.toLocaleString()} 字</span>
        </div>

        <ul className="space-y-1.5 rounded-xl border border-border bg-panel/60 p-3 text-xs leading-relaxed text-slate-300 list-disc pl-6">
          {rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>

        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="flex items-start gap-2.5 rounded-lg border border-border bg-canvas/40 px-3 py-2">
              {STATUS_ICON[item.status]}
              <div className="min-w-0">
                <div className="text-sm text-slate-100">{item.label}</div>
                <div className="text-xs text-slate-400 mt-0.5">{item.detail}</div>
              </div>
            </div>
          ))}
          {aiCheck.status === 'loading' && (
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              正在检测各章 AI 味…
            </div>
          )}
          {aiCheck.status === 'error' && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-amber-300">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                AI 味检测没跑成：{aiCheck.message}
              </span>
              <button
                type="button"
                onClick={() => setRetryTick((t) => t + 1)}
                className="px-2 py-0.5 rounded bg-panel hover:bg-canvas text-slate-200 border border-border shrink-0"
              >
                重试检测
              </button>
            </div>
          )}
        </div>

        <p className={`text-sm ${hasFail || progress.reachedTier === 0 ? 'text-amber-300' : 'text-emerald-300'}`}>{verdict}</p>
        <p className="text-[11px] text-slate-500">
          体检按已保存的章节计算；平台按已发布、已过审的字数判定，软件不能替你提交签约，申请和填合同要本人在作家后台操作。
        </p>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-lg text-sm bg-panel hover:bg-canvas text-slate-200 border border-border">
            关闭
          </button>
          {onOpenCreatorPortal && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCreatorPortal();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-accent hover:bg-orange-500 text-white"
            >
              <ExternalLink className="w-4 h-4" />
              打开番茄作家后台
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
