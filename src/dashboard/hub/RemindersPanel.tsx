import { useEffect, useMemo, useState } from 'react';
import { BellRing, Pencil, Trash2 } from 'lucide-react';
import { Switch } from '../kit';
import { testIn } from '../smart/notifications/native';
import { PRIS } from './model';
import type { Pri } from './model';
import { TEMPLATES, deviceZone, newId, removeReminder, saveReminder, toggleReminder, useReminders } from './reminders';
import type { RCat, Rec, Reminder } from './reminders';
import { probe, statusOf } from './health';
import type { Probe } from './health';

const ZONES = [['', 'This phone'], ['Europe/London', 'London'], ['America/New_York', 'New York'], ['Asia/Tokyo', 'Tokyo'], ['Australia/Sydney', 'Sydney'], ['Africa/Lagos', 'Lagos']];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const todayYmd = (): string => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const blank = (): Reminder => ({ id: newId(), title: '', note: '', cat: 'reminder', pri: 'normal', rec: 'once', date: todayYmd(), time: '09:00', days: [2, 3, 4, 5, 6], every: 2, zone: '', on: true, created: new Date().toISOString() });
const fmtNext = (t: number | null): string => (t === null ? '' : new Date(t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }));
const recText = (r: Reminder): string => (r.rec === 'once' ? 'Once, ' + r.date : r.rec === 'daily' ? 'Every day' : r.rec === 'weekdays' ? 'Weekdays' : r.rec === 'weekly' ? 'Weekly: ' + r.days.map((d) => DAYS[d - 1]).join(', ') : 'Every ' + r.every + ' days from ' + r.date) + ' at ' + r.time + (r.zone ? ' (' + (ZONES.find((z) => z[0] === r.zone)?.[1] ?? r.zone) + ' time)' : '');

