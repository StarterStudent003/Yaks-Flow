import type { Candles } from './indicators';

/** A signal the engine really gave, kept so its true results can be counted later. */
export interface LiveRec { id: string; time: number; side: 'buy' | 'sell'; entry: number; sl: number; tp: number; tf: string; status: 'open' | 'win' | 'loss' | 'expired' }

export const HOLD_MS = 48 * 3600000 / 12; // about 4 hours of price movement to decide

/** Looks at real 5 minute bars after the signal. Stop and target in one bar counts as a loss. */
export function settle(r: LiveRec, bars: Candles, now: number, spread: number): LiveRec {
  if (r.status !== 'open') return r;
  const long = r.side === 'buy';
  for (let i = 0; i < bars.t.length; i++) {
    if (bars.t[i] < r.time) continue;
    const hitSl = long ? bars.l[i] <= r.sl : bars.h[i] + spread >= r.sl;
    const hitTp = long ? bars.h[i] >= r.tp : bars.l[i] + spread <= r.tp;
    if (hitSl) return { ...r, status: 'loss' };
    if (hitTp) return { ...r, status: 'win' };
  }
  return now - r.time > HOLD_MS ? { ...r, status: 'expired' } : r;
}

export function record(log: LiveRec[]): { wins: number; losses: number; open: number; rate: number } {
  const wins = log.filter((x) => x.status === 'win').length;
  const losses = log.filter((x) => x.status === 'loss').length;
  return { wins, losses, open: log.filter((x) => x.status === 'open').length, rate: wins + losses > 0 ? wins / (wins + losses) : 0 };
}
// yk-eof
