import { useEffect, useState } from 'react';
import { CalendarDays, Clock, LineChart as LineIcon, NotebookPen, Trash2 } from 'lucide-react';
import Shell, { useTab } from '../shell';
import { Field } from '../kit';
import { usePrefs, useResolvedTheme } from '../prefs';
import TradingViewWidget from '../setup/TradingViewWidget';
import { todayKey } from '../setup/dates';
import { usePairs } from '../setup/pairs';
import { label as pairLabel } from '../setup/instruments';
import { CURRENCIES } from '../setup/config';
import { fromLocalInput, toLocalInput } from '../journal/store';
import { SESSIONS, clock, fmtMinutes, isOpenAt, minutesToChange } from './sessions';
import { addEvent, addNote, deleteEvent, deleteNote, upcoming, useMarket } from './store';
import type { Impact } from './store';
import '../setup/setup.css';

const TABS = [
  { id: 'calendar', label: 'Calendar', icon: CalendarDays }, { id: 'sessions', label: 'Sessions', icon: Clock },
  { id: 'rates', label: 'Rates', icon: LineIcon }, { id: 'notes', label: 'Notes & events', icon: NotebookPen },
] as const;

const BASE = 'https://s3.tradingview.com/external-embedding/';
const CCY = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];

function Calendar() {
  const prefs = usePrefs();
  const theme = useResolvedTheme(prefs.theme);
  const [imp, setImp] = useState<string>('0,1');
  return (
    <>
      <div className="sx-bar">
        <Field label="Impact shown"><select className="yk-in" value={imp} onChange={(e) => setImp(e.target.value)}>
          <option value="1">High impact only</option><option value="0,1">Medium and high</option><option value="-1,0,1">All events</option></select></Field>
      </div>
      <div className="sx-frame">
        <TradingViewWidget src={BASE + 'embed-widget-events.js'} title="Economic calendar" linkLabel="Economic calendar" linkHref="https://www.tradingview.com/economic-calendar/"
          config={{ colorTheme: theme, isTransparent: true, width: '100%', height: '100%', locale: 'en', importanceFilter: imp, countryFilter: 'us,eu,gb,jp,au,ca,ch,nz' }} />
      </div>
      <p className="yk-fhint">Live from TradingView. Times follow your device clock. Add your own reminders under Notes & events.</p>
    </>
  );
}

function Sessions() {
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(t); }, []);
  const rows = SESSIONS.map((s) => ({ s, open: isOpenAt(now, s), ch: minutesToChange(now, s) }));
  const lon = rows.find((r) => r.s.name === 'London')?.open; const ny = rows.find((r) => r.s.name === 'New York')?.open;
  const weekend = [0, 6].includes(now.getUTCDay()) && !rows.some((r) => r.open);
  return (
    <>
      <p className="yk-fhint">Your time: <strong>{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>. Hours are worked out from each city’s own clock, so daylight saving is included.</p>
      <div className="sx-sess">
        {rows.map((r) => (
          <div key={r.s.name} className={r.open ? 'is-open' : ''}>
            <strong>{r.s.name}</strong>
            <span className={'sx-lvl ' + (r.open ? 'ok' : 'off')} style={{ alignSelf: 'flex-start' }}>{r.open ? 'Open' : 'Closed'}</span>
            <small>{clock(now, r.s.tz)} local · {String(r.s.open).padStart(2, '0')}:00 to {String(r.s.close).padStart(2, '0')}:00</small>
            <small>{r.ch.minutes === null ? '' : (r.open ? 'Closes in ' : 'Opens in ') + fmtMinutes(r.ch.minutes)}</small>
          </div>
        ))}
      </div>
      {lon && ny && <p className="yk-fhint">London and New York overlap now, usually the busiest period.</p>}
      {weekend && <p className="yk-fhint">The forex market is closed for the weekend.</p>}
    </>
  );
}

function Rates() {
  const prefs = usePrefs();
  const theme = useResolvedTheme(prefs.theme);
  const cfg = { colorTheme: theme, isTransparent: true, width: '100%', height: '100%', locale: 'en', currencies: CCY };
  return (
    <>
      <h3 className="fin-h">Cross rates</h3>
      <div className="sx-frame is-short"><TradingViewWidget src={BASE + 'embed-widget-forex-cross-rates.js'} title="Cross rates" linkLabel="Forex cross rates" linkHref="https://www.tradingview.com/markets/currencies/rates-major/" config={cfg} /></div>
      <h3 className="fin-h">Currency strength map</h3>
      <div className="sx-frame is-short"><TradingViewWidget src={BASE + 'embed-widget-forex-heat-map.js'} title="Forex heat map" linkLabel="Forex heat map" linkHref="https://www.tradingview.com/forex-heatmap/" config={cfg} /></div>
      <p className="yk-fhint">Live from TradingView. Prices are not copied into this app.</p>
    </>
  );
}

