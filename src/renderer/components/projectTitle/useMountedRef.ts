import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

export function useMountedRef(): RefObject<boolean> {
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  return isMountedRef;
}
