import type { ReactElement } from 'react';
import { FileText, FileUp, Loader2, ScanSearch } from 'lucide-react';
import type { ChapterItem } from '@shared/types';

export interface DeAiLabHeaderProps {
  readonly chapters: ChapterItem[];
  readonly linkedChapterId: string | null;
  readonly scanningBook: boolean;
  readonly importingTxt: boolean;
  readonly handleLoadChapter: (chapterId: string) => void;
  readonly handleScanEntireBook: () => Promise<void>;
  readonly handleLoadProjectDraft: () => void;
  readonly handleImportTxt: () => Promise<void>;
}

export function DeAiLabHeader({
  chapters,
  linkedChapterId,
  scanningBook,
  importingTxt,
  handleLoadChapter,
  handleScanEntireBook,
  handleLoadProjectDraft,
  handleImportTxt,
}: DeAiLabHeaderProps): ReactElement {
  return (
    <>
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            一键去 AI 味 & 小说检测实验室
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            六维网文特征量化检测、逐句热力图定位套话与说教，一键分档改写并呈现红绿 Diff 对照。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {chapters.length > 0 && (
            <select
              value={linkedChapterId ?? ''}
              onChange={(e) => handleLoadChapter(e.target.value)}
              aria-label="载入指定章节"
              className="px-3 py-2 rounded-lg text-xs font-medium bg-panel text-slate-200 border border-border focus:outline-none focus:border-cyber/70 max-w-[240px]"
            >
              <option value="">关联章节（载入/写回）…</option>
              {chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  第{ch.chapterNo}章 · {ch.title.replace(/^第\d+章[：:\s]*/, '')}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => void handleScanEntireBook()}
            disabled={scanningBook || chapters.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
          >
            {scanningBook ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ScanSearch className="w-3.5 h-3.5" />
            )}
            全书章节 AI 体检
          </button>
          <button
            type="button"
            onClick={handleLoadProjectDraft}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-panel/80 text-slate-200 border border-border transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-accent" />
            载入项目草稿
          </button>
          <button
            type="button"
            onClick={() => void handleImportTxt()}
            disabled={importingTxt}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-panel/80 text-slate-200 border border-border transition-colors disabled:opacity-50"
          >
            {importingTxt ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyber" />
            ) : (
              <FileUp className="w-3.5 h-3.5 text-cyber" />
            )}
            导入 TXT
          </button>
        </div>
      </div>
    </>
  );
}
