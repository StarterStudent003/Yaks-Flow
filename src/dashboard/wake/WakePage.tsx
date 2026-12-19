import { useEffect, useMemo, useState } from 'react';
import { AlarmClock, BellRing, CalendarClock, ShieldAlert, Timer } from 'lucide-react';
import { Pill, Switch } from '../kit';
import { isNative } from '../smart/core/native';
import { notifPermission, requestNotifPermission } from '../smart/notifications/native';
import type { PermState } from '../smart/notifications/native';
import { exactAlarmState, openExactAlarmSettings, testWake, wakePending } from './native';
import type { ExactState } from './native';
import { OFFSETS, buildWake, clock12, dur, toMin, validSession, windowNow } from './plan';
import type { WakeSession } from './plan';
import { resetWake, setSession, setWake, useWake } from './store';
import { signal } from '../notify';
import './wake.css';

const WHY: Record<string, { when: string; why: string }> = {
  s1: { when: '6:00 to 8:00 AM', why: 'The quiet Asian range is already drawn. Liquidity builds toward the Frankfurt and London opens, so the first real move of the day often starts in this window.' },
  s2: { when: '11:00 AM to 1:00 PM', why: 'London is fully active, spreads are tight and moves are usually cleaner before New York wakes up.' },
  s3: { when: '3:30 to 4:00 PM', why: 'The New York open overlaps London: the most active stretch for gold and the dollar pairs. US data often lands just before, at 2:30 PM.' },
};
const TONE = ['#7544A8', '#00A3B8', '#C8192E'];
const NUDGES = [0, 10, 15, 20, 30];

function useNow(ms: number): number {
  const [n, setN] = useState<number>(Date.now());
  useEffect(() => { const t = window.setInterval(() => setN(Date.now()), ms); return () => window.clearInterval(t); }, [ms]);
  return n;
}
function hms(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400); const h = Math.floor((s % 86400) / 3600); const m = Math.floor((s % 3600) / 60); const x = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return (d > 0 ? d + 'd ' : '') + p(h) + ':' + p(m) + ':' + p(x);
}
const when = (at: number): string => new Date(at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });

function Card({ s, idx }: { s: WakeSession; idx: number }) {
  const ok = validSession(s);
  const [busy, setBusy] = useState<boolean>(false);
  const test = async () => {
    setBusy(true);
    const r = await testWake(idx, 10).catch(() => false);
    setBusy(false);
    signal(r ? 'tick' : 'warning', r ? 'Test alarm in 10 seconds. You can leave the app.' : 'Allow notifications first.', '', r ? 'silver' : 'red');
  };
  return (
    <section className={'wk-card' + (s.on ? '' : ' is-off')} style={{ ['--wk' as string]: TONE[idx] }} aria-label={s.name + ' session'}>
      <header>
        <div><small>SESSION {idx + 1}</small><h3>{s.name}</h3><p>{WHY[s.id].when} (Nigeria time)</p></div>
        <button type="button" role="switch" aria-checked={s.on} aria-label={'Remind me for ' + s.name} className={'yk-switch' + (s.on ? ' is-on' : '')} onClick={() => setSession(s.id, { on: !s.on })}><i aria-hidden="true" /></button>
      </header>
      <p className="wk-why">{WHY[s.id].why}</p>
      <div className="wk-times">
        <label><span>Analysis starts</span><input className="yk-in" type="time" value={s.analysis} onChange={(e) => e.target.value && setSession(s.id, { analysis: e.target.value })} /></label>
        <label><span>Entry opens</span><input className="yk-in" type="time" value={s.entry} onChange={(e) => e.target.value && setSession(s.id, { entry: e.target.value })} /></label>
        <label><span>Stop trading</span><input className="yk-in" type="time" value={s.end} onChange={(e) => e.target.value && setSession(s.id, { end: e.target.value })} /></label>
      </div>
      {!ok && <p className="wk-bad" role="alert">The three times must be in order: analysis, then entry, then stop. No alarms are set for this session until they are.</p>}
      <p className="wk-sec">Countdown before analysis ({s.offsets.length} reminders)</p>
      <div className="wk-chips" role="group" aria-label="Countdown reminders">
        {OFFSETS.map((o) => {
          const on = s.offsets.includes(o);
          return <button key={o} type="button" aria-pressed={on} className={on ? 'is-on' : ''} onClick={() => setSession(s.id, { offsets: on ? s.offsets.filter((x) => x !== o) : [...s.offsets, o].sort((a, b) => b - a) })}>{o >= 60 ? Math.floor(o / 60) + 'h' + (o % 60 ? ' ' + (o % 60) + 'm' : '') : o + 'm'}</button>;
        })}
      </div>
      <label className="wk-nudge"><span>While entry is open, remind me every</span>
        <select className="yk-in" value={s.nudge} onChange={(e) => setSession(s.id, { nudge: Number(e.target.value) })}>
          {NUDGES.map((n) => <option key={n} value={n}>{n === 0 ? 'never' : n + ' minutes'}</option>)}
        </select>
      </label>
      <ol className="wk-flow" aria-label="What rings">
        <li><b>{s.offsets.length}x</b> countdown, from {s.offsets.length ? dur(Math.max(...s.offsets)) : 'none'} to {s.offsets.length ? dur(Math.min(...s.offsets)) : 'none'} before</li>
        <li><b>{ok ? clock12(toMin(s.analysis)) : '-'}</b> analysis time</li>
        <li><b>{ok ? clock12(toMin(s.entry) - 5) : '-'}</b> finish analysis</li>
        <li><b>{ok ? clock12(toMin(s.entry)) : '-'}</b> entry time</li>
        <li><b>{ok ? clock12(toMin(s.end)) : '-'}</b> stop trading</li>
      </ol>
      <button type="button" className="wk-test" onClick={() => void test()} disabled={busy || !s.on}><BellRing size={16} aria-hidden="true" /> Test this alarm in 10 seconds</button>
    </section>
  );
}

