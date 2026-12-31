import type { ReactElement } from 'react';
import { FileText, FileUp, ScanSearch } from 'lucide-react';
import type { ChapterItem } from '@shared/types';
import { Button } from '../ui/Button';
import { inputVariants } from '../ui/Input';
import { Spinner } from '../ui/Spinner';
import { cn } from '../ui/cn';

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
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">一键去 AI 味 & 小说检测实验室</h1>
        <p className="text-sm text-slate-400 mt-1">
          AI 逐句找出像 AI 写的地方，只改点名的段落，再和原文比一遍，没变好的自动留用原文。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {chapters.length > 0 && (
          <select
            value={linkedChapterId ?? ''}
            onChange={(e) => handleLoadChapter(e.target.value)}
            aria-label="载入指定章节"
            className={cn(inputVariants({ size: 'sm' }), 'w-auto max-w-[240px] py-2 font-medium text-slate-200')}
          >
            <option value="">关联章节（载入/写回）…</option>
            {chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                第{ch.chapterNo}章 · {ch.title.replace(/^第\d+章[：:\s]*/, '')}
              </option>
            ))}
          </select>
        )}
        <Button
          variant="tinted"
          onClick={() => void handleScanEntireBook()}
          disabled={chapters.length === 0}
          title="AI 逐章检测有正文的章节，分数会存到章节上；中途可以停"
          className="py-2"
        >
          {scanningBook ? <Spinner /> : <ScanSearch className="w-3.5 h-3.5" />}
          {scanningBook ? '停止体检' : '全书章节 AI 体检'}
        </Button>
        <Button onClick={handleLoadProjectDraft} className="py-2">
          <FileText className="w-3.5 h-3.5 text-accent-ink" />
          载入项目草稿
        </Button>
        <Button onClick={() => void handleImportTxt()} disabled={importingTxt} className="py-2">
          {importingTxt ? <Spinner className="text-cyber-ink" /> : <FileUp className="w-3.5 h-3.5 text-cyber-ink" />}
          导入 TXT
        </Button>
      </div>
    </div>
  );
}
