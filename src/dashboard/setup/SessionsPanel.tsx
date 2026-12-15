import { useEffect, useState } from 'react';

interface Sess { name: string; tz: string; open: number; close: number; }

const SESSIONS: Sess[] = [
  { name: 'Sydney', tz: 'Australia/Sydney', open: 7, close: 16 },
  { name: 'Tokyo', tz: 'Asia/Tokyo', open: 9, close: 18 },
  { name: 'London', tz: 'Europe/London', open: 8, close: 17 },
  { name: 'New York', tz: 'America/New_York', open: 8, close: 17 },
];

interface Parts { weekday: string; hour: number; minute: number; }

function partsIn(now: Date, tz: string): Parts {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  const get = (t: string): string => f.formatToParts(now).find((p) => p.type === t)?.value ?? '';
  return { weekday: get('weekday'), hour: Number(get('hour')) % 24, minute: Number(get('minute')) };
}

function isOpen(now: Date, s: Sess): { open: boolean; local: string } {
  const p = partsIn(now, s.tz);
  const h = p.hour + p.minute / 60;
  const weekday = p.weekday !== 'Sat' && p.weekday !== 'Sun';
  const hh = (p.hour < 10 ? '0' : '') + p.hour;
  const mm = (p.minute < 10 ? '0' : '') + p.minute;
  return { open: weekday && h >= s.open && h < s.close, local: hh + ':' + mm };
}

export default function SessionsPanel() {
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(t);
  }, []);

  const rows = SESSIONS.map((s) => ({ s, ...isOpen(now, s) }));
  const overlap = rows.find((r) => r.s.name === 'London')?.open && rows.find((r) => r.s.name === 'New York')?.open;
  const mine = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="yk-panel yk-t-aqua ds-sess">
      <div className="yk-panel-head">
        <h2><i className="yk-dot" aria-hidden="true" />Trading sessions</h2>
        <span className="ds-muted">Your time {mine}</span>
      </div>
      <ul className="ds-sess-list">
        {rows.map((r) => (
          <li key={r.s.name} className={r.open ? 'is-open' : ''}>
            <span className="ds-sess-name">{r.s.name}</span>
            <span className="ds-muted">{r.local} local</span>
            <span className={'ds-pill ' + (r.open ? 'is-on' : '')}>{r.open ? 'Open' : 'Closed'}</span>
          </li>
        ))}
      </ul>
      {overlap && <p className="ds-note">London and New York overlap now, usually the busiest period.</p>}
    </div>
  );
}
// yk-eof
