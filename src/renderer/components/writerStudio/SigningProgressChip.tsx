import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { ChapterItem } from '@shared/types';
import { computeSigningProgress, DEFAULT_SIGNING_MODE, isSigningMode, SIGNING_MODES, type SigningMode } from '@shared/signing';
import { chapterMetrics } from '../../app/chapterMetrics';
import { Button } from '../ui/Button';
import { SigningCheckModal } from './SigningCheckModal';

export interface SigningProgressChipProps {
  readonly api: DesktopApi;
  readonly projectId: string;
  readonly chapters: readonly ChapterItem[];
  readonly totalBookWords: number;
  readonly onOpenCreatorPortal?: () => void;
}

// 每本书选的签约模式只影响界面提示，跟拆书笔记一样存本地浏览器存储
const MODE_KEY_PREFIX = 'nf-signing-mode:';

function readMode(projectId: string): SigningMode {
  try {
    const saved = window.localStorage.getItem(`${MODE_KEY_PREFIX}${projectId}`);
    return isSigningMode(saved) ? saved : DEFAULT_SIGNING_MODE;
  } catch {
    return DEFAULT_SIGNING_MODE;
  }
}

/** 顶部签约进度：没到档显示还差多少，到档后提示去体检 */
export function SigningProgressChip({ api, projectId, chapters, totalBookWords, onOpenCreatorPortal }: SigningProgressChipProps): ReactElement {
  const [open, setOpen] = useState<boolean>(false);
  // 体检弹窗挂在这个不占位置的节点下，跟着写作页一起隐藏
  const [modalHost, setModalHost] = useState<HTMLElement | null>(null);
  const [mode, setMode] = useState<SigningMode>(() => readMode(projectId));
  useEffect(() => setMode(readMode(projectId)), [projectId]);

  function changeMode(next: SigningMode): void {
    setMode(next);
    try {
      window.localStorage.setItem(`${MODE_KEY_PREFIX}${projectId}`, next);
    } catch {
      // 存不下只影响下次打开的默认值
    }
  }

  const { thresholds } = SIGNING_MODES[mode];
  const { written } = chapterMetrics(chapters);
  const progress = computeSigningProgress(totalBookWords, written > 0 ? totalBookWords / written : 4000, thresholds);
  const reached = progress.reachedTier > 0;
  const prefix = mode === 'lianzai' ? '签约进度' : mode === 'banlianzai' ? '半连载签约' : '完本签约';
  const label = !reached
    ? `${prefix} ${totalBookWords.toLocaleString()} / ${(thresholds[0] ?? 0).toLocaleString()} · 约差 ${progress.chaptersToNext} 章`
    : `已到 ${(thresholds[progress.reachedTier - 1] ?? 0) / 10000} 万字${mode === 'lianzai' ? '签约档' : ''} · 去体检`;

  return (
    <>
      <Button
        variant={reached ? 'tinted' : 'secondary'}
        tone="success"
        size="xs"
        onClick={() => setOpen(true)}
        title="点开看番茄签约规则（完本 / 半连载 / 连载）并做签约前体检"
        className={`px-2 py-0.5 rounded-full font-mono font-normal tabular-nums whitespace-nowrap ${reached ? '' : 'text-slate-300'}`}
      >
        {label}
      </Button>
      <span ref={setModalHost} className="contents" />
      {open && (
        <SigningCheckModal
          api={api}
          chapters={chapters}
          mode={mode}
          onModeChange={changeMode}
          progress={progress}
          onOpenCreatorPortal={onOpenCreatorPortal}
          onClose={() => setOpen(false)}
          container={modalHost}
        />
      )}
    </>
  );
}
