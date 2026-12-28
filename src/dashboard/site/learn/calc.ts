export type Kind = 'usdq' | 'jpy' | 'usdb' | 'custom';
export const KIND_LABEL: Record<Kind, string> = {
  usdq: 'EUR/USD, GBP/USD, AUD/USD',
  jpy: 'USD/JPY',
  usdb: 'USD/CHF, USD/CAD',
  custom: 'Other pair (I enter the pip value)',
};
export const num = (s: string): number => { const n = Number(s.replace(/,/g, '').trim()); return s.trim() !== '' && Number.isFinite(n) ? n : NaN; };
export const pipSize = (k: Kind): number => (k === 'jpy' ? 0.01 : 0.0001);
/** Value of one pip for one standard lot (100,000 units), in US dollars. */
export function pipValue(k: Kind, price: number, custom: number): number {
  if (k === 'usdq') return 10;
  if (k === 'jpy') return price > 0 ? 1000 / price : NaN;
  if (k === 'usdb') return price > 0 ? 10 / price : NaN;
  return custom;
}
export interface Size { risk: number; lots: number; units: number }
export function positionSize(balance: number, riskPct: number, stopPips: number, pv: number): Size | null {
  if (!(balance > 0) || !(riskPct > 0) || !(stopPips > 0) || !(pv > 0)) return null;
  const risk = (balance * riskPct) / 100;
  const raw = risk / (stopPips * pv);
  const lots = Math.floor(raw * 100 + 1e-9) / 100;
  return { risk, lots, units: Math.round(lots * 100000) };
}
export function profit(k: Kind, dir: 'buy' | 'sell', lots: number, entry: number, exit: number): { pips: number; money: number } | null {
  if (k === 'custom' || !(lots > 0) || !(entry > 0) || !(exit > 0)) return null;
  const pips = ((dir === 'buy' ? exit - entry : entry - exit)) / pipSize(k);
  return { pips, money: pips * pipValue(k, exit, 0) * lots };
}
export function riskReward(dir: 'buy' | 'sell', entry: number, stop: number, target: number): number | null {
  const risk = dir === 'buy' ? entry - stop : stop - entry;
  const gain = dir === 'buy' ? target - entry : entry - target;
  if (!(risk > 0) || !(gain > 0)) return null;
  return gain / risk;
}
/** Win rate (percent) needed to break even before costs. */
export const breakEvenWin = (rr: number): number => 100 / (1 + rr);
/** Average result per trade, measured in units of the amount risked. */
export const expectancy = (winPct: number, rr: number): number => (winPct / 100) * rr - (1 - winPct / 100);
export const recoveryNeeded = (dropPct: number): number => (dropPct / (100 - dropPct)) * 100;
export function compound(start: number, monthlyPct: number, months: number): number { return start * Math.pow(1 + monthlyPct / 100, months); }
export function marginNeeded(k: Kind, lots: number, price: number, leverage: number): number | null {
  if (!(lots > 0) || !(leverage > 0) || k === 'custom') return null;
  const units = lots * 100000;
  if (k === 'usdq') return price > 0 ? (units * price) / leverage : null;
  return units / leverage;
}

export interface Session { id: string; city: string; tz: string; from: number; to: number }
export const SESSIONS: Session[] = [
  { id: 'syd', city: 'Sydney', tz: 'Australia/Sydney', from: 7, to: 16 },
  { id: 'tyo', city: 'Tokyo', tz: 'Asia/Tokyo', from: 9, to: 18 },
  { id: 'lon', city: 'London', tz: 'Europe/London', from: 8, to: 17 },
  { id: 'nyc', city: 'New York', tz: 'America/New_York', from: 8, to: 17 },
];
export function localParts(tz: string, now: Date): { h: number; m: number; day: string; text: string } {
  try {
    const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' });
    const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
    const h = Number(p.hour) % 24; const m = Number(p.minute);
    return { h, m, day: p.weekday ?? '', text: String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') };
  } catch { return { h: 0, m: 0, day: '', text: '--:--' }; }
}
export function isOpen(s: Session, now: Date): boolean {
  const p = localParts(s.tz, now);
  if (p.day === 'Sat' || p.day === 'Sun') return false;
  const t = p.h + p.m / 60;
  return t >= s.from && t < s.to;
}
// yk-eof
