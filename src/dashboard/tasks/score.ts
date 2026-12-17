import { MASK, masked } from '../smart/privacy/mask';
import { addDays, isWeekend, todayKey } from '../setup/dates';
import { getJournal } from '../journal/store';
import { closedAtKey, isClosed, openedAtKey } from '../journal/calc';
import { getRules } from '../risk/store';
import { riskBase, sumLoss } from '../risk/watch';
import { num } from '../setup/calc';
import type { Goal } from './store';
import { getTasks } from './store';
import { stats } from '../journal/calc';

export interface Part { id: string; label: string; weight: number; value: number | null; note: string; }
export interface Discipline { score: number | null; parts: Part[]; }

const pct = (n: number): number => Math.round(n * 100);

/** The last `n` calendar days ending today. */
export const lastDays = (n: number): string[] => { const t = todayKey(); return Array.from({ length: n }, (_, i) => addDays(t, -(n - 1 - i))); };

/** Share of a day's checklist items that were ticked (null when there are no items). */
export function dayChecklist(date: string, kind: 'premarket' | 'daily' | 'both'): number | null {
  const t = getTasks();
  const items = t.routines.filter((r) => kind === 'both' || r.kind === kind);
  if (items.length === 0) return null;
  const d = t.done[date] ?? [];
  return items.filter((r) => d.includes(r.id)).length / items.length;
}

/** Discipline over the last 7 days. Each part is worked out only from what you recorded; parts without data are left out. */
export function discipline(): Discipline {
  const days = lastDays(7);
  const work = days.filter((d) => !isWeekend(d));
  const t = getTasks();
  const parts: Part[] = [];

  const cl = work.map((d) => dayChecklist(d, 'both')).filter((x): x is number => x !== null);
  parts.push({ id: 'checklist', label: 'Checklist and routine', weight: 35, value: cl.length ? cl.reduce((a, b) => a + b, 0) / cl.length : null,
    note: t.routines.length === 0 ? 'Add checklist items to track this.' : 'Average of the items you ticked each weekday.' });

  const hb = t.habits.length ? work.map((d) => (t.habits.filter((h) => (t.done[d] ?? []).includes(h.id)).length / t.habits.length)) : [];
  parts.push({ id: 'habits', label: 'Habits', weight: 15, value: hb.length ? hb.reduce((a, b) => a + b, 0) / hb.length : null, note: t.habits.length === 0 ? 'Add habits to track this.' : 'Share of habits kept each weekday.' });

  const closed = getJournal().trades.filter((x) => isClosed(x) && days.includes(closedAtKey(x)));
  parts.push({ id: 'journal', label: 'Journal kept', weight: 20, value: closed.length ? closed.filter((x) => x.notes.trim() !== '' || x.lesson.trim() !== '').length / closed.length : null,
    note: closed.length === 0 ? 'No trades closed in the last 7 days.' : 'Closed trades that have notes or a lesson.' });

  const rules = getRules(); const base = riskBase(); const maxT = num(rules.maxTradesDay); const dl = num(rules.dailyLossPct);
  const trades = getJournal().trades;
  const traded = days.filter((d) => trades.some((x) => openedAtKey(x) === d || closedAtKey(x) === d));
  const ok = traded.filter((d) => {
    const n = trades.filter((x) => openedAtKey(x) === d).length;
    if (maxT !== null && maxT > 0 && n > maxT) return false;
    if (base && dl !== null && dl > 0 && sumLoss(trades, base.currency, d, d) > base.balance * dl / 100) return false;
    return true;
  }).length;
  parts.push({ id: 'risk', label: 'Risk rules kept', weight: 30, value: traded.length ? ok / traded.length : null, note: traded.length === 0 ? 'No trading days in the last 7 days.' : 'Trading days that stayed inside your trade-count and daily-loss limits.' });

  const have = parts.filter((p) => p.value !== null);
  const w = have.reduce((a, p) => a + p.weight, 0);
  const score = w === 0 ? null : pct(have.reduce((a, p) => a + (p.value ?? 0) * p.weight, 0) / w);
  return { score, parts };
}

export function periodRange(period: 'week' | 'month'): { from: string; to: string } {
  const to = todayKey();
  if (period === 'month') return { from: to.slice(0, 8) + '01', to };
  const d = new Date(to + 'T12:00:00');
  return { from: addDays(to, -((d.getDay() + 6) % 7)), to };
}

/** Current value of a goal. Automatic goals read the Trade Journal. */
export function goalValue(g: Goal): { value: number; text: string; ratio: number } {
  if (g.metric === 'manual') return { value: g.manual, text: String(g.manual), ratio: g.target > 0 ? g.manual / g.target : 0 };
  const { from, to } = periodRange(g.period);
  const rows = getJournal().trades.filter((x) => isClosed(x) && closedAtKey(x) >= from && closedAtKey(x) <= to && (g.metric !== 'profit' || x.currency === g.currency));
  const s = stats(rows);
  if (g.metric === 'trades') return { value: s.count, text: String(s.count), ratio: g.target > 0 ? s.count / g.target : 0 };
  if (g.metric === 'winrate') { const v = s.winRate === null ? 0 : Math.round(s.winRate * 100); return { value: v, text: s.winRate === null ? 'No trades' : v + '%', ratio: g.target > 0 ? v / g.target : 0 }; }
  const v = s.net / 100;
  return { value: v, text: masked() ? MASK : v.toFixed(2) + ' ' + g.currency, ratio: g.target > 0 ? v / g.target : 0 };
}
// yk-eof
