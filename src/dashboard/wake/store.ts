import { createPersisted } from '../persist';
import { OFFSETS, defaultWake, validTime } from './plan';
import type { SessionId, WakeSession, WakeSettings } from './plan';

const IDS: SessionId[] = ['s1', 's2', 's3'];

function parse(raw: unknown): WakeSettings | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || !Array.isArray(r.sessions)) return null;
  const base = defaultWake();
  const sessions: WakeSession[] = base.sessions.map((d) => {
    const f = (r.sessions as unknown[]).find((x) => typeof x === 'object' && x !== null && (x as { id?: unknown }).id === d.id) as Record<string, unknown> | undefined;
    if (!f) return d;
    const t = (k: 'analysis' | 'entry' | 'end'): string => (typeof f[k] === 'string' && validTime(f[k] as string) ? (f[k] as string) : d[k]);
    const off = Array.isArray(f.offsets) ? (f.offsets as unknown[]).filter((n): n is number => typeof n === 'number' && OFFSETS.includes(n)) : d.offsets;
    return { id: d.id, name: typeof f.name === 'string' && f.name.trim() !== '' ? f.name.slice(0, 30) : d.name, on: f.on !== false, analysis: t('analysis'), entry: t('entry'), end: t('end'),
      offsets: off, nudge: typeof f.nudge === 'number' && [0, 10, 15, 20, 30].includes(f.nudge) ? f.nudge : d.nudge };
  });
  return { v: 1, on: r.on !== false, weekdaysOnly: r.weekdaysOnly !== false, speak: r.speak !== false, sessions };
}

export const wakeStore = createPersisted<WakeSettings>('yk.wake.v1', defaultWake, parse);
export const useWake = (): WakeSettings => wakeStore.use();
export const setWake = (patch: Partial<Omit<WakeSettings, 'sessions' | 'v'>>): void => wakeStore.set((p) => ({ ...p, ...patch }));
export const setSession = (id: SessionId, patch: Partial<Omit<WakeSession, 'id'>>): void => wakeStore.set((p) => ({ ...p, sessions: p.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
export const resetWake = (): void => wakeStore.set(defaultWake());
export { IDS };
// yk-eof
