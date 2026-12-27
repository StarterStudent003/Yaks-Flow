import { Capacitor } from '@capacitor/core';
import { createPersisted } from './persist';

/** Short vibration patterns. The phone's own vibration motor is used; nothing is recorded. */
export type Buzz = 'key' | 'tap' | 'ok' | 'fail' | 'lock' | 'wake';

interface H { v: 1; on: boolean }
const store = createPersisted<H>('yk.haptic.v1', () => ({ v: 1, on: true }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  return { v: 1, on: (raw as Record<string, unknown>).on !== false };
});
export const useHaptic = (): boolean => store.use().on;
export const setHaptic = (on: boolean): void => { store.set({ v: 1, on }); };

const PATTERN: Record<Buzz, number[]> = { key: [8], tap: [14], ok: [20, 50, 30], fail: [70, 60, 70, 60, 140], lock: [260], wake: [12, 40, 12] };
const sleep = (ms: number): Promise<void> => new Promise((r) => { window.setTimeout(r, ms); });

type Lib = typeof import('@capacitor/haptics');
let lib: Lib | null | undefined;
async function load(): Promise<Lib | null> {
  if (lib !== undefined) return lib;
  try { lib = await import('@capacitor/haptics'); } catch { lib = null; }
  return lib;
}

async function run(k: Buzz): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const m = await load();
    if (m) {
      try {
        const H = m.Haptics;
        if (k === 'key') await H.impact({ style: m.ImpactStyle.Light });
        else if (k === 'tap') await H.impact({ style: m.ImpactStyle.Medium });
        else if (k === 'wake') { await H.impact({ style: m.ImpactStyle.Medium }); await sleep(70); await H.impact({ style: m.ImpactStyle.Light }); }
        else if (k === 'ok') { await H.notification({ type: m.NotificationType.Success }); }
        else if (k === 'fail') { await H.notification({ type: m.NotificationType.Error }); await sleep(140); await H.vibrate({ duration: 200 }); }
        else { await H.vibrate({ duration: 300 }); }
        return;
      } catch { /* fall through to the web vibration */ }
    }
  }
  try { if (typeof navigator.vibrate === 'function') navigator.vibrate(PATTERN[k]); } catch { /* no vibration motor */ }
}

/** Vibrates once, if vibration is switched on. Never throws. */
export function buzz(k: Buzz): void {
  if (!store.get().on) return;
  void run(k).catch(() => undefined);
}
// yk-eof
