import type { PropAccount } from './types';
import type { PropLimits } from './engine';

export interface PropStatus {
  profit: number;
  targetAmt: number;
  progress: number;
  dailyLimit: number;
  dailyLoss: number;
  dailyRemaining: number;
  totalLimit: number;
  floor: number;
  totalRemaining: number;
  state: 'ok' | 'danger' | 'breached' | 'target';
  daysLeft: number | null;
}

const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Everything here is calculated from the numbers you entered. Firms differ, so check your firm's own rules. */
export function propStatus(a: PropAccount, today: string): PropStatus {
  const profit = r2(a.balance - a.size);
  const targetAmt = r2(a.size * a.targetPct / 100);
  const progress = targetAmt > 0 ? Math.max(0, Math.min(1, profit / targetAmt)) : 0;
  const dailyLimit = r2(a.size * a.dailyPct / 100);
  const dailyLoss = r2(Math.max(a.dayStart - a.balance, 0));
  const dailyRemaining = r2(dailyLimit - dailyLoss);
  const totalLimit = r2(a.size * a.totalPct / 100);
  const floor = r2((a.trailing ? a.highWater : a.size) - totalLimit);
  const totalRemaining = r2(a.balance - floor);
  const breached = dailyRemaining <= 0 || totalRemaining <= 0;
  const danger = dailyRemaining < dailyLimit * 0.25 || totalRemaining < totalLimit * 0.25;
  const hit = profit >= targetAmt && targetAmt > 0 && a.daysTraded >= a.minDays;
  const state = breached ? 'breached' : hit ? 'target' : danger ? 'danger' : 'ok';
  let daysLeft: number | null = null;
  if (a.deadline) {
    const d = Date.parse(a.deadline + 'T00:00:00');
    const t = Date.parse(today + 'T00:00:00');
    if (Number.isFinite(d) && Number.isFinite(t)) daysLeft = Math.round((d - t) / 86400000);
  }
  return { profit, targetAmt, progress, dailyLimit, dailyLoss, dailyRemaining, totalLimit, floor, totalRemaining, state, daysLeft };
}

export function toLimits(a: PropAccount, today: string): PropLimits {
  const s = propStatus(a, today);
  return { label: a.firm + (a.label ? ' ' + a.label : ''), currency: a.currency, balance: a.balance, dailyRemaining: s.dailyRemaining, totalRemaining: s.totalRemaining };
}
// yk-eof
