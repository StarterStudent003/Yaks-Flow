import { createPersisted } from '../persist';

export type PatternId = 'standard' | 'persistent' | 'maximum';
export const PATTERNS: Record<PatternId, { label: string; offsets: number[]; note: string }> = {
  standard: { label: 'Standard', offsets: [60, 15, 5, 0], note: '1 hour, 15, 5 minutes and at the news' },
  persistent: { label: 'Persistent', offsets: [120, 60, 30, 15, 10, 5, 3, 2, 1, 0], note: '2 hours, 1 hour, then 30, 15, 10, 5, 3, 2, 1 minutes and at the news' },
  maximum: { label: 'Maximum', offsets: [180, 120, 60, 45, 30, 20, 15, 10, 7, 5, 4, 3, 2, 1, 0], note: 'From 3 hours before, closer and closer, every minute at the end' },
};

export interface NewsSettings {
  alarms: boolean;
  high: boolean;
  medium: boolean;
  low: boolean;
  pattern: PatternId;
  mine: boolean;
  quiet: boolean;
  overrides: Record<string, boolean>;
}
export const DEFAULT_NEWS: NewsSettings = { alarms: false, high: true, medium: false, low: false, pattern: 'persistent', mine: true, quiet: false, overrides: {} };

const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const store = createPersisted<NewsSettings>('yk.news.v1', () => ({ ...DEFAULT_NEWS, overrides: {} }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const ov: Record<string, boolean> = {};
  if (typeof r.overrides === 'object' && r.overrides !== null) {
    for (const [k, v] of Object.entries(r.overrides as Record<string, unknown>)) if (typeof v === 'boolean' && k.length < 40) ov[k] = v;
  }
  const keys = Object.keys(ov);
  if (keys.length > 400) for (const k of keys.slice(0, keys.length - 400)) delete ov[k];
  const p = r.pattern;
  return {
    alarms: bool(r.alarms, DEFAULT_NEWS.alarms), high: bool(r.high, DEFAULT_NEWS.high), medium: bool(r.medium, DEFAULT_NEWS.medium), low: bool(r.low, DEFAULT_NEWS.low),
    pattern: p === 'standard' || p === 'persistent' || p === 'maximum' ? p : DEFAULT_NEWS.pattern,
    mine: bool(r.mine, DEFAULT_NEWS.mine), quiet: bool(r.quiet, DEFAULT_NEWS.quiet), overrides: ov,
  };
});

export const useNewsSettings = store.use;
export const getNewsSettings = store.get;
export function setNews(patch: Partial<NewsSettings>): void { store.set((s) => ({ ...s, ...patch })); }
export function setOverride(id: string, v: boolean | null): void {
  store.set((s) => { const o = { ...s.overrides }; if (v === null) delete o[id]; else o[id] = v; return { ...s, overrides: o }; });
}
// yk-eof