export default function RemindersPanel() {
  const list = useReminders();
  const [edit, setEdit] = useState<Reminder | null>(null);
  const [err, setErr] = useState('');
  const [p, setP] = useState<Probe | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let live = true;
    const go = () => { void probe().then((x) => { if (live) setP(x); }); };
    go();
    const t = window.setInterval(go, 8000);
    return () => { live = false; window.clearInterval(t); };
  }, [list]);

  const now = Date.now();
  const rows = useMemo(() => list.map((r) => ({ r, s: statusOf(r, p, now) })), [list, p, now]);
  const set = <K extends keyof Reminder>(k: K, v: Reminder[K]) => setEdit((e) => (e ? { ...e, [k]: v } : e));

  const save = () => {
    if (!edit) return;
    if (!edit.title.trim()) { setErr('Give the reminder a title.'); return; }
    if (!saveReminder(edit)) { setErr('Check the date, time and days.'); return; }
    setErr(''); setEdit(null);
  };

  return (
    <div className="hb-stack">
      <section className="yk-panel yk-t-purple">
        <div className="yk-bar">
          <strong>Your reminders</strong><span className="yk-grow" />
          <button type="button" className="yk-ghost" onClick={() => { void testIn(8).then((ok) => setMsg(ok ? 'A test notification arrives in about 8 seconds. Lock the phone to try it.' : 'Notification permission is off. Turn it on in Preferences or Health.')); }}><BellRing size={16} aria-hidden="true" /> Send a test</button>
          <button type="button" className="yk-btn" onClick={() => { setEdit(blank()); setErr(''); }}>New reminder</button>
        </div>
        {msg && <p className="yk-fhint" role="status">{msg}</p>}
        <p className="yk-fhint">Times follow this phone’s time zone ({deviceZone()}), unless you choose another city. Reminders are kept on this phone and survive closing the app.</p>
        {rows.length === 0 ? (
          <div className="yk-empty"><span>No reminders yet.<br />Press New reminder, or pick a ready-made one in the form.</span></div>
        ) : (
          <ul className="hb-rlist">
            {rows.map(({ r, s }) => (
              <li key={r.id} className={'hb-r is-' + s.state}>
                <div className="hb-r-main">
                  <strong>{r.title}</strong>
                  <small>{recText(r)}</small>
                  <span className={'hb-status is-' + s.state}>{s.text}</span>
                  {s.next !== null && s.state !== 'off' && <small>Next: {fmtNext(s.next)}</small>}
                </div>
                <div className="hb-r-act">
                  <Switch checked={r.on} onChange={(v) => toggleReminder(r.id, v)} label="On" />
                  <button type="button" className="yk-iconbtn" aria-label={'Edit ' + r.title} onClick={() => { setEdit(r); setErr(''); }}><Pencil size={16} aria-hidden="true" /></button>
                  <button type="button" className="yk-iconbtn" aria-label={'Delete ' + r.title} onClick={() => removeReminder(r.id)}><Trash2 size={16} aria-hidden="true" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {edit && (
        <section className="yk-panel yk-t-aqua" aria-label="Reminder form">
          <strong>{list.some((x) => x.id === edit.id) ? 'Edit reminder' : 'New reminder'}</strong>
          <label className="hb-f">Ready-made
            <select className="yk-in" value="" onChange={(e) => { const t = TEMPLATES.find((x) => x.label === e.target.value); if (t) setEdit({ ...edit, title: t.title, time: t.time, cat: t.cat, rec: t.rec, zone: t.zone, pri: t.pri, note: t.note }); }}>
              <option value="">Choose to fill the form…</option>
              {TEMPLATES.map((t) => <option key={t.label} value={t.label}>{t.label}</option>)}
            </select>
          </label>
          <label className="hb-f">Title<input className="yk-in" maxLength={80} value={edit.title} onChange={(e) => set('title', e.target.value)} /></label>
          <label className="hb-f">Note (optional)<input className="yk-in" maxLength={200} value={edit.note} onChange={(e) => set('note', e.target.value)} /></label>
          <div className="hb-grid">
            <label className="hb-f">Category
              <select className="yk-in" value={edit.cat} onChange={(e) => set('cat', e.target.value as RCat)}>
                <option value="trading">Trading</option><option value="financial">Financial</option><option value="calendar">Economic event</option><option value="reminder">Personal</option>
              </select>
            </label>
            <label className="hb-f">Priority
              <select className="yk-in" value={edit.pri} onChange={(e) => set('pri', e.target.value as Pri)}>
                {PRIS.map((x) => <option key={x.id} value={x.id}>{x.label}{x.id === 'critical' ? ' (alarm sound)' : ''}</option>)}
              </select>
            </label>
          </div>
          <label className="hb-f">Repeat
            <select className="yk-in" value={edit.rec} onChange={(e) => set('rec', e.target.value as Rec)}>
              <option value="once">Once</option><option value="daily">Every day</option><option value="weekdays">Weekdays (Mon to Fri)</option>
              <option value="weekly">Chosen days of the week</option><option value="everyN">Every few days</option>
            </select>
          </label>
          {edit.rec === 'weekly' && (
            <div className="hb-days" role="group" aria-label="Days of the week">
              {DAYS.map((d, i) => (
                <button key={d} type="button" aria-pressed={edit.days.includes(i + 1)} className={'hb-day' + (edit.days.includes(i + 1) ? ' is-on' : '')}
                  onClick={() => set('days', edit.days.includes(i + 1) ? edit.days.filter((x) => x !== i + 1) : [...edit.days, i + 1].sort())}>{d}</button>
              ))}
            </div>
          )}
          <div className="hb-grid">
            {(edit.rec === 'once' || edit.rec === 'everyN') && <label className="hb-f">{edit.rec === 'once' ? 'Date' : 'Starting on'}<input className="yk-in" type="date" value={edit.date} onChange={(e) => set('date', e.target.value)} /></label>}
            {edit.rec === 'everyN' && <label className="hb-f">Every (days)<input className="yk-in" type="number" min={1} max={60} value={edit.every} onChange={(e) => set('every', Math.min(60, Math.max(1, Number(e.target.value) || 1)))} /></label>}
            <label className="hb-f">Time<input className="yk-in" type="time" value={edit.time} onChange={(e) => set('time', e.target.value)} /></label>
            <label className="hb-f">Clock used
              <select className="yk-in" value={edit.zone} onChange={(e) => set('zone', e.target.value)}>
                {ZONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </div>
          {err && <p className="hb-err" role="alert">{err}</p>}
          <div className="yk-bar">
            <button type="button" className="yk-btn" onClick={save}>Save reminder</button>
            <button type="button" className="yk-ghost" onClick={() => { setEdit(null); setErr(''); }}>Cancel</button>
          </div>
        </section>
      )}
    </div>
  );
}
// yk-eof
