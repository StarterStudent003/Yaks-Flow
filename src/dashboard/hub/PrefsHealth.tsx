import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CATS, PRIS } from './model';
import type { Pri } from './model';
import { setCat, setMinPri, useHubPrefs } from './prefs';
import { Switch } from '../kit';
import { requestNotifPermission } from '../smart/notifications/native';
import { openExactAlarmSettings } from '../wake/native';
import { getNewsCache, SOURCE_NAME } from '../news/feed';
import { data as headlineData } from '../headlines/store';
import { probe, useHealth } from './health';
import type { Probe } from './health';
import { getReminders } from './reminders';
import { useReminders } from './reminders';

export function PrefsPanel() {
  const p = useHubPrefs();
  return (
    <section className="yk-panel yk-t-silver">
      <strong>What reaches you</strong>
      <p className="yk-fhint">Switch a category off to stop its sound, pop-up and entry in the Notification Center. Critical alerts, such as a prop firm loss limit, can never be switched off.</p>
      <div className="hb-prefs">
        {CATS.map((c) => <Switch key={c.id} checked={!p.off.includes(c.id)} onChange={(v) => setCat(c.id, v)} label={c.label} hint={c.hint} />)}
      </div>
      <label className="hb-f">Lowest priority to show
        <select className="yk-in" value={p.minPri} onChange={(e) => setMinPri(e.target.value as Pri)}>
          {PRIS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      <p className="yk-fhint">Quiet hours, voice reading and system notifications are set in <Link to="/dashboard/settings">Settings</Link>. News alarm rules are on the <Link to="/dashboard/news">Economic News</Link> page.</p>
    </section>
  );
}

const ago = (t: number): string => {
  if (!t) return 'Never';
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'Just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago';
};

type Tone = 'good' | 'warn' | 'bad' | 'idle';
function Row({ label, value, tone, note }: { label: string; value: string; tone: Tone; note?: string }) {
  return (
    <li className="hb-hrow"><span><strong>{label}</strong>{note && <small>{note}</small>}</span><b className={'hb-pill is-' + tone}>{value}</b></li>
  );
}

export function HealthPanel() {
  const [p, setP] = useState<Probe | null>(null);
  const h = useHealth();
  const list = useReminders();
  const [busy, setBusy] = useState(false);
  const load = () => { void probe().then(setP); };
  useEffect(() => { load(); const t = window.setInterval(load, 8000); return () => window.clearInterval(t); }, [list]);

  const news = getNewsCache().fetchedAt;
  const heads = Math.max(0, ...Object.values(headlineData.use().src).map((x) => x.lastOk));
  const mine = getReminders().filter((r) => r.on).length;
  const delivered = p ? [...p.delivered].length : 0;
  return (
    <div className="hb-stack">
      <section className="yk-panel yk-t-aqua">
        <strong>Delivery health of this phone</strong>
        <ul className="hb-hlist">
          <Row label="Notification permission" tone={p?.permission === 'granted' ? 'good' : p?.permission === 'denied' ? 'bad' : 'warn'}
            value={!p ? '…' : p.permission === 'granted' ? 'Allowed' : p.permission === 'denied' ? 'Blocked' : p.permission === 'unsupported' ? 'Not supported' : 'Not asked yet'} />
          <Row label="Where reminders run" tone={p?.native ? 'good' : 'warn'} value={p?.native ? 'Android app' : 'Browser'}
            note={p?.native ? 'Reminders are handed to Android, so they ring with the app closed.' : 'A browser can only ring while the page is open.'} />
          {p?.native && <Row label="Exact alarms (Android 12 and newer)" tone={p.exact === 'needs' ? 'bad' : 'good'} value={p.exact === 'needs' ? 'Needs permission' : p.exact === 'ok' ? 'Allowed' : 'Not needed'}
            note="Without it Android may ring a few minutes late." />}
          <Row label="Reminders you switched on" tone="idle" value={String(mine)} />
          <Row label="Alarms waiting on the phone" tone={p?.native ? 'good' : 'idle'} value={p?.native ? String(p.pending.size) : 'Not available'} note="Counted from Android’s own list, including news alarms." />
          <Row label="Shown on this phone (confirmed)" tone="idle" value={p?.native ? String(delivered) : 'Not available'} note="Counted only from notifications Android still lists. A notification you swiped away is not counted, so this is never an over-count." />
          <Row label="Last scheduling run" tone={h.at === 0 ? 'idle' : h.ok ? 'good' : 'bad'} value={h.at === 0 ? 'Not yet' : h.ok ? 'OK, ' + ago(h.at) : 'Failed, ' + ago(h.at)} note={h.ok ? (h.at ? h.count + ' alarms placed' : undefined) : h.err} />
          <Row label="Last news download" tone={news ? 'good' : 'idle'} value={ago(news)} note={'Source: ' + SOURCE_NAME} />
          <Row label="Connection" tone={p?.online === false ? 'warn' : 'good'} value={p?.online === false ? 'Offline' : 'Online'} />
          <Row label="Last headlines read" tone={heads ? 'good' : 'idle'} value={ago(heads)} note="Central bank headlines, read only while the app is open." />
          <Row label="Server push (Firebase)" tone="idle" value="Not set up" note="Pushes from a server, such as breaking news while the app is closed, need Firebase and an internet connection. This is a later step." />
          <Row label="Device registration" tone="idle" value="Not needed yet" note="Only needed once server push exists." />
          <Row label="Failed notifications" tone={h.ok ? 'good' : 'bad'} value={h.ok ? '0 known' : '1 scheduling failure'} note="Android does not tell the app when a notification fails to appear, so only scheduling failures can be shown." />
        </ul>
        <div className="yk-bar">
          {p && p.permission !== 'granted' && p.permission !== 'unsupported' && (
            <button type="button" className="yk-btn" disabled={busy} onClick={() => { setBusy(true); void requestNotifPermission().then(() => { load(); setBusy(false); }); }}>Allow notifications</button>
          )}
          {p?.native && p.exact === 'needs' && <button type="button" className="yk-btn" onClick={() => { void openExactAlarmSettings(); }}>Allow exact alarms</button>}
          <button type="button" className="yk-ghost" onClick={load}>Check again</button>
        </div>
      </section>

      <section className="yk-panel yk-t-silver">
        <strong>What works without internet</strong>
        <ul className="hb-truth">
          <li><b className="hb-pill is-good">Works offline</b> Reminders you create here, on the Android app, even with the app closed and the screen locked. Android keeps them and rings them on time.</li>
          <li><b className="hb-pill is-good">Works offline</b> News alarms for events already downloaded. The alarm is set from the calendar the app fetched earlier.</li>
          <li><b className="hb-pill is-warn">Needs internet</b> Downloading the news calendar. A new event or headline cannot reach the phone while it is offline.</li>
          <li><b className="hb-pill is-warn">Needs internet</b> Server pushes. Not set up yet.</li>
          <li><b className="hb-pill is-warn">Browser only</b> A browser tab can notify only while it is open. Closed-tab scheduled alerts are not possible in browsers today, so install the Android app.</li>
          <li><b className="hb-pill is-warn">Phone settings</b> Battery saver, Do Not Disturb and app sleeping can delay or block any app. Allow exact alarms, and set the app to Unrestricted battery use.</li>
        </ul>
      </section>
    </div>
  );
}
// yk-eof
