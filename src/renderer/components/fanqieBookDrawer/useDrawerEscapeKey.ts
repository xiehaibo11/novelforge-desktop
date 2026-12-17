import { useEffect } from 'react';
import type { ReaderTarget } from './drawerHelpers';

export interface DrawerEscapeKeyOptions {
  readerTarget: ReaderTarget | null;
  handleExitReaderMode: () => void;
  handleCloseDrawer: () => void;
}

/** Esc 键：阅读器模式下退出阅读器，否则关闭抽屉 */
export function useDrawerEscapeKey({ readerTarget, handleExitReaderMode, handleCloseDrawer }: DrawerEscapeKeyOptions): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        if (readerTarget) {
          handleExitReaderMode();
        } else {
          handleCloseDrawer();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleCloseDrawer, handleExitReaderMode, readerTarget]);
}
