import { createPersisted } from '../persist';

export interface ChartPrefs {
  bg: string;            // 'auto' or #rrggbb
  grid: 'auto' | 'off' | 'soft' | 'strong';
  volume: boolean;
  details: boolean;
  calendar: boolean;
  hotlist: boolean;
  rsi: boolean;
  macd: boolean;
  bands: boolean;
  tz: string;
  own: boolean;          // let the chart's own symbol box work
}
export const DEFAULT_CHART: ChartPrefs = { bg: 'auto', grid: 'auto', volume: false, details: false, calendar: false, hotlist: false, rsi: false, macd: false, bands: false, tz: 'Etc/UTC', own: false };
export const TIMEZONES: { v: string; l: string }[] = [
  { v: 'Etc/UTC', l: 'UTC' }, { v: 'Africa/Lagos', l: 'Lagos' }, { v: 'Europe/London', l: 'London' },
  { v: 'America/New_York', l: 'New York' }, { v: 'Asia/Tokyo', l: 'Tokyo' }, { v: 'Asia/Dubai', l: 'Dubai' },
];
export const BACKGROUNDS: { v: string; l: string }[] = [
  { v: 'auto', l: 'Match app' }, { v: '#FFFFFF', l: 'White' }, { v: '#F3F1F8', l: 'Soft silver' }, { v: '#17171D', l: 'Charcoal' },
  { v: '#0D0D13', l: 'Midnight' }, { v: '#000000', l: 'Black' }, { v: '#0B1426', l: 'Navy' }, { v: '#150F22', l: 'Deep purple' }, { v: '#1A0E12', l: 'Deep crimson' },
];
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const store = createPersisted<ChartPrefs>('yk.chart.v1', () => ({ ...DEFAULT_CHART }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  return {
    bg: typeof r.bg === 'string' && (r.bg === 'auto' || /^#[0-9a-fA-F]{6}$/.test(r.bg)) ? r.bg : 'auto',
    grid: r.grid === 'off' || r.grid === 'soft' || r.grid === 'strong' ? r.grid : 'auto',
    volume: bool(r.volume, false), details: bool(r.details, false), calendar: bool(r.calendar, false), hotlist: bool(r.hotlist, false),
    rsi: bool(r.rsi, false), macd: bool(r.macd, false), bands: bool(r.bands, false),
    tz: TIMEZONES.some((t) => t.v === r.tz) ? (r.tz as string) : 'Etc/UTC',
    own: bool(r.own, false),
  };
});
export const useChartPrefs = store.use;
export const setChartPrefs = (patch: Partial<ChartPrefs>): void => store.set((p) => ({ ...p, ...patch }));
export const resetChartPrefs = (): void => store.set({ ...DEFAULT_CHART });

/** Is a #rrggbb colour dark? Used to pick the matching light or dark chart theme. */
export function isDark(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.5;
}
// yk-eof
