// 跨视图通用挂载生命周期引用 Hook：防止切页或关闭弹窗后异步回调继续 setState。
import { useEffect, useRef, type MutableRefObject } from 'react';

export function useMountedRef(): MutableRefObject<boolean> {
  const isMountedRef = useRef<boolean>(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  return isMountedRef;
}
