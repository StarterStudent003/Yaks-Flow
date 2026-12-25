import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Switch } from '../kit';
import { usePairs } from '../setup/pairs';
import { useSmart } from '../smart/core/store';
import { isNative } from '../smart/core/native';
import { HCATS, IMP_LABEL, catLabel } from './classify';
import type { HCat, Imp } from './classify';
import { activePreset, matchesView, PRESETS } from './rules';
import { SOURCES } from './sources';
import { CURRENCIES, alertRule, data, view } from './store';
import type { HItem, Rule } from './store';
import { STALE_MS, refreshHeadlines, useBusy } from './sync';
import './headlines.css';

const IMPS: Imp[] = ['low', 'normal', 'high', 'critical'];
const clock = (t: number): string => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const ago = (t: number, now: number): string => { const m = Math.round((now - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };

function toggle<T>(list: T[], v: T): T[] { return list.includes(v) ? list.filter((x) => x !== v) : [...list, v]; }

function RuleEditor({ r, onChange, label }: { r: Rule; onChange: (p: Partial<Rule>) => void; label: string }) {
  return (
    <div className="hl-rule">
      <strong className="hl-lbl">Currencies</strong>
      <div className="hl-chips" role="group" aria-label={label + ' currencies'}>
        {CURRENCIES.map((c) => <button key={c} type="button" className={'hl-chip' + (r.currencies.includes(c) ? ' is-on' : '')} aria-pressed={r.currencies.includes(c)} onClick={() => onChange({ currencies: toggle(r.currencies, c) })}>{c}</button>)}
      </div>
      <strong className="hl-lbl">Topics</strong>
      <div className="hl-chips" role="group" aria-label={label + ' topics'}>
        {HCATS.map((c) => <button key={c.id} type="button" className={'hl-chip' + (r.cats.includes(c.id) ? ' is-on' : '')} aria-pressed={r.cats.includes(c.id)} onClick={() => onChange({ cats: toggle<HCat>(r.cats, c.id) })}>{c.label}</button>)}
      </div>
      <label className="hl-sel"><span>Lowest priority</span>
        <select className="yk-in" value={r.minImp} onChange={(e) => onChange({ minImp: e.target.value as Imp })} aria-label={label + ' lowest priority'}>
          {IMPS.map((i) => <option key={i} value={i}>{IMP_LABEL[i]}</option>)}
        </select>
      </label>
      <Switch checked={r.mine} onChange={(v) => onChange({ mine: v })} label="Only my pairs" hint="Uses the currencies in the pairs you follow." />
      <p className="yk-fhint">Empty currency or topic chips mean all of them.</p>
    </div>
  );
}

function Row({ i, now }: { i: HItem; now: number }) {
  const late = i.received - i.published > 30 * 60000;
  return (
    <li className="hl-item">
      <div className="hl-tags">
        <span className="hl-cur">{i.currency}</span>
        <span className={'hl-imp hl-imp-' + i.imp}>{IMP_LABEL[i.imp]}</span>
        <span className="hl-cat">{catLabel(i.cat)}</span>
        {now - i.published <= 30 * 60000 && <span className="hl-new">Breaking</span>}
      </div>
      <Link className="hl-title" to={'/dashboard/news/headline/' + encodeURIComponent(i.id)}>{i.title}</Link>
      <a className="hl-ext" href={i.link} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} aria-hidden="true" /> Open at the source</a>
      <div className="hl-meta">
        <span>{SOURCES.find((s) => s.id === i.sourceId)?.org ?? i.sourceId}</span>
        <span>Published {clock(i.published)}</span>
        <span>Received {clock(i.received)}{late ? ' (later than published)' : ''}</span>
        <span>Last seen in feed {ago(i.updated, now)}</span>
      </div>
    </li>
  );
}

export default function HeadlinesPanel() {
  const d = data.use();
  const v = view.use();
  const a = alertRule.use();
  const smart = useSmart();
  const pairs = usePairs();
  const busy = useBusy();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { void refreshHeadlines(false); const t = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(t); }, []);
  const shown = useMemo(() => d.items.filter((i) => matchesView(i, v, pairs, now)), [d.items, v, pairs, now]);
  const preset = activePreset(v);
  const lastOk = Math.max(0, ...Object.values(d.src).map((s) => s.lastOk));
  const failed = SOURCES.filter((s) => d.src[s.id]?.error);
  const web = !isNative();

  return (
    <div className="hl">
      <div className="hl-bar">
        <p className="yk-fhint">Official headlines from central banks, in the words the banks published. {lastOk ? 'Last read ' + ago(lastOk, now) + '.' : 'Not read yet.'}</p>
        <button type="button" className="yk-btn" disabled={busy.busy} onClick={() => { void refreshHeadlines(true); }}><RefreshCw size={16} aria-hidden="true" /> {busy.busy ? 'Reading…' : 'Refresh'}</button>
      </div>

      {failed.length > 0 && <div className="hl-warn" role="status">{failed.length === SOURCES.length ? 'No source could be read right now.' : failed.length + ' of ' + SOURCES.length + ' sources could not be read.'} {web ? 'Browsers often block these sites; the Android app can read them.' : 'Showing what was read earlier.'}</div>}

      <div className="hl-chips" role="group" aria-label="Quick filters">
        {PRESETS.map((p) => <button key={p.id} type="button" className={'hl-chip' + (preset === p.id ? ' is-on' : '')} aria-pressed={preset === p.id} onClick={() => view.set((x) => ({ ...x, ...p.set }))}>{p.label}</button>)}
      </div>
      <details className="hl-more"><summary>More filters</summary>
        <RuleEditor label="View" r={v} onChange={(p) => view.set((x) => ({ ...x, ...p }))} />
      </details>

      {shown.length === 0 ? (
        <div className="yk-empty" role="status">
          {d.items.length === 0
            ? (lastOk ? 'The sources have no recent headlines.' : web ? 'No headlines yet. This browser could not read the sources. The Android app can.' : 'No headlines yet. Tap Refresh when you are online.')
            : 'No headlines match these filters.'}
        </div>
      ) : <ul className="hl-list">{shown.slice(0, 60).map((i) => <Row key={i.id} i={i} now={now} />)}</ul>}

      <h3 className="hl-h">Headline alerts</h3>
      <Switch checked={a.on} onChange={(x) => alertRule.set((p) => ({ ...p, on: x }))} label="Alert me about new headlines" hint="Only headlines that match the rules below. They appear in Notifications, Market news." />
      {a.on && (
        <>
          <RuleEditor label="Alert" r={a} onChange={(p) => alertRule.set((x) => ({ ...x, ...p }))} />
          <Switch checked={a.quiet} onChange={(x) => alertRule.set((p) => ({ ...p, quiet: x }))} label="Respect quiet hours" hint={smart.quietOn ? 'No phone notification between ' + smart.quietFrom + ' and ' + smart.quietTo + '. The headline still waits in Notifications.' : 'Quiet hours are off. Set them in Settings, Smart.'} />
          <p className="yk-fhint">Alerts are created only while the app is open and reading the sources, about every 15 minutes. Closed-app news alerts need a server push, which is not set up yet.</p>
        </>
      )}

      <h3 className="hl-h">Sources</h3>
      <ul className="hl-src">
        {SOURCES.map((s) => {
          const x = d.src[s.id];
          const state = !x || !x.lastTry ? 'never' : x.error ? 'outage' : now - x.lastOk > STALE_MS ? 'delayed' : 'ok';
          const label = { never: 'Not read yet', outage: 'Cannot be read', delayed: 'Delayed', ok: 'Working' }[state];
          return (
            <li key={s.id}>
              <div><strong>{s.name}</strong> <span className="hl-cur">{s.currency}</span></div>
              <span className={'hl-st hl-st-' + state}>{label}</span>
              <div className="yk-fhint">{x?.lastOk ? 'Last read ' + clock(x.lastOk) + '. ' : ''}{x?.error ? x.error : s.note}</div>
            </li>
          );
        })}
      </ul>
      <p className="yk-fhint">Not covered yet: Japan, Canada, Switzerland and New Zealand. General forex and world news need a licensed news provider, so none is shown rather than made up. A headline's priority comes from keywords in its title, not from any claim about price.</p>
    </div>
  );
}
// yk-eof
