import { createPersisted } from '../persist';
import type { PlanItem } from '../smart/notifications/plan';
import type { Pri } from './model';

export type Rec = 'once' | 'daily' | 'weekdays' | 'weekly' | 'everyN';
export type RCat = 'trading' | 'financial' | 'calendar' | 'reminder';
export interface Reminder {
  id: string; title: string; note: string; cat: RCat; pri: Pri;
  rec: Rec; date: string; time: string; days: number[]; every: number;
  zone: string;            // '' = the phone's own time zone, otherwise an IANA zone such as Europe/London
  on: boolean; created: string;
}

const RECS: Rec[] = ['once', 'daily', 'weekdays', 'weekly', 'everyN'];
const CATS: RCat[] = ['trading', 'financial', 'calendar', 'reminder'];
const PRIS: Pri[] = ['low', 'normal', 'high', 'critical'];
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

export function parseReminder(x: unknown): Reminder | null {
  if (typeof x !== 'object' || x === null) return null;
  const r = x as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.title !== 'string' || !r.title.trim()) return null;
  if (!RECS.includes(r.rec as Rec) || !HM.test(String(r.time))) return null;
  const date = YMD.test(String(r.date)) ? String(r.date) : '';
  if ((r.rec === 'once' || r.rec === 'everyN') && !date) return null;
  const days = Array.isArray(r.days) ? r.days.filter((d): d is number => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= 7) : [];
  if (r.rec === 'weekly' && days.length === 0) return null;
  return {
    id: r.id.slice(0, 40), title: r.title.trim().slice(0, 80), note: typeof r.note === 'string' ? r.note.slice(0, 200) : '',
    cat: CATS.includes(r.cat as RCat) ? (r.cat as RCat) : 'reminder', pri: PRIS.includes(r.pri as Pri) ? (r.pri as Pri) : 'normal',
    rec: r.rec as Rec, date, time: String(r.time), days: Array.from(new Set(days)).sort(),
    every: Math.min(60, Math.max(1, Number.isInteger(r.every) ? (r.every as number) : 1)),
    zone: typeof r.zone === 'string' && validZone(r.zone) ? r.zone : '', on: r.on !== false,
    created: typeof r.created === 'string' ? r.created : new Date().toISOString(),
  };
}

export function validZone(z: string): boolean {
  if (!z) return true;
  try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; }
}

const store = createPersisted<{ v: 1; list: Reminder[] }>('yk.reminders.v1', () => ({ v: 1, list: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const l = (raw as { list?: unknown }).list;
  return { v: 1, list: (Array.isArray(l) ? l : []).map(parseReminder).filter((x): x is Reminder => x !== null).slice(0, 100) };
});
export const useReminders = (): Reminder[] => store.use().list;
export const getReminders = (): Reminder[] => store.get().list;

export function saveReminder(r: Reminder): boolean {
  const ok = parseReminder(r);
  if (!ok) return false;
  store.set((s) => ({ ...s, list: [ok, ...s.list.filter((x) => x.id !== ok.id)].slice(0, 100) }));
  return true;
}
export function removeReminder(id: string): void { store.set((s) => ({ ...s, list: s.list.filter((x) => x.id !== id) })); }
export function toggleReminder(id: string, on: boolean): void { store.set((s) => ({ ...s, list: s.list.map((x) => (x.id === id ? { ...x, on } : x)) })); }
export const newId = (): string => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const deviceZone = (): string => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'device'; } catch { return 'device'; } };

