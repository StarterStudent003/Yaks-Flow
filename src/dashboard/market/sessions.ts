/** Forex session hours, worked out from each city's own clock (so daylight saving is handled). */
export interface Sess { name: string; tz: string; open: number; close: number; }

export const SESSIONS: Sess[] = [
  { name: 'Sydney', tz: 'Australia/Sydney', open: 7, close: 16 },
  { name: 'Tokyo', tz: 'Asia/Tokyo', open: 9, close: 18 },
  { name: 'London', tz: 'Europe/London', open: 8, close: 17 },
  { name: 'New York', tz: 'America/New_York', open: 8, close: 17 },
];

const fmts = new Map<string, Intl.DateTimeFormat>();
function fmtFor(tz: string): Intl.DateTimeFormat {
  let f = fmts.get(tz);
  if (!f) { f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }); fmts.set(tz, f); }
  return f;
}
export function localParts(d: Date, tz: string): { weekday: string; hour: number; minute: number } {
  const parts = fmtFor(tz).formatToParts(d);
  const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? '';
  return { weekday: get('weekday'), hour: Number(get('hour')) % 24, minute: Number(get('minute')) };
}
export function isOpenAt(d: Date, s: Sess): boolean {
  const p = localParts(d, s.tz);
  const h = p.hour + p.minute / 60;
  return p.weekday !== 'Sat' && p.weekday !== 'Sun' && h >= s.open && h < s.close;
}
export function clock(d: Date, tz: string): string {
  const p = localParts(d, tz);
  return String(p.hour).padStart(2, '0') + ':' + String(p.minute).padStart(2, '0');
}

/** Minutes until a session next opens or closes (searched in 15-minute steps up to 8 days). */
export function minutesToChange(now: Date, s: Sess): { open: boolean; minutes: number | null } {
  const open = isOpenAt(now, s);
  const base = Math.floor(now.getTime() / 900000) * 900000;
  for (let i = 1; i <= 8 * 96; i++) {
    const t = new Date(base + i * 900000);
    if (isOpenAt(t, s) !== open) return { open, minutes: Math.max(1, Math.round((t.getTime() - now.getTime()) / 60000)) };
  }
  return { open, minutes: null };
}

export function fmtMinutes(m: number): string {
  if (m >= 1440) return Math.floor(m / 1440) + ' d ' + Math.floor((m % 1440) / 60) + ' h';
  if (m >= 60) return Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
  return m + ' min';
}

/** Names the session a moment belongs to. */
export function sessionOf(d: Date): string {
  const open = SESSIONS.filter((s) => isOpenAt(d, s)).map((s) => s.name);
  const p = localParts(d, 'UTC');
  if (p.weekday === 'Sat' || p.weekday === 'Sun') return 'Weekend';
  const lon = open.includes('London'); const ny = open.includes('New York');
  if (lon && ny) return 'London + New York';
  if (lon) return 'London';
  if (ny) return 'New York';
  if (open.length > 0) return 'Asia';
  return 'Off-hours';
}

export const SESSION_NAMES = ['Asia', 'London', 'London + New York', 'New York', 'Off-hours', 'Weekend'];
// yk-eof
