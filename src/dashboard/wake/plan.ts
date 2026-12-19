/** Wake Up for Trading: which reminders exist and when. Pure, so it can be tested. Times are Nigeria time (WAT, UTC+1). */
export type SessionId = 's1' | 's2' | 's3';

export interface WakeSession {
  id: SessionId;
  name: string;
  on: boolean;
  /** Analysis starts (the 10 countdown reminders lead up to this time). "HH:MM", Nigeria time. */
  analysis: string;
  /** Entry window opens. */
  entry: string;
  /** Session ends: stop trading. */
  end: string;
  /** Minutes before `analysis` when a countdown reminder rings. */
  offsets: number[];
  /** While the entry window is open, remind every N minutes. 0 = off. */
  nudge: number;
}

export interface WakeSettings { v: 1; on: boolean; weekdaysOnly: boolean; speak: boolean; sessions: WakeSession[] }

export const OFFSETS = [120, 90, 60, 45, 30, 20, 10, 5, 2, 1];

export const DEFAULT_SESSIONS: WakeSession[] = [
  { id: 's1', name: 'Early morning', on: true, analysis: '06:00', entry: '07:00', end: '08:00', offsets: OFFSETS, nudge: 20 },
  { id: 's2', name: 'Midday', on: true, analysis: '11:00', entry: '11:30', end: '13:00', offsets: OFFSETS, nudge: 20 },
  { id: 's3', name: 'New York open', on: true, analysis: '15:00', entry: '15:30', end: '16:00', offsets: OFFSETS, nudge: 20 },
];
export const defaultWake = (): WakeSettings => ({ v: 1, on: true, weekdaysOnly: true, speak: true, sessions: DEFAULT_SESSIONS.map((s) => ({ ...s, offsets: [...s.offsets] })) });

export const BASE_ID = 500000;
export const LAST_ID = 529999;
export const isWakeId = (id: number): boolean => id >= BASE_ID && id <= LAST_ID;

export const toMin = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const validTime = (t: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const validSession = (s: WakeSession): boolean => validTime(s.analysis) && validTime(s.entry) && validTime(s.end) && toMin(s.analysis) < toMin(s.entry) && toMin(s.entry) < toMin(s.end);

export function clock12(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60); const mm = m % 60;
  return (h % 12 === 0 ? 12 : h % 12) + ':' + String(mm).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM');
}
export function dur(off: number): string {
  if (off === 120) return '2 hours';
  if (off === 90) return '1 hour 30 minutes';
  if (off === 60) return '1 hour';
  if (off === 1) return '1 minute';
  return off + ' minutes';
}
function tip(off: number): string {
  if (off >= 120) return 'Time to wake up and get ready. Water, a clear head, phone charged.';
  if (off >= 90) return 'Freshen up. Open the news calendar and look at today\'s high-impact events.';
  if (off >= 60) return 'One hour to go. Read yesterday\'s journal note and your risk rules.';
  if (off >= 45) return 'Open the chart and look at the 4-hour and 1-hour trend.';
  if (off >= 30) return 'Mark support and resistance on the 1-hour and 4-hour charts.';
  if (off >= 20) return 'Check the news for this session. Know where price is.';
  if (off >= 10) return 'Get to your desk. Silence other apps, remove distractions.';
  if (off >= 5) return 'Confirm your risk per trade and your lot size.';
  if (off >= 2) return 'Chart open, rules in front of you.';
  return 'Analysis starts now.';
}

export interface DayItem { key: number; minute: number; title: string; body: string; channel: string; to: string; phase: 'count' | 'analysis' | 'prep' | 'entry' | 'nudge' | 'closing' | 'end' }

/** Every reminder of one session on one day. `minute` is minutes after midnight in Nigeria (may be below 0 for a reminder before midnight). */
export function dayItems(s: WakeSession, idx: number): DayItem[] {
  if (!s.on || !validSession(s)) return [];
  const A = toMin(s.analysis); const E = toMin(s.entry); const X = toMin(s.end);
  const loud = 'yk-wake-' + (idx + 1);
  const out: DayItem[] = [];
  [...new Set(s.offsets)].filter((o) => o > 0 && o <= 600).sort((a, b) => b - a).slice(0, 12).forEach((off, i) => {
    out.push({ key: i, minute: A - off, phase: 'count', channel: off > 30 ? 'yk-wake-soft' : loud, to: '/dashboard/wake-up',
      title: 'Wake up for trading: ' + dur(off) + ' to go', body: s.name + ' session starts at ' + clock12(A) + ' (Nigeria time). ' + tip(off) });
  });
  out.push({ key: 20, minute: A, phase: 'analysis', channel: loud, to: '/dashboard/daily-setup', title: s.name + ': ANALYSIS TIME',
    body: 'Open the chart, mark support and resistance, read the news and check the Gold engine. Entry opens at ' + clock12(E) + '.' });
  if (E - 5 > A + 4) {
    out.push({ key: 21, minute: E - 5, phase: 'prep', channel: loud, to: '/dashboard/analysis-perfecta', title: s.name + ': finish your analysis',
      body: 'Entry opens in 5 minutes. Is the setup written down with stop loss and take profit? If it is not, do not enter.' });
  }
  out.push({ key: 22, minute: E, phase: 'entry', channel: loud, to: '/dashboard/analysis-perfecta', title: s.name + ': ENTRY TIME',
    body: 'The entry window is open until ' + clock12(X) + '. Validate the setup, size the lot, and enter only if every rule passes.' });
  if (s.nudge >= 5) {
    let j = 0;
    for (let t = E + s.nudge; t < X - 10 && j < 20; t += s.nudge, j++) {
      out.push({ key: 30 + j, minute: t, phase: 'nudge', channel: loud, to: '/dashboard/analysis-perfecta', title: s.name + ': entry window still open',
        body: (X - t) + ' minutes left. Take only a setup that passed validation. No setup is a valid choice.' });
    }
  }
  if (X - 10 > E) {
    out.push({ key: 40, minute: X - 10, phase: 'closing', channel: loud, to: '/dashboard/risk-management', title: s.name + ': 10 minutes left',
      body: 'Do not open new trades unless the setup is already valid. Plan how you will manage trades that are open.' });
  }
  out.push({ key: 41, minute: X, phase: 'end', channel: loud, to: '/dashboard/trade-journal', title: s.name + ': session closed',
    body: 'Stop trading. Write every trade in your journal now, then close the chart.' });
  return out;
}

