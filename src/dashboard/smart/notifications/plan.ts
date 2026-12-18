import type { SmartSettings } from '../core/store';

export interface PlanItem {
  id: number;
  title: string;
  body: string;
  channel: 'yk-reminders' | 'yk-news-alarm' | 'yk-news-soft';
  to: string;
  /** Fire once at this time (ms since 1970). */
  at?: number;
  /** Fire every week on this day (1 = Sunday ... 7 = Saturday) at hour:minute. */
  on?: { weekday: number; hour: number; minute: number };
}

export interface PlanEvent { id: string; title: string; at: string; impact: string; currency: string }

export const toMin = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Quiet hours may run past midnight (22:00 to 06:00). `min` is minutes since midnight. */
export function inQuiet(min: number, from: string, to: string): boolean {
  const a = toMin(from);
  const b = toMin(to);
  if (a === b) return false;
  return a < b ? min >= a && min < b : min >= a || min < b;
}

export const minutesOfDay = (d: Date): number => d.getHours() * 60 + d.getMinutes();
export const quietNow = (s: SmartSettings, d = new Date()): boolean => s.quietOn && inQuiet(minutesOfDay(d), s.quietFrom, s.quietTo);

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 900000;
}

/** Works out which reminders should exist right now. Pure, so it can be tested. */
export function buildPlan(s: SmartSettings, events: PlanEvent[], nowMs: number): PlanItem[] {
  const out: PlanItem[] = [];
  if (s.remPremarket) {
    const mins = toMin(s.remPremarketTime);
    if (!(s.quietOn && inQuiet(mins, s.quietFrom, s.quietTo))) {
      const days = s.remWeekdaysOnly ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 7];
      for (const wd of days) {
        out.push({ id: 7000 + wd, title: 'Pre-market routine', body: 'Time to check the calendar, mark your levels and set your bias.', channel: 'yk-reminders', to: '/dashboard/tasks', on: { weekday: wd, hour: Math.floor(mins / 60), minute: mins % 60 } });
      }
    }
  }
  if (s.remEvents) {
    const used = new Set<number>();
    for (const e of events) {
      const start = Date.parse(e.at);
      if (!Number.isFinite(start)) continue;
      const fire = start - s.remEventLead * 60000;
      if (fire <= nowMs + 5000 || fire > nowMs + 14 * 86400000) continue;
      if (s.quietOn && inQuiet(minutesOfDay(new Date(fire)), s.quietFrom, s.quietTo)) continue;
      let id = 100000 + hash(e.id);
      while (used.has(id)) id++;
      used.add(id);
      const meta = [e.currency, e.impact ? e.impact + ' impact' : ''].filter(Boolean).join(', ');
      out.push({ id, title: e.title, body: 'Starts in ' + s.remEventLead + ' minutes' + (meta ? ' (' + meta + ')' : ''), channel: 'yk-reminders', to: '/dashboard/market-intelligence?tab=notes', at: fire });
    }
  }
  return out;
}
// yk-eof
