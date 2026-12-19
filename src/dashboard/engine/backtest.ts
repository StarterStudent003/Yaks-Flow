import { signalAt } from './strategy';
import type { Cfg, Series, Sig } from './strategy';

export interface Trade { side: 'buy' | 'sell'; time: number; r: number; win: boolean }
export interface Stats { trades: number; wins: number; winRate: number; avgR: number; profitFactor: number; maxDD: number }

export const MAX_HOLD = 48;

export function summarize(t: Trade[]): Stats {
  const n = t.length;
  const wins = t.filter((x) => x.win).length;
  let gp = 0; let gl = 0; let eq = 0; let peak = 0; let dd = 0;
  for (const x of t) {
    if (x.r > 0) gp += x.r; else gl -= x.r;
    eq += x.r; peak = Math.max(peak, eq); dd = Math.max(dd, peak - eq);
  }
  return {
    trades: n, wins, winRate: n ? wins / n : 0,
    avgR: n ? t.reduce((s, x) => s + x.r, 0) / n : 0,
    profitFactor: gl > 0 ? gp / gl : gp > 0 ? 99 : 0,
    maxDD: dd,
  };
}

/** Plays a signal forward bar by bar. If stop and target are both touched in one bar, it counts as a LOSS (the cautious choice). */
export function resolve(E: Series, s: Sig, spread: number): Trade {
  const { h, l, c } = E.c;
  const long = s.side === 'buy';
  const risk = Math.abs(s.entry - s.sl);
  const end = Math.min(c.length - 1, s.bar + MAX_HOLD);
  for (let j = s.bar + 1; j <= end; j++) {
    const hitSl = long ? l[j] <= s.sl : h[j] + spread >= s.sl;
    const hitTp = long ? h[j] >= s.tp : l[j] + spread <= s.tp;
    if (hitSl) return { side: s.side, time: s.time, r: -1, win: false };
    if (hitTp) return { side: s.side, time: s.time, r: Math.abs(s.tp - s.entry) / risk, win: true };
  }
  const exit = c[end] + (long ? 0 : spread);
  const r = (long ? exit - s.entry : s.entry - exit) / risk;
  return { side: s.side, time: s.time, r, win: r > 0 };
}

/** Walks through history using only what was known at each bar. One trade at a time. */
export function backtest(E: Series, h1: Series, h4: Series, cfg: Cfg, spread: number, fromT: number, toT: number): Trade[] {
  const out: Trade[] = [];
  let i = 60;
  while (i < E.c.t.length) {
    const t = E.c.t[i];
    if (t < fromT) { i++; continue; }
    if (t >= toT) break;
    const s = signalAt(E, i, h1, h4, cfg, spread);
    if (s === null) { i++; continue; }
    // Never fully settled by the end of the data: do not count it.
    if (s.bar + 1 >= E.c.t.length) break;
    const tr = resolve(E, s, spread);
    out.push(tr);
    // Skip ahead until the trade is over, so trades never overlap.
    const long = s.side === 'buy';
    let j = s.bar + 1;
    const end = Math.min(E.c.c.length - 1, s.bar + MAX_HOLD);
    for (; j <= end; j++) {
      if (long ? (E.c.l[j] <= s.sl || E.c.h[j] >= s.tp) : (E.c.h[j] + spread >= s.sl || E.c.l[j] + spread <= s.tp)) break;
    }
    i = Math.max(i + 1, j + 1);
  }
  return out;
}
// yk-eof
