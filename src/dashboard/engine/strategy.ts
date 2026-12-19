import { atr, ema, pivots, rsi } from './indicators';
import type { Candles } from './indicators';

export type TfId = '1m' | '5m' | '15m' | '30m' | '1h' | '4h';
export const TF_MS: Record<TfId, number> = { '1m': 60000, '5m': 300000, '15m': 900000, '30m': 1800000, '1h': 3600000, '4h': 14400000 };

export interface Series {
  c: Candles;
  e20: number[]; e50: number[]; rsi: number[]; atr: number[];
  ph: (number | null)[]; pl: (number | null)[];
  ms: number;
}
export interface Cfg { tf: '5m' | '15m' | '30m' | '1h'; rr: number; strict: boolean; strong: boolean }
export interface Sig { side: 'buy' | 'sell'; entry: number; sl: number; tp: number; atr: number; bar: number; time: number; reasons: string[] }

export const PIVOT_K = 3;

export function prep(c: Candles, ms: number): Series {
  const p = pivots(c.h, c.l, PIVOT_K);
  return { c, e20: ema(c.c, 20), e50: ema(c.c, 50), rsi: rsi(c.c, 14), atr: atr(c.h, c.l, c.c, 14), ph: p.hi, pl: p.lo, ms };
}

/** Index of the newest bar that was already CLOSED at time t, or -1. */
export function closedIdx(s: Series, t: number): number {
  let lo = 0; let hi = s.c.t.length - 1; let ans = -1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (s.c.t[m] + s.ms <= t) { ans = m; lo = m + 1; } else hi = m - 1;
  }
  return ans;
}

/** Trend of a bar: 1 up, -1 down, 0 sideways. Up means price above the slow average and the fast average above the slow one. */
export function trendAt(s: Series, i: number): 1 | -1 | 0 {
  if (i < 0 || !Number.isFinite(s.e50[i])) return 0;
  const c = s.c.c[i];
  if (s.e20[i] > s.e50[i] && c > s.e50[i]) return 1;
  if (s.e20[i] < s.e50[i] && c < s.e50[i]) return -1;
  return 0;
}

/** Nearest confirmed swing above (resistance) or below (support) a price, looking back up to 400 bars. */
export function nearestLevel(s: Series, i: number, price: number, above: boolean): number | null {
  let best: number | null = null;
  const stop = Math.max(0, i - 400);
  for (let j = i - PIVOT_K; j >= stop; j--) {
    const v = above ? s.ph[j] : s.pl[j];
    if (v === null) continue;
    if (above && v > price && (best === null || v < best)) best = v;
    if (!above && v < price && (best === null || v > best)) best = v;
  }
  return best;
}

/** Trading hours for gold: London and New York (07:00 to 20:00 UTC), Monday to Friday. */
export function inSession(tMs: number): boolean {
  const d = new Date(tMs);
  const day = d.getUTCDay();
  const h = d.getUTCHours();
  return day >= 1 && day <= 5 && h >= 7 && h < 20;
}

/**
 * The rule set, written out plainly:
 *  1. The 1 hour trend decides the side. With "strict" the 4 hour trend must agree; otherwise it must not disagree.
 *  2. On the entry timeframe the trend must agree too (and with "strong", be clearly trending).
 *  3. Price pulls back to the fast average, then closes back above (or below) it with a candle in the trend direction.
 *  4. RSI turns the right way and still has room (not stretched).
 *  5. The stop sits behind the recent swing, sized by ATR. The target is a fixed multiple of the risk.
 *  6. If the next swing level is in the way of the target, there is no trade.
 */
export function signalAt(E: Series, i: number, h1: Series, h4: Series, cfg: Cfg, spread: number): Sig | null {
  if (i < 60 || !Number.isFinite(E.e50[i]) || !Number.isFinite(E.rsi[i]) || !Number.isFinite(E.atr[i])) return null;
  const tClose = E.c.t[i] + E.ms;
  if (!inSession(tClose)) return null;
  const b1 = trendAt(h1, closedIdx(h1, tClose));
  const b4 = trendAt(h4, closedIdx(h4, tClose));
  if (b1 === 0) return null;
  if (cfg.strict ? b4 !== b1 : b4 === -b1) return null;
  if (trendAt(E, i) !== b1) return null;
  // "Strong" keeps only clear trends: the two averages must be well apart, not tangled together.
  if (cfg.strong && Math.abs(E.e20[i] - E.e50[i]) < 0.6 * E.atr[i]) return null;
  const long = b1 === 1;
  const { c, h, l, o } = E.c;
  const a = E.atr[i];
  const r = E.rsi;
  const reasons: string[] = [];
  const touched = (j: number): boolean => (long ? l[j] <= E.e20[j] + 0.3 * a : h[j] >= E.e20[j] - 0.3 * a);
  if (!(touched(i) || touched(i - 1) || touched(i - 2) || touched(i - 3))) return null;
  if (long ? !(c[i] > E.e20[i] && c[i] > c[i - 1]) : !(c[i] < E.e20[i] && c[i] < c[i - 1])) return null;
  if (long ? !(c[i] > o[i]) : !(c[i] < o[i])) return null;
  let rMin = 100; let rMax = 0;
  for (let j = i - 5; j <= i; j++) { rMin = Math.min(rMin, r[j]); rMax = Math.max(rMax, r[j]); }
  if (long) { if (!(r[i] > r[i - 1] && r[i] >= 42 && r[i] <= 70 && rMin <= 55)) return null; }
  else if (!(r[i] < r[i - 1] && r[i] <= 58 && r[i] >= 30 && rMax >= 45)) return null;
  let swing = long ? Infinity : -Infinity;
  for (let j = i - 5; j <= i; j++) swing = long ? Math.min(swing, l[j]) : Math.max(swing, h[j]);
  const entry = long ? c[i] + spread : c[i];
  const sl = long ? Math.min(swing, c[i] - 0.8 * a) - 0.15 * a : Math.max(swing, c[i] + 0.8 * a) + 0.15 * a;
  const risk = Math.abs(entry - sl);
  if (risk < 0.6 * a || risk > 3.5 * a) return null;
  const tp = long ? entry + cfg.rr * risk : entry - cfg.rr * risk;
  const wall = nearestLevel(E, i, entry, long);
  if (wall !== null && Math.abs(wall - entry) < 0.8 * Math.abs(tp - entry)) return null;
  reasons.push((long ? 'Uptrend' : 'Downtrend') + ' on the 1 hour' + (b4 === b1 ? ' and 4 hour' : ''));
  reasons.push('Pulled back to the fast average and turned');
  reasons.push('RSI ' + r[i].toFixed(0) + ' turning ' + (long ? 'up' : 'down') + ' with room left');
  reasons.push('Stop behind the recent swing, target ' + cfg.rr + 'x the risk' + (wall === null ? '' : ', next level far enough away'));
  return { side: long ? 'buy' : 'sell', entry, sl, tp, atr: a, bar: i, time: tClose, reasons };
}
// yk-eof
