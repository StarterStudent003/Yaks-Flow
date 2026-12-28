import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Newspaper, AlarmClock, Bell, BellOff, BellRing, Building2, CalendarOff, CircleDot, Flame, Home, LineChart, RefreshCw, Smile, Ship, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Shell, { useTab } from '../shell';
import { Pill, Seg, Switch } from '../kit';
import { usePairs } from '../setup/pairs';
import { useSmart } from '../smart/core/store';
import { isNative } from '../smart/core/native';
import { notifPermission, pendingCount, requestNotifPermission, testNewsAlarm } from '../smart/notifications/native';
import type { PermState } from '../smart/notifications/native';
import { IMPACT_BARS, IMPACT_LABEL, categoryOf, currenciesOfPairs, fmtCountdown } from './classify';
import type { Cat, CatId, Impact } from './classify';
import { SOURCE_NAME, refreshNews, useNewsCache, useNewsStatus } from './feed';
import type { NewsEvent } from './feed';
import { wantsAlarm } from './plan';
import { PATTERNS, setNews, setOverride, useNewsSettings } from './store';
import type { PatternId } from './store';
import HeadlinesPanel from '../headlines/HeadlinesPanel';
import { EventRead } from '../market/MarketRead';
import { PRESETS, asSource, getFavourite } from '../live/presets';
import { player, usePlayer } from '../live/playerStore';
import { speak, stopSpeaking } from '../smart/voice/speak';
import { setTap, useTap } from './tap';
import './news.css';

const TABS = [{ id: 'news', label: 'News', icon: Flame }, { id: 'headlines', label: 'Headlines', icon: Newspaper }, { id: 'alarms', label: 'Alarms', icon: AlarmClock }] as const;
const ICON: Record<CatId, LucideIcon> = { inflation: Flame, jobs: Users, bank: Building2, growth: LineChart, housing: Home, trade: Ship, sentiment: Smile, other: CircleDot, holiday: CalendarOff };

const hm = (t: number): string => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function dayLabel(t: number, now: number): string {
  const d = new Date(t); const n = new Date(now);
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); const b = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
  const diff = Math.round((a - b) / 86400000);
  const base = d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' });
  return diff === 0 ? 'Today · ' + base : diff === 1 ? 'Tomorrow · ' + base : diff === -1 ? 'Yesterday · ' + base : base;
}
function when(e: NewsEvent, now: number): string {
  if (e.impact === 'holiday') return 'All day';
  const d = e.at - now;
  if (d > 0) return 'in ' + fmtCountdown(d);
  if (d > -30 * 60000) return 'Just released';
  return 'Done';
}

function Bars({ impact }: { impact: Impact }) {
  const n = IMPACT_BARS[impact];
  return <span className="nw-bars" aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} style={{ height: 6 + i * 4 }} />)}</span>;
}
function Badge({ impact }: { impact: Impact }) {
  return <span className={'nw-badge is-' + impact}><Bars impact={impact} />{IMPACT_LABEL[impact]}</span>;
}

function Card({ e, now, cat, ring, on, onToggle, reading, onOpen }: { e: NewsEvent; now: number; cat: Cat; ring: boolean; on: boolean; onToggle: () => void; reading: boolean; onOpen: () => void }) {
  const Icon = ICON[cat.id];
  const past = e.impact !== 'holiday' && e.at < now - 30 * 60000;
  const soon = e.at >= now && e.at - now < 60 * 60000 && e.impact !== 'holiday';
  return (
    <li className={'nw-card is-' + e.impact + (past ? ' is-past' : '') + (soon ? ' is-soon' : '') + (reading ? ' is-reading' : '')}>
      <div className="nw-time"><b>{e.impact === 'holiday' ? '-' : hm(e.at)}</b><span className={'nw-when' + (soon ? ' is-hot' : '')}>{when(e, now)}</span></div>
      <div className="nw-main is-tap" role="button" tabIndex={0} aria-pressed={reading} aria-label={(reading ? 'Stop reading: ' : 'Read aloud: ') + e.title}
        onClick={onOpen} onKeyDown={(k) => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); onOpen(); } }}>
        <div className="nw-top"><span className="nw-cur">{e.currency}</span><Badge impact={e.impact} /></div>
        <h3>{e.title}</h3>
        <p className="nw-cat"><Icon size={15} aria-hidden="true" /> {cat.label}{reading && <b className="nw-rd"> · Reading…</b>}</p>
        {e.impact !== 'holiday' && (e.forecast || e.previous) && (
          <div className="nw-facts">
            <span><small>Forecast</small><b>{e.forecast || '-'}</b></span>
            <span><small>Previous</small><b>{e.previous || '-'}</b></span>
          </div>
        )}
      </div>
      {e.impact !== 'holiday' && !past && (
        <button type="button" className={'nw-bell' + (on ? ' is-on' : '')} aria-pressed={on} aria-label={(on ? 'Alarm on for ' : 'Set an alarm for ') + e.title}
          onClick={onToggle} title={on ? 'Alarm on. Tap to turn off.' : 'Tap to set an alarm'}>
          {on ? <BellRing size={22} aria-hidden="true" /> : ring ? <Bell size={22} aria-hidden="true" /> : <BellOff size={22} aria-hidden="true" />}
        </button>
      )}
      {e.impact !== 'holiday' && <EventRead title={e.title} currency={e.currency} forecast={e.forecast} />}
    </li>
  );
}