function Notes() {
  const { events, notes } = useMarket();
  const pairs = usePairs();
  const [now] = useState<number>(() => Date.now());
  const [t, setT] = useState<string>('');
  const [at, setAt] = useState<string>(() => toLocalInput(new Date(Date.now() + 3600000).toISOString()));
  const [imp, setImp] = useState<Impact>('medium');
  const [cur, setCur] = useState<string>('USD');
  const [en, setEn] = useState<string>('');
  const [nt, setNt] = useState<string>('');
  const [nb, setNb] = useState<string>('');
  const [np, setNp] = useState<string>('');
  const [err, setErr] = useState<string>('');
  const up = upcoming(events, now, 50);
  const past = events.filter((e) => !up.includes(e)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20);
  const saveEvent = () => {
    const iso = fromLocalInput(at);
    if (t.trim() === '' || iso === '') { setErr('Give the event a title and a time.'); return; }
    addEvent({ title: t.trim().slice(0, 80), at: iso, impact: imp, currency: cur, note: en.trim() }); setT(''); setEn(''); setErr('');
  };
  return (
    <>
      <h3 className="fin-h">My events</h3>
      <div className="pf-form">
        <div className="yk-grid2">
          <Field label="Title"><input className="yk-in" value={t} maxLength={80} onChange={(e) => setT(e.target.value)} placeholder="US CPI, FOMC speech…" /></Field>
          <Field label="When"><input className="yk-in" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></Field>
          <Field label="Impact"><select className="yk-in" value={imp} onChange={(e) => setImp(e.target.value as Impact)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></Field>
          <Field label="Currency"><select className="yk-in" value={cur} onChange={(e) => setCur(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        </div>
        <Field label="Note (optional)" wide><input className="yk-in" value={en} maxLength={160} onChange={(e) => setEn(e.target.value)} /></Field>
        {err && <p className="yk-errmsg" role="alert">{err}</p>}
        <div className="yk-actions"><button type="button" className="yk-btn" onClick={saveEvent}>Add event</button></div>
      </div>
      {up.length === 0 ? <p className="yk-fhint">No upcoming events. They also show on the Overview.</p> : (
        <ul className="sx-list">{up.map((e) => (
          <li key={e.id} className="sx-row" style={{ cursor: 'default' }}>
            <span><strong>{e.title}</strong><br /><small>{new Date(e.at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {e.currency}{e.note ? ' · ' + e.note : ''}</small></span>
            <span className="sx-r"><span className={'sx-lvl ' + (e.impact === 'high' ? 'bad' : e.impact === 'medium' ? 'warn' : 'off')}>{e.impact}</span> <button type="button" className="yk-iconbtn" aria-label={'Remove ' + e.title} onClick={() => deleteEvent(e.id)}><Trash2 size={15} aria-hidden="true" /></button></span>
          </li>))}</ul>
      )}
      {past.length > 0 && <details><summary className="yk-fhint">Past events ({past.length})</summary>
        <ul className="sx-list">{past.map((e) => <li key={e.id} className="sx-row" style={{ cursor: 'default', opacity: 0.7 }}><span><strong>{e.title}</strong><br /><small>{new Date(e.at).toLocaleString()}</small></span><button type="button" className="yk-iconbtn" aria-label={'Remove ' + e.title} onClick={() => deleteEvent(e.id)}><Trash2 size={15} aria-hidden="true" /></button></li>)}</ul></details>}

      <h3 className="fin-h">Market notes</h3>
      <div className="pf-form">
        <div className="yk-grid2">
          <Field label="Title"><input className="yk-in" value={nt} maxLength={80} onChange={(e) => setNt(e.target.value)} placeholder="Gold into NFP" /></Field>
          <Field label="Pair (optional)"><select className="yk-in" value={np} onChange={(e) => setNp(e.target.value)}><option value="">General</option>{pairs.map((p) => <option key={p} value={p}>{pairLabel(p)}</option>)}</select></Field>
        </div>
        <Field label="Note" wide><textarea className="yk-in" value={nb} maxLength={2000} onChange={(e) => setNb(e.target.value)} /></Field>
        <div className="yk-actions"><button type="button" className="yk-btn" disabled={nt.trim() === '' || nb.trim() === ''} onClick={() => { addNote({ date: todayKey(), pair: np, title: nt.trim(), body: nb.trim() }); setNt(''); setNb(''); }}>Save note</button></div>
      </div>
      {notes.length === 0 ? <p className="yk-fhint">No notes yet.</p> : (
        <ul className="sx-list">{notes.slice(0, 100).map((n) => (
          <li key={n.id} className="sx-detail">
            <div className="yk-bar"><strong>{n.title}</strong><span className="yk-grow" /><small>{n.date}{n.pair ? ' · ' + pairLabel(n.pair) : ''}</small>
              <button type="button" className="yk-iconbtn" aria-label={'Delete note ' + n.title} onClick={() => deleteNote(n.id)}><Trash2 size={15} aria-hidden="true" /></button></div>
            <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{n.body}</p>
          </li>))}</ul>
      )}
    </>
  );
}

export default function MarketPage() {
  const [tab, go] = useTab(TABS);
  return (
    <Shell title="Market Intelligence" lead="Economic calendar, trading sessions and your own market notes." tabs={TABS} tab={tab} onTab={go} tone="aqua">
      {tab === 'calendar' && <Calendar />}
      {tab === 'sessions' && <Sessions />}
      {tab === 'rates' && <Rates />}
      {tab === 'notes' && <Notes />}
    </Shell>
  );
}
// yk-eof
