import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { AppSession } from './useAppSession';

export interface MenuDismissController {
  readonly headerMenusRef: RefObject<HTMLDivElement | null>;
}

export function useMenuDismiss(session: AppSession): MenuDismissController {
  const headerMenusRef = useRef<HTMLDivElement | null>(null);
  const { projectMenuOpen, setProjectMenuOpen, themeMenuOpen, setThemeMenuOpen } = session;
  useEffect(() => {
    if (!projectMenuOpen && !themeMenuOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent): void => {
      if (
        headerMenusRef.current &&
        event.target instanceof Node &&
        !headerMenusRef.current.contains(event.target)
      ) {
        setProjectMenuOpen(false);
        setThemeMenuOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setProjectMenuOpen(false);
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [projectMenuOpen, themeMenuOpen]);
  return { headerMenusRef };
}
