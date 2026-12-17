import { useEffect, useState } from 'react';
import { createPersisted } from './persist';

export type ThemePref = 'light' | 'dark' | 'system';

export interface Prefs {
  theme: ThemePref;
  density: 'comfortable' | 'compact';
  motion: 'full' | 'reduced';
  bubble: boolean;
  alertSetup: boolean;
  alertSession: boolean;
  alertRisk: boolean;
  alertActions: boolean;
  alertForum: boolean;
  amoled: boolean;
  liquid: boolean;
  sound: boolean;
  volume: number;
  soundTheme: 'classic' | 'soft' | 'crisp';
}

export const DEFAULT_PREFS: Prefs = {
  theme: 'light', density: 'comfortable', motion: 'full', bubble: true,
  alertSetup: true, alertSession: true, alertRisk: true,
  alertActions: true, alertForum: true, amoled: false, liquid: true, sound: true, volume: 70, soundTheme: 'classic',
};

const pick = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);

const store = createPersisted<Prefs>('yk.prefs.v1', () => ({ ...DEFAULT_PREFS }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  return {
    theme: pick(r.theme, ['light', 'dark', 'system'] as const, DEFAULT_PREFS.theme),
    density: pick(r.density, ['comfortable', 'compact'] as const, DEFAULT_PREFS.density),
    motion: pick(r.motion, ['full', 'reduced'] as const, DEFAULT_PREFS.motion),
    bubble: bool(r.bubble, DEFAULT_PREFS.bubble),
    alertSetup: bool(r.alertSetup, DEFAULT_PREFS.alertSetup),
    alertSession: bool(r.alertSession, DEFAULT_PREFS.alertSession),
    alertRisk: bool(r.alertRisk, DEFAULT_PREFS.alertRisk),
    alertActions: bool(r.alertActions, DEFAULT_PREFS.alertActions),
    alertForum: bool(r.alertForum, DEFAULT_PREFS.alertForum),
    amoled: bool(r.amoled, DEFAULT_PREFS.amoled),
    liquid: bool(r.liquid, DEFAULT_PREFS.liquid),
    sound: bool(r.sound, DEFAULT_PREFS.sound),
    volume: typeof r.volume === 'number' && Number.isFinite(r.volume) ? Math.max(0, Math.min(100, Math.round(r.volume))) : DEFAULT_PREFS.volume,
    soundTheme: pick(r.soundTheme, ['classic', 'soft', 'crisp'] as const, DEFAULT_PREFS.soundTheme),
  };
});

export const usePrefs = store.use;
export const getPrefs = store.get;
export function setPrefs(patch: Partial<Prefs>): void { store.set((p) => ({ ...p, ...patch })); }
export function resetPrefs(): void { store.set({ ...DEFAULT_PREFS }); }

/** The theme actually shown: "system" follows the device. */
export function useResolvedTheme(pref: ThemePref): 'light' | 'dark' {
  const q = '(prefers-color-scheme: dark)';
  const [sysDark, setSysDark] = useState<boolean>(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setSysDark(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return pref === 'system' ? (sysDark ? 'dark' : 'light') : pref;
}
// yk-eof