function NewsTab() {
  const cache = useNewsCache();
  const st = useNewsStatus();
  const set = useNewsSettings();
  const pairs = usePairs();
  const [now, setNow] = useState<number>(() => Date.now());
  const [level, setLevel] = useState<'high' | 'medium' | 'all'>('medium');
  const [mineOnly, setMineOnly] = useState<boolean>(true);
  const [past, setPast] = useState<boolean>(false);
  const [guide, setGuide] = useState<boolean>(false);
  const tap = useTap();
  const smart = useSmart();
  const pl = usePlayer();
  const [reading, setReading] = useState<string>('');
  useEffect(() => { void refreshNews(false); }, []);
  useEffect(() => () => { void stopSpeaking(); }, []);
  const open = (e: NewsEvent): void => {
    if (reading === e.id) { void stopSpeaking(); setReading(''); return; }
    if (tap.video && !pl.current) { player.play(asSource(PRESETS.find((x) => x.ref === getFavourite()) ?? PRESETS[0])); player.mode('mini'); }
    if (!tap.read) return;
    const c = categoryOf(e.title, e.impact);
    const parts = [(e.currency !== 'ALL' ? e.currency + '. ' : '') + e.title + '.', e.impact === 'holiday' ? 'A bank holiday.' : IMPACT_LABEL[e.impact] + '.', when(e, Date.now()) + '.'];
    if (e.impact !== 'holiday' && e.forecast) parts.push('Forecast ' + e.forecast + '.');
    if (e.impact !== 'holiday' && e.previous) parts.push('Previous ' + e.previous + '.');
    parts.push(c.why + '.');
    setReading(e.id);
    void speak(parts.join(' ').replace(/\.\./g, '.'), { lang: smart.voiceLang, rate: smart.speakRate, flush: true }).finally(() => { setReading((x) => (x === e.id ? '' : x)); });
  };
  const hot = cache.events.some((e) => e.impact !== 'holiday' && e.at > now && e.at - now < 15 * 60000);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), hot ? 1000 : 20000); return () => window.clearInterval(t); }, [hot]);

  const mine = useMemo(() => currenciesOfPairs(pairs), [pairs]);
  const list = useMemo(() => cache.events.filter((e) => {
    if (e.impact === 'holiday') return level === 'all' && (!mineOnly || mine.size === 0 || mine.has(e.currency) || e.currency === 'ALL');
    if (level === 'high' && e.impact !== 'high') return false;
    if (level === 'medium' && e.impact === 'low') return false;
    if (mineOnly && mine.size > 0 && e.currency !== 'ALL' && !mine.has(e.currency)) return false;
    if (!past && e.at < now - 30 * 60000) return false;
    return true;
  }), [cache.events, level, mineOnly, mine, past, now]);

  const next = useMemo(() => cache.events.find((e) => e.impact === 'high' && e.at >= now - 60000 && (!mineOnly || mine.size === 0 || e.currency === 'ALL' || mine.has(e.currency))) ?? null, [cache.events, mineOnly, mine, now]);
  const groups = useMemo(() => {
    const g: { key: string; label: string; items: NewsEvent[] }[] = [];
    for (const e of list) {
      const k = new Date(e.at).toDateString();
      const last = g[g.length - 1];
      if (last && last.key === k) last.items.push(e); else g.push({ key: k, label: dayLabel(e.at, now), items: [e] });
    }
    return g;
  }, [list, now]);
  const age = cache.fetchedAt ? Math.max(0, Math.round((now - cache.fetchedAt) / 60000)) : 0;

  return (
    <>
      {next ? (
        <section className="nw-hero" aria-label="Next high-impact news">
          <small>NEXT BIG NEWS</small>
          <div className="nw-count">{next.at <= now ? 'NOW' : fmtCountdown(next.at - now)}</div>
          <h2>{next.currency !== 'ALL' && <span className="nw-cur">{next.currency}</span>} {next.title}</h2>
          <p>{hm(next.at)} · {categoryOf(next.title, next.impact).why}</p>
          <div className="nw-hero-row">
            <Badge impact="high" />
            <button type="button" className={'nw-bell nw-bell-hero' + (wantsAlarm(next, set, mine) ? ' is-on' : '')} aria-pressed={wantsAlarm(next, set, mine)} aria-label="Toggle alarm for the next big news"
              onClick={() => { if (!set.alarms) setNews({ alarms: true }); setOverride(next.id, !wantsAlarm(next, { ...set, alarms: true }, mine)); }}>
              {wantsAlarm(next, set, mine) ? <><BellRing size={20} aria-hidden="true" /> Alarm on</> : <><Bell size={20} aria-hidden="true" /> Set alarm</>}
            </button>
          </div>
        </section>
      ) : (
        <section className="nw-hero is-calm"><small>NEXT BIG NEWS</small><h2>{cache.events.length ? 'No high-impact news coming up' : 'No news loaded yet'}</h2><p>{cache.events.length ? 'Nothing important in your list right now. Check back or widen the filter.' : 'Press Refresh to load this week\u2019s calendar.'}</p></section>
      )}

      <div className="nw-filters">
        <Seg<'high' | 'medium' | 'all'> label="Importance" value={level} onChange={setLevel} options={[{ value: 'high', label: 'High only' }, { value: 'medium', label: 'High + Medium' }, { value: 'all', label: 'Everything' }]} />
        <Seg<string> label="Currencies" value={mineOnly ? 'mine' : 'all'} onChange={(v) => setMineOnly(v === 'mine')} options={[{ value: 'mine', label: 'My pairs' + (mine.size ? ' (' + [...mine].join(' ') + ')' : '') }, { value: 'all', label: 'All' }]} />
      </div>

      <div className="nw-status" role="status">
        <span>{cache.fetchedAt ? 'Updated ' + (age < 1 ? 'just now' : age < 60 ? age + ' min ago' : Math.round(age / 60) + ' h ago') : 'Not loaded yet'} · {SOURCE_NAME}</span>
        <button type="button" className="yk-btn" disabled={st.busy} onClick={() => { void refreshNews(true); }}><RefreshCw size={16} aria-hidden="true" /> {st.busy ? 'Loading…' : 'Refresh'}</button>
      </div>
      {st.error && <div className="sm-msg" role="alert">{st.error}{cache.events.length > 0 ? ' Showing the last saved calendar.' : ''}</div>}

      <div className="nw-taps">
        <p className="sm-note">Tap any news to hear it read out loud. Tap it again to stop.</p>
        <Switch checked={tap.read} onChange={(v) => setTap({ read: v })} label="Read the news aloud when I tap it" />
        <Switch checked={tap.video} onChange={(v) => setTap({ video: v })} label="Start the live news video when I tap" hint="Only starts if no video is playing already." />
      </div>
      <div className="nw-tools">
        <button type="button" className="nw-link" onClick={() => setPast((v) => !v)}>{past ? 'Hide finished news' : 'Show finished news'}</button>
        <button type="button" className="nw-link" onClick={() => setGuide((v) => !v)} aria-expanded={guide}>{guide ? 'Hide guide' : 'How to read this page'}</button>
      </div>
      {guide && (
        <div className="nw-guide">
          <div><Badge impact="high" /><span>Can move prices a lot in seconds. Many traders stay out or take extra care.</span></div>
          <div><Badge impact="medium" /><span>Can move prices a little. Worth knowing about.</span></div>
          <div><Badge impact="low" /><span>Usually a small effect.</span></div>
          <div><Badge impact="holiday" /><span>A bank holiday. Markets for that currency may be quiet.</span></div>
          <p>Forecast is what analysts expect. Previous is the last result. The feed does not include the final result, so check the news source when it is released. Times are in your own time zone.</p>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="yk-empty"><span>{cache.events.length === 0 ? (st.busy ? 'Loading the calendar…' : 'Nothing to show yet. Press Refresh.') : 'No news matches these filters.'}</span></div>
      ) : groups.map((g) => (
        <section key={g.key} className="nw-day" aria-label={g.label}>
          <h3 className="nw-dayh">{g.label}</h3>
          <ul className="nw-list">
            {g.items.map((e) => {
              const on = wantsAlarm(e, set, mine);
              return <Card key={e.id} e={e} now={now} cat={categoryOf(e.title, e.impact)} ring={set.alarms} on={on}
                onToggle={() => { if (!set.alarms) setNews({ alarms: true }); setOverride(e.id, !wantsAlarm(e, { ...set, alarms: true }, mine)); }}
                reading={reading === e.id} onOpen={() => open(e)} />;
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

function AlarmsTab() {
  const set = useNewsSettings();
  const smart = useSmart();
  const native = isNative();
  const [perm, setPerm] = useState<PermState>('prompt');
  const [waiting, setWaiting] = useState<number>(0);
  const [note, setNote] = useState<string>('');
  useEffect(() => { void notifPermission().then(setPerm); }, []);
  useEffect(() => { const t = window.setTimeout(() => { void pendingCount().then(setWaiting); }, 1500); return () => window.clearTimeout(t); }, [set, perm]);

  const allow = async () => {
    const r = await requestNotifPermission(); setPerm(r);
    if (r === 'granted') setNews({ alarms: true });
    else setNote(native ? 'Notifications are blocked. Open Android Settings, Apps, Yaks Trading Flow, Notifications and allow them.' : 'Notifications are blocked for this site in the browser settings.');
  };
  const test = async () => { const ok = await testNewsAlarm(5); setNote(ok ? 'The test alarm arrives in 5 seconds. Lock the screen or leave the app to hear it properly.' : 'Allow notifications first.'); };

  return (
    <>
      <p className="sm-note">Pick which news should ring. Alarms reach you even when the app is closed. Open the app at least every few days so the next ones are scheduled.</p>
      <div className="sm-row">
        <Pill tone={perm === 'granted' ? 'ok' : perm === 'denied' ? 'bad' : 'warn'}>{perm === 'granted' ? 'Notifications allowed' : perm === 'denied' ? 'Notifications blocked' : perm === 'unsupported' ? 'Not supported here' : 'Not allowed yet'}</Pill>
        {perm !== 'granted' && perm !== 'unsupported' && <button type="button" className="yk-btn" onClick={() => { void allow(); }}>Allow notifications</button>}
        {perm === 'granted' && <button type="button" className="yk-btn" onClick={() => { void test(); }}><AlarmClock size={16} aria-hidden="true" /> Test a loud alarm</button>}
      </div>
      <Switch checked={set.alarms} onChange={(v) => setNews({ alarms: v })} label="News alarms" hint="The master switch. Off means no news alarms at all." />
      <h3 className="sm-h">Which news</h3>
      <Switch checked={set.high} onChange={(v) => setNews({ high: v })} label="High impact" hint="Rings like an alarm, with long strong vibration, even on silent." />
      <Switch checked={set.medium} onChange={(v) => setNews({ medium: v })} label="Medium impact" hint="A softer reminder with vibration." />
      <Switch checked={set.low} onChange={(v) => setNews({ low: v })} label="Low impact" hint="A softer reminder with vibration." />
      <Switch checked={set.mine} onChange={(v) => setNews({ mine: v })} label="Only my currencies" hint="Uses the currencies in your pairs (XAUUSD counts as USD). Turn off to hear about every country." />
      <p className="sm-note">You can still tap the bell on any single news to add or remove it, whatever these switches say.</p>
      <h3 className="sm-h">How often to remind me</h3>
      <Seg<PatternId> label="Reminder pattern" value={set.pattern} onChange={(v) => setNews({ pattern: v })}
        options={(Object.keys(PATTERNS) as PatternId[]).map((k) => ({ value: k, label: PATTERNS[k].label }))} />
      <p className="sm-note">{PATTERNS[set.pattern].note}.</p>
      <Switch checked={set.quiet} onChange={(v) => setNews({ quiet: v })} label="Respect quiet hours"
        hint={smart.quietOn ? 'Skips alarms during your quiet hours (' + smart.quietFrom + ' to ' + smart.quietTo + ').' : 'Quiet hours are off. You can set them in Settings, Smart.'} />
      {native && <p className="sm-note">{waiting} alarm{waiting === 1 ? '' : 's'} and reminder{waiting === 1 ? '' : 's'} scheduled on this phone for the next 4 days.</p>}
      {note && <div className="sm-msg" role="status">{note}</div>}
      <h3 className="sm-h">If an alarm does not ring</h3>
      <ul className="sm-ex">
        <li>Android Settings, Apps, Yaks Trading Flow, Battery: choose Unrestricted.</li>
        <li>Same place, Notifications: keep "News alarms (high impact)" on with sound and vibration.</li>
        <li>On Tecno, Infinix, Xiaomi, Oppo and similar phones, also allow Auto-start for the app.</li>
        <li>Do Not Disturb can silence alarms. Allow the app, or turn it off.</li>
      </ul>
      <p className="sm-note">Alarms ring and vibrate and show on the lock screen. They do not take over the screen like a phone call.</p>
      <p className="sm-note"><Link to="/dashboard/settings">Quiet hours and other notification settings</Link></p>
    </>
  );
}

export default function NewsPage() {
  const [tab, go] = useTab(TABS);
  return (
    <Shell title="Economic News" lead="Every important news release, in plain words, with alarms you can trust." tabs={TABS} tab={tab} onTab={go} tone="red">
      <div className="nw-page">{tab === 'news' ? <NewsTab /> : tab === 'headlines' ? <HeadlinesPanel /> : <AlarmsTab />}</div>
    </Shell>
  );
}
// yk-eof
