import { MASK, masked } from '../smart/privacy/mask';
import { pipsBetween } from '../setup/calc';
import { toKey } from '../setup/dates';
import { sessionOf } from '../market/sessions';
import type { Trade } from './types';

/** Parses "-12.50" or "30" into minor units. Returns null for anything else. */
export function parseSigned(v: string): number | null {
  const t = v.trim().replace(/,/g, '');
  if (!/^-?[0-9]*\.?[0-9]{0,2}$/.test(t) || t === '' || t === '-' || t === '.' || t === '-.') return null;
  const n = Math.round(Number(t) * 100);
  return Number.isFinite(n) ? n : null;
}
export function plainSigned(minor: number): string {
  const s = minor < 0 ? '-' : '';
  const a = Math.abs(minor);
  return s + Math.floor(a / 100) + '.' + String(a % 100).padStart(2, '0');
}
export function fmtSigned(minor: number, cur: string, plus = true): string {
  if (masked()) return MASK;
  const s = minor < 0 ? '-' : plus && minor > 0 ? '+' : '';
  const a = Math.abs(minor);
  return s + Math.floor(a / 100).toLocaleString('en-US') + '.' + String(a % 100).padStart(2, '0') + ' ' + cur;
}

export const closedAtKey = (t: Trade): string => (t.closedAt ? toKey(new Date(t.closedAt)) : '');
export const openedAtKey = (t: Trade): string => toKey(new Date(t.openedAt));
export const isClosed = (t: Trade): boolean => t.status === 'closed' && t.closedAt !== '';
export const outcome = (t: Trade): 'win' | 'loss' | 'even' => (t.pnl > 0 ? 'win' : t.pnl < 0 ? 'loss' : 'even');

/** Result in multiples of the money risked, or null when no risk was recorded. */
export function rMultiple(t: Trade): number | null {
  return isClosed(t) && t.risk > 0 ? Math.round((t.pnl / t.risk) * 100) / 100 : null;
}

/** Pips gained (positive) or lost (negative) from the entry and exit prices. */
export function pipsOf(t: Trade): number | null {
  const e = Number(t.entry.replace(',', '.')); const x = Number(t.exit.replace(',', '.'));
  if (!t.entry.trim() || !t.exit.trim() || !Number.isFinite(e) || !Number.isFinite(x)) return null;
  const p = pipsBetween(e, x, t.pair);
  const up = x > e;
  return (t.direction === 'buy' ? up : !up) ? p : -p;
}

export interface Stats {
  count: number; wins: number; losses: number; even: number;
  winRate: number | null; net: number; grossProfit: number; grossLoss: number;
  profitFactor: number | null; avgWin: number | null; avgLoss: number | null; expectancy: number | null;
  avgR: number | null; best: number | null; worst: number | null;
  maxDrawdown: number; maxWinStreak: number; maxLossStreak: number;
  series: { date: string; value: number }[];
}

const byClose = (a: Trade, b: Trade): number => a.closedAt.localeCompare(b.closedAt) || a.createdAt.localeCompare(b.createdAt);

/** Every number here comes only from the closed trades passed in. One currency at a time. */
export function stats(all: Trade[]): Stats {
  const ts = all.filter(isClosed).sort(byClose);
  let wins = 0; let losses = 0; let even = 0; let gp = 0; let gl = 0; let net = 0;
  let peak = 0; let dd = 0; let ws = 0; let ls = 0; let mws = 0; let mls = 0;
  const rs: number[] = [];
  const series: { date: string; value: number }[] = [];
  for (const t of ts) {
    net += t.pnl;
    if (t.pnl > 0) { wins++; gp += t.pnl; ws++; ls = 0; } else if (t.pnl < 0) { losses++; gl += -t.pnl; ls++; ws = 0; } else { even++; ws = 0; ls = 0; }
    mws = Math.max(mws, ws); mls = Math.max(mls, ls);
    peak = Math.max(peak, net); dd = Math.max(dd, peak - net);
    const r = rMultiple(t); if (r !== null) rs.push(r);
    series.push({ date: closedAtKey(t), value: net });
  }
  const decided = wins + losses;
  return {
    count: ts.length, wins, losses, even,
    winRate: decided > 0 ? wins / decided : null, net, grossProfit: gp, grossLoss: gl,
    profitFactor: gl > 0 ? Math.round((gp / gl) * 100) / 100 : null,
    avgWin: wins > 0 ? Math.round(gp / wins) : null, avgLoss: losses > 0 ? Math.round(-gl / losses) : null,
    expectancy: ts.length > 0 ? Math.round(net / ts.length) : null,
    avgR: rs.length > 0 ? Math.round((rs.reduce((a, b) => a + b, 0) / rs.length) * 100) / 100 : null,
    best: ts.length ? Math.max(...ts.map((t) => t.pnl)) : null, worst: ts.length ? Math.min(...ts.map((t) => t.pnl)) : null,
    maxDrawdown: dd, maxWinStreak: mws, maxLossStreak: mls, series,
  };
}

export function groupBy(ts: Trade[], key: (t: Trade) => string): { key: string; s: Stats }[] {
  const m = new Map<string, Trade[]>();
  ts.filter(isClosed).forEach((t) => { const k = key(t); m.set(k, [...(m.get(k) ?? []), t]); });
  return Array.from(m.entries()).map(([k, v]) => ({ key: k, s: stats(v) })).sort((a, b) => b.s.net - a.s.net);
}

export const sessionKey = (t: Trade): string => sessionOf(new Date(t.openedAt));
export const weekdayKey = (t: Trade): string => new Date(t.closedAt || t.openedAt).toLocaleDateString('en-US', { weekday: 'long' });
export const monthKey = (t: Trade): string => closedAtKey(t).slice(0, 7);

/** The currency with the most closed trades, so a mixed journal still opens on useful numbers. */
export function mainCurrency(ts: Trade[]): string {
  const c = new Map<string, number>();
  ts.filter(isClosed).forEach((t) => c.set(t.currency, (c.get(t.currency) ?? 0) + 1));
  return Array.from(c.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}
export function currenciesOf(ts: Trade[]): string[] {
  return Array.from(new Set(ts.filter(isClosed).map((t) => t.currency))).sort();
}

export function csvTrades(ts: Trade[], q: (s: string) => string): string {
  const head = ['Opened', 'Closed', 'Pair', 'Side', 'Timeframe', 'Strategy', 'Entry', 'Exit', 'Stop', 'Target', 'Lots', 'Result', 'Currency', 'R', 'Notes', 'Lesson'].map(q).join(',');
  const rows = ts.map((t) => [t.openedAt.slice(0, 16).replace('T', ' '), t.closedAt.slice(0, 16).replace('T', ' '), t.pair, t.direction, t.timeframe, t.strategy, t.entry, t.exit, t.stopLoss, t.takeProfit, t.lots,
    t.status === 'closed' ? plainSigned(t.pnl) : '', t.currency, String(rMultiple(t) ?? ''), t.notes, t.lesson].map(q).join(','));
  return [head, ...rows].join('\r\n');
}
// yk-eof
