import { useRef } from 'react';
import type { PointerEvent as RPointerEvent } from 'react';

type H = (e: RPointerEvent<HTMLElement>) => void;

/** Swipe up or down on an element. A swipe is mostly vertical, at least 44px long, and quick. Taps are never touched. */
export function useSwipe(o: { up?: () => void; down?: () => void; needTop?: boolean }): {
  onPointerDown: H; onPointerMove: H; onPointerUp: H; onPointerCancel: () => void;
} {
  const s = useRef<{ x: number; y: number; t: number; cap: boolean } | null>(null);
  return {
    onPointerDown: (e) => { s.current = { x: e.clientX, y: e.clientY, t: Date.now(), cap: false }; },
    // Only once the finger has really moved is the gesture followed outside the element. A plain tap still reaches its button.
    onPointerMove: (e) => {
      const a = s.current;
      if (!a || a.cap || Math.abs(e.clientY - a.y) < 12) return;
      a.cap = true;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not every browser allows it */ }
    },
    onPointerUp: (e) => {
      const a = s.current; s.current = null;
      if (!a) return;
      const dx = e.clientX - a.x; const dy = e.clientY - a.y;
      if (Date.now() - a.t > 900 || Math.abs(dy) < 44 || Math.abs(dy) < Math.abs(dx) * 1.5) return;
      if (dy < 0) o.up?.();
      else if (!o.needTop || (e.currentTarget as HTMLElement).scrollTop <= 0) o.down?.();
    },
    onPointerCancel: () => { s.current = null; },
  };
}
// yk-eof