function Strip({ now }: { now: number }) {
  const w = useWake();
  const wat = new Date(now + 3600000);
  const nowMin = wat.getUTCHours() * 60 + wat.getUTCMinutes();
  return (
    <div className="wk-strip" role="img" aria-label="Your three trading windows across the day, Nigeria time">
      <div className="wk-bar">
        {w.sessions.filter((s) => s.on && validSession(s)).map((s) => {
          const i = w.sessions.indexOf(s);
          return <i key={s.id} style={{ left: toMin(s.analysis) / 14.4 + '%', width: (toMin(s.end) - toMin(s.analysis)) / 14.4 + '%', background: TONE[i] }} title={s.name} />;
        })}
        <b style={{ left: nowMin / 14.4 + '%' }} aria-hidden="true" />
      </div>
      <div className="wk-ticks" aria-hidden="true">{['12 AM', '6 AM', '12 PM', '6 PM', '12 AM'].map((t, i) => <span key={i}>{t}</span>)}</div>
    </div>
  );
}

export default function WakePage() {
  const w = useWake();
  const now = useNow(1000);
  const [perm, setPerm] = useState<PermState>('prompt');
  const [exact, setExact] = useState<ExactState>('na');
  const [pending, setPending] = useState<number>(0);
  const native = isNative();
  const refresh = async () => { setPerm(await notifPermission()); setExact(await exactAlarmState()); setPending(await wakePending()); };
  useEffect(() => { void refresh(); const t = window.setInterval(() => void refresh(), 8000); return () => window.clearInterval(t); }, []);

  const key = JSON.stringify(w);
  const upcoming = useMemo(() => buildWake(w, Date.now(), 'dated', -new Date().getTimezoneOffset(), 4).sort((a, b) => (a.at ?? 0) - (b.at ?? 0)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, Math.floor(now / 60000)]);
  const next = upcoming[0];
  const cur = windowNow(w, now);
  const clockOff = new Date().getTimezoneOffset() === -60;

  return (
    <div className="wk-page">
      <section className={'wk-hero' + (cur ? ' is-live' : '')} aria-live="polite">
        <small>{cur ? 'SESSION OPEN NOW' : 'NEXT WAKE-UP'}</small>
        {!w.on ? <><h2>Wake-up reminders are off</h2><p>Switch them on below.</p></>
          : cur ? <>
            <h2>{cur.session.name}: {cur.stage === 'analysis' ? 'analysis time' : cur.stage === 'entry' ? 'entry window open' : 'closing soon'}</h2>
            <div className="wk-count" aria-label="Time left">{hms(cur.endsInMs)}</div>
            <p>until you stop trading ({clock12(toMin(cur.session.end))}). {cur.stage === 'analysis' ? 'Entry opens in ' + hms(cur.stageEndsInMs) + '.' : 'Take only validated setups.'}</p>
          </> : next ? <>
            <h2>{next.title}</h2>
            <div className="wk-count" aria-label="Countdown">{hms((next.at ?? now) - now)}</div>
            <p>{when(next.at ?? now)} (your phone clock). {next.body}</p>
          </> : <><h2>No reminders are waiting</h2><p>Turn a session on below.</p></>}
      </section>

      <Switch checked={w.on} onChange={(v) => setWake({ on: v })} label="Wake up for trading" hint="Master switch for all three sessions." />

      <div className="wk-status">
        <div><Pill tone={perm === 'granted' ? 'ok' : 'warn'}>{perm === 'granted' ? 'Notifications allowed' : perm === 'denied' ? 'Notifications blocked' : 'Notifications not allowed yet'}</Pill>
          {perm !== 'granted' && perm !== 'denied' && <button type="button" className="wk-link" onClick={() => void requestNotifPermission().then(refresh)}>Allow notifications</button>}</div>
        {native && <div><Pill tone={exact === 'ok' ? 'ok' : 'warn'}>{exact === 'ok' ? 'Exact alarms allowed' : 'Exact alarms not allowed'}</Pill>
          {exact === 'needs' && <button type="button" className="wk-link" onClick={() => void openExactAlarmSettings().then(refresh)}>Allow exact alarms</button>}</div>}
        {native && <div><Pill tone={pending > 0 ? 'ok' : 'info'}>{pending} alarms set on this phone</Pill></div>}
        {!native && <div><Pill tone="info">Browser: rings only while this page is open</Pill></div>}
      </div>
      {perm === 'denied' && <p className="wk-bad" role="alert">Notifications are blocked. Open the phone Settings, Apps, Yaks Trading Flow, Notifications and switch them on, or no alarm can ring.</p>}
      {!clockOff && <p className="wk-note" role="note">Your phone clock is not on Nigeria time. Times below are Nigeria time and are converted for your phone automatically.</p>}

      <Strip now={now} />

      {w.sessions.map((s, i) => <Card key={s.id} s={s} idx={i} />)}

      <section className="wk-card wk-plain" aria-label="Options">
        <Switch checked={w.weekdaysOnly} onChange={(v) => setWake({ weekdaysOnly: v })} label="Monday to Friday only" hint="The forex market is closed at the weekend." />
        <Switch checked={w.speak} onChange={(v) => setWake({ speak: v })} label="Read alarms aloud while the app is open" hint="Uses the voice from Settings. These alarms ignore your quiet hours on purpose." />
        <button type="button" className="wk-link" onClick={() => { resetWake(); signal('tick', 'Times put back to the suggested ones.', '', 'silver'); }}>Put back the suggested times</button>
      </section>

      <section className="wk-card wk-plain" aria-label="Next reminders">
        <h3><CalendarClock size={17} aria-hidden="true" /> Next reminders</h3>
        <ul className="wk-next">{upcoming.slice(0, 8).map((u) => <li key={u.id + ':' + u.at}><time>{when(u.at ?? 0)}</time><span>{u.title}</span></li>)}</ul>
        {upcoming.length === 0 && <p className="wk-muted">Nothing is scheduled.</p>}
      </section>

      <section className="wk-card wk-plain wk-help" aria-label="Make alarms reliable">
        <h3><ShieldAlert size={17} aria-hidden="true" /> So the phone does not skip them</h3>
        <ol>
          <li>Android Settings, Apps, Yaks Trading Flow, Battery: choose <b>Unrestricted</b>.</li>
          <li>Allow <b>Alarms and reminders</b> for the app (the button above does this).</li>
          <li>Notifications, then each Wake up channel: sound on and Alert (pop up).</li>
          <li>Volume: alarms use the <b>alarm</b> volume, not the media volume.</li>
          <li>Do Not Disturb can still silence them. Allow Yaks in its exceptions.</li>
        </ol>
        <p className="wk-muted"><Timer size={14} aria-hidden="true" /> The times follow the Nigeria clock. London and New York move by one hour when their clocks change (March, then October and November). If a market opens earlier or later, change the times above.</p>
        <p className="wk-muted"><AlarmClock size={14} aria-hidden="true" /> These are reminders for discipline. They do not predict the market or promise a result.</p>
      </section>
    </div>
  );
}
// yk-eof
