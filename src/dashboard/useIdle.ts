import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * True after `ms` without interaction. While idle, only an explicit wake()
 * (tapping the bubble) or scrolling brings it back.
 */
export function useIdle(ms: number, paused: boolean) {
  const [idle, setIdle] = useState<boolean>(false);
  const timer = useRef<number>(0);
  const idleRef = useRef<boolean>(false);

  const arm = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      idleRef.current = true;
      setIdle(true);
    }, ms);
  }, [ms]);

  const wake = useCallback(() => {
    idleRef.current = false;
    setIdle(false);
    arm();
  }, [arm]);

  useEffect(() => {
    if (paused) {
      window.clearTimeout(timer.current);
      idleRef.current = false;
      setIdle(false);
      return;
    }
    arm();
    const touch = () => { if (!idleRef.current) arm(); };
    const scroll = () => { if (idleRef.current) wake(); else arm(); };
    const events = ['pointerdown', 'keydown', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      window.clearTimeout(timer.current);
      events.forEach((e) => window.removeEventListener(e, touch));
      window.removeEventListener('scroll', scroll);
    };
  }, [paused, arm, wake]);

  return { idle, wake };
}
// yk-eof
