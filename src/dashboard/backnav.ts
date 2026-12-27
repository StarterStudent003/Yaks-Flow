import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';

/** What the phone's Back button should do. A pure rule, so it can be tested on its own. */
export type BackAct = 'close-sheet' | 'back' | 'overview' | 'exit';

export function decideBack(depth: number, path: string, sheetOpen: boolean): BackAct {
  if (sheetOpen) return 'close-sheet';
  if (depth > 0) return 'back';
  const p = path.replace(/\/+$/, '');
  return p === '/dashboard' ? 'exit' : 'overview';
}

/**
 * Back button inside the dashboard:
 *  1. an open menu closes first,
 *  2. otherwise go to the page you were on before,
 *  3. if there is none (you opened the app straight on a section), go to Overview,
 *  4. only on Overview does Back leave the app.
 */
export function useBackNav(sheetOpen: boolean, closeSheet: () => void): void {
  const nav = useNavigate();
  const loc = useLocation();
  const type = useNavigationType();
  const depth = useRef(0);
  const first = useRef(true);
  const live = useRef({ sheetOpen, closeSheet, path: loc.pathname });
  live.current = { sheetOpen, closeSheet, path: loc.pathname };

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (type === 'PUSH') depth.current += 1;
    else if (type === 'POP') depth.current = Math.max(0, depth.current - 1);
  }, [loc.key, type]);

  useEffect(() => {
    let handle: { remove: () => Promise<void> } | null = null;
    let gone = false;
    const exit = (): void => {
      window.dispatchEvent(new Event('yk:exit'));
      if (Capacitor.isNativePlatform()) void import('@capacitor/app').then((m) => m.App.exitApp());
    };
    const onBack = (): void => {
      const l = live.current;
      const act = decideBack(depth.current, l.path, l.sheetOpen);
      if (act === 'close-sheet') l.closeSheet();
      else if (act === 'back') nav(-1);
      else if (act === 'overview') nav('/dashboard', { replace: true });
      else exit();
    };
    window.addEventListener('yk:hardware-back', onBack);
    if (Capacitor.isNativePlatform()) {
      void import('@capacitor/app').then((m) => m.App.addListener('backButton', onBack)).then((h) => {
        if (gone) void h.remove(); else handle = h;
      });
    }
    return () => { gone = true; window.removeEventListener('yk:hardware-back', onBack); if (handle) void handle.remove(); };
  }, [nav]);
}
// yk-eof