export interface WakeItem {
  id: number; title: string; body: string; channel: string; to: string; session: SessionId; phase: DayItem['phase'];
  at?: number; on?: { weekday: number; hour: number; minute: number };
}

/** Nigeria minute-of-day on weekday `wd` (1 = Sunday ... 7 = Saturday) to the phone's own clock. `devOff` is minutes east of UTC. */
export function localSlot(wd: number, minute: number, devOff: number): { weekday: number; hour: number; minute: number } {
  const local = minute - 60 + devOff;
  const shift = Math.floor(local / 1440);
  const lm = local - shift * 1440;
  return { weekday: ((((wd - 1 + shift) % 7) + 7) % 7) + 1, hour: Math.floor(lm / 60), minute: lm % 60 };
}

/** weekly: one repeating alarm per weekday. dated: one-time alarms for the next `days` days. */
export function buildWake(w: WakeSettings, nowMs: number, mode: 'weekly' | 'dated', devOff: number, days = 3): WakeItem[] {
  const out: WakeItem[] = [];
  if (!w.on) return out;
  w.sessions.forEach((s, si) => {
    const items = dayItems(s, si);
    if (items.length === 0) return;
    if (mode === 'weekly') {
      for (const wd of w.weekdaysOnly ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 7]) {
        for (const it of items) out.push({ id: BASE_ID + si * 10000 + wd * 1000 + it.key, title: it.title, body: it.body, channel: it.channel, to: it.to, session: s.id, phase: it.phase, on: localSlot(wd, it.minute, devOff) });
      }
    } else {
      const wat = new Date(nowMs + 3600000);
      for (let d = 0; d < days; d++) {
        const day = new Date(Date.UTC(wat.getUTCFullYear(), wat.getUTCMonth(), wat.getUTCDate() + d));
        const wd = day.getUTCDay() + 1;
        if (w.weekdaysOnly && (wd === 1 || wd === 7)) continue;
        for (const it of items) {
          const at = day.getTime() + it.minute * 60000 - 3600000;
          if (at < nowMs + 2000) continue;
          out.push({ id: BASE_ID + si * 10000 + wd * 1000 + it.key, title: it.title, body: it.body, channel: it.channel, to: it.to, session: s.id, phase: it.phase, at });
        }
      }
    }
  });
  return out;
}

/** The session whose window (analysis start to end) is open right now, and what is next inside it. */
export function windowNow(w: WakeSettings, nowMs: number): { session: WakeSession; idx: number; stage: 'analysis' | 'entry' | 'closing'; endsInMs: number; stageEndsInMs: number } | null {
  if (!w.on) return null;
  const wat = new Date(nowMs + 3600000);
  const wd = wat.getUTCDay() + 1;
  if (w.weekdaysOnly && (wd === 1 || wd === 7)) return null;
  const sec = wat.getUTCHours() * 3600 + wat.getUTCMinutes() * 60 + wat.getUTCSeconds();
  for (let i = 0; i < w.sessions.length; i++) {
    const s = w.sessions[i];
    if (!s.on || !validSession(s)) continue;
    const A = toMin(s.analysis) * 60; const E = toMin(s.entry) * 60; const X = toMin(s.end) * 60;
    if (sec >= A && sec < X) {
      const closing = sec >= X - 600 && X - 600 > E;
      const stage = sec < E ? 'analysis' : closing ? 'closing' : 'entry';
      const stageEnd = sec < E ? E : closing ? X : X - 600 > E ? X - 600 : X;
      return { session: s, idx: i, stage, endsInMs: (X - sec) * 1000, stageEndsInMs: (stageEnd - sec) * 1000 };
    }
  }
  return null;
}
// yk-eof
