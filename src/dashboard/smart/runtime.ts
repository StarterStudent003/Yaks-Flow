import { useEffect, useSyncExternalStore } from 'react';
import { FlipDetector, ShakeDetector } from './sensors/detect';
import { Native, hasNative, isNative } from './core/native';
import type { SmartSettings } from './core/store';
import { engage, release, revealAll, usePrivacy } from './privacy/engine';

export type SensorStatus = 'off' | 'starting' | 'running' | 'no-data' | 'denied' | 'unsupported' | 'needs-update';
let sensor: SensorStatus = 'off';
const subs = new Set<() => void>();
const setSensor = (s: SensorStatus): void => { if (sensor !== s) { sensor = s; subs.forEach((f) => f()); } };
const sub = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useSensorStatus = (): SensorStatus => useSyncExternalStore(sub, () => sensor, () => sensor);

type MotionPermission = { requestPermission?: () => Promise<'granted' | 'denied'> };
/** Called from a tap on the switch. Android browsers need no permission; browsers that do ask here, once. */
export async function ensureMotionPermission(): Promise<'granted' | 'denied'> {
  if (isNative()) return 'granted';
  const D = (typeof DeviceMotionEvent !== 'undefined' ? DeviceMotionEvent : null) as unknown as MotionPermission | null;
  if (D && typeof D.requestPermission === 'function') {
    try { return (await D.requestPermission()) === 'granted' ? 'granted' : 'denied'; } catch { return 'denied'; }
  }
  return 'granted';
}

const buzz = (): void => { try { navigator.vibrate?.(60); } catch { /* not supported */ } };

/** Starts the motion source only while a motion feature is on and the app is on screen. Nothing is stored. */
export function useMotionPrivacy(s: SmartSettings): void {
  const need = s.flipPrivacy || s.shakePrivacy;
  const flipOn = s.flipPrivacy;
  const shakeOn = s.shakePrivacy;
  const holdMs = s.flipSeconds * 1000;
  const strength = s.shakeStrength;

  useEffect(() => {
    if (!need) { setSensor('off'); release('flip'); return; }
    let stopped = false;
    let visible = document.visibilityState === 'visible';
    let cleanup: (() => void) | null = null;
    let noData = 0;

    const begin = async (): Promise<void> => {
      if (stopped || !visible || cleanup) return;
      const flip = new FlipDetector(holdMs);
      const shake = new ShakeDetector(strength);
      let got = false;
      let last = 0;
      const feed = (x: number, y: number, z: number): void => {
        const t = performance.now();
        if (t - last < 40) return;
        last = t;
        if (!got) { got = true; window.clearTimeout(noData); }
        setSensor('running');
        if (flipOn) {
          const r = flip.push({ x, y, z, t });
          if (r === 'down') { engage('flip'); buzz(); } else if (r === 'up') release('flip');
        }
        if (shakeOn && shake.push({ x, y, z, t })) { engage('shake'); buzz(); }
      };
      setSensor('starting');
      noData = window.setTimeout(() => { if (!got) setSensor('no-data'); }, 4000);

      if (isNative()) {
        if (!hasNative()) { window.clearTimeout(noData); setSensor('needs-update'); return; }
        try {
          const r = await Native.startMotion({ hz: 25 });
          if (!r.available) { window.clearTimeout(noData); setSensor('unsupported'); return; }
          const h = await Native.addListener('motion', (m) => feed(m.x, m.y, m.z));
          const dead = stopped || !visible;
          cleanup = () => { void h.remove(); void Native.stopMotion().catch(() => undefined); };
          if (dead) { cleanup(); cleanup = null; }
        } catch { window.clearTimeout(noData); setSensor('needs-update'); }
        return;
      }
      if (typeof DeviceMotionEvent === 'undefined') { window.clearTimeout(noData); setSensor('unsupported'); return; }
      const on = (e: DeviceMotionEvent): void => {
        const a = e.accelerationIncludingGravity;
        if (a && typeof a.x === 'number' && typeof a.y === 'number' && typeof a.z === 'number') feed(a.x, a.y, a.z);
      };
      window.addEventListener('devicemotion', on);
      cleanup = () => window.removeEventListener('devicemotion', on);
    };
    const end = (): void => { window.clearTimeout(noData); if (cleanup) { cleanup(); cleanup = null; } };
    const onVis = (): void => {
      visible = document.visibilityState === 'visible';
      if (visible) void begin(); else { end(); release('flip'); }
    };
    document.addEventListener('visibilitychange', onVis);
    void begin();
    return () => { stopped = true; document.removeEventListener('visibilitychange', onVis); end(); release('flip'); };
  }, [need, flipOn, shakeOn, holdMs, strength]);
}

/** Privacy after a quiet spell. It only hides the screen; it does not sign anyone out. */
export function useIdlePrivacy(s: SmartSettings): void {
  const on = s.idlePrivacy;
  const ms = s.idleMinutes * 60000;
  const { active } = usePrivacy();
  useEffect(() => {
    if (!on || active) return;
    let timer = window.setTimeout(() => engage('idle'), ms);
    const bump = (): void => { window.clearTimeout(timer); timer = window.setTimeout(() => engage('idle'), ms); };
    const ev = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;
    ev.forEach((e) => window.addEventListener(e, bump, { passive: true, capture: true }));
    return () => { window.clearTimeout(timer); ev.forEach((e) => window.removeEventListener(e, bump, { capture: true })); };
  }, [on, ms, active]);
}

/** Blocks screenshots and hides the app in the recent-apps list (Android app only). */
export function useSecureScreen(s: SmartSettings): void {
  const { active } = usePrivacy();
  const want = s.protectPreview || active;
  useEffect(() => {
    if (!hasNative()) return;
    void Native.setSecure({ enabled: want }).catch(() => undefined);
  }, [want]);
}

export { revealAll };
// yk-eof