/** Milliseconds the zone is ahead of UTC at the given instant. */
function zoneOffset(zone: string, ms: number): number {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p: Record<string, number> = {};
  for (const x of f.formatToParts(new Date(ms))) if (x.type !== 'literal') p[x.type] = Number(x.value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

/** The instant when the wall clock in `zone` reads y-m-d hh:mm. An empty zone means the phone's own zone. */
export function instantOf(zone: string, y: number, m: number, d: number, hh: number, mm: number): number {
  if (!zone) return new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let t = guess - zoneOffset(zone, guess);
  t = guess - zoneOffset(zone, t);
  return t;
}

const hashId = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000; };
export const baseId = (id: string): number => 2000000 + hashId(id) * 40;
const channelOf = (p: Pri): PlanItem['channel'] => (p === 'critical' ? 'yk-news-alarm' : p === 'high' ? 'yk-news-soft' : 'yk-reminders');
const hm = (t: string): [number, number] => [Number(t.slice(0, 2)), Number(t.slice(3, 5))];

/** The alarms this reminder needs on the phone right now. Pure, so it can be tested. */
export function planOf(r: Reminder, now: number): PlanItem[] {
  if (!r.on) return [];
  const [hh, mm] = hm(r.time);
  const base = baseId(r.id);
  const mk = (slot: number, extra: Pick<PlanItem, 'at' | 'on'>): PlanItem => ({
    id: base + slot, title: r.title, body: r.note || 'Scheduled reminder', channel: channelOf(r.pri), to: '/dashboard/notifications', ...extra,
  });
  const out: PlanItem[] = [];
  if (r.rec === 'once' || r.rec === 'everyN') {
    const [y, m, d] = r.date.split('-').map(Number);
    if (r.rec === 'once') {
      const at = instantOf(r.zone, y, m, d, hh, mm);
      if (at > now + 3000) out.push(mk(0, { at }));
      return out;
    }
    for (let k = 0, slot = 0; k < 400 && slot < 20; k++) {
      const day = new Date(Date.UTC(y, m - 1, d + k * r.every));
      const at = instantOf(r.zone, day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), hh, mm);
      if (at > now + 3000) out.push(mk(slot++, { at }));
    }
    return out;
  }
  const wds = r.rec === 'daily' ? [1, 2, 3, 4, 5, 6, 7] : r.rec === 'weekdays' ? [2, 3, 4, 5, 6] : r.days;
  wds.forEach((wd, i) => {
    let H = hh; let M = mm; let w = wd;
    if (r.zone) {
      // find the phone's clock time for this zone time on the next such weekday, so a zone with summer time stays on target
      for (let k = 0; k < 8; k++) {
        const probe = new Date(now + k * 86400000);
        const zdate = new Intl.DateTimeFormat('en-CA', { timeZone: r.zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(probe);
        const [y, m, d] = zdate.split('-').map(Number);
        const wdZone = new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 1;
        if (wdZone !== wd) continue;
        const inst = new Date(instantOf(r.zone, y, m, d, hh, mm));
        H = inst.getHours(); M = inst.getMinutes(); w = inst.getDay() + 1;
        break;
      }
    }
    out.push(mk(i, { on: { weekday: w, hour: H, minute: M } }));
  });
  return out;
}

export function buildReminderPlan(list: Reminder[], now: number): PlanItem[] {
  const out: PlanItem[] = [];
  for (const r of list) out.push(...planOf(r, now));
  return out.slice(0, 150);
}

export interface Template { label: string; title: string; time: string; cat: RCat; rec: Rec; zone: string; pri: Pri; note: string }
export const TEMPLATES: Template[] = [
  { label: 'Daily trading preparation', title: 'Daily trading preparation', time: '07:00', cat: 'trading', rec: 'weekdays', zone: '', pri: 'high', note: 'Check the calendar, mark levels, set your bias.' },
  { label: 'London session', title: 'London session opens', time: '08:00', cat: 'trading', rec: 'weekdays', zone: 'Europe/London', pri: 'high', note: 'London session is opening.' },
  { label: 'New York session', title: 'New York session opens', time: '08:00', cat: 'trading', rec: 'weekdays', zone: 'America/New_York', pri: 'high', note: 'New York session is opening.' },
  { label: 'Market opening', title: 'Market opening', time: '09:00', cat: 'trading', rec: 'weekdays', zone: '', pri: 'normal', note: 'Check spreads and the first move.' },
  { label: 'Economic event check', title: 'Check today’s economic events', time: '06:30', cat: 'calendar', rec: 'weekdays', zone: '', pri: 'normal', note: 'Open the Economic News page.' },
  { label: 'Daily analysis', title: 'Daily analysis', time: '06:00', cat: 'trading', rec: 'weekdays', zone: '', pri: 'normal', note: 'Do the daily chart analysis.' },
  { label: 'Trade review', title: 'Trade review', time: '20:00', cat: 'trading', rec: 'weekdays', zone: '', pri: 'normal', note: 'Review today’s trades in the journal.' },
  { label: 'Stop-loss and take-profit review', title: 'Review stop-loss and take-profit', time: '12:00', cat: 'trading', rec: 'weekdays', zone: '', pri: 'high', note: 'Check every open trade’s stop-loss and take-profit.' },
  { label: 'Payment reminder', title: 'Payment due', time: '09:00', cat: 'financial', rec: 'once', zone: '', pri: 'high', note: '' },
  { label: 'Personal task', title: 'Personal task', time: '10:00', cat: 'reminder', rec: 'once', zone: '', pri: 'normal', note: '' },
];
// yk-eof
