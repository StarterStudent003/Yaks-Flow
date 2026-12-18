import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { NAV, pathFor } from './nav';
import type { Tone } from './nav';
import { dayStatus, useSetupStore } from './setup/store';
import { STATUS_LABEL } from './setup/config';
import { todayKey } from './setup/dates';
import { label as pairLabel } from './setup/instruments';
import { useFinance } from './finance/store';
import { balance } from './finance/calc';
import { fmt } from './finance/money';
import { LineChart } from './finance/charts';
import { Pill } from './kit';
import { VERDICT_LABEL } from './perfecta/engine';
import { usePerfecta } from './perfecta/store';
import { closedAtKey, fmtSigned, isClosed, mainCurrency, stats } from './journal/calc';
import { useJournal } from './journal/store';
import { SESSIONS, isOpenAt } from './market/sessions';
import { upcoming, useMarket } from './market/store';
import { useNewsSummary } from './news/summary';
import { evaluate } from './risk/watch';
import { useRules } from './risk/store';
import { discipline } from './tasks/score';
import { useTasks } from './tasks/store';
import './sections.css';

interface Card { slug: string; label: string; value: string; note: string; tone: Tone; }

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
function More({ to }: { to: string }) { return <Link to={to} className="yk-more">View <ArrowUpRight size={14} aria-hidden="true" /></Link>; }
function Head({ title, to }: { title: string; to: string }) {
  return <div className="yk-panel-head"><h2><i className="yk-dot" aria-hidden="true" />{title}</h2><More to={to} /></div>;
}

interface ForumInfo { unread: number; mentions: number; latest: string; }

export default function OverviewPage() {
  const { user, profile } = useAuth();
  const store = useSetupStore();
  const fin = useFinance();
  const { trades } = useJournal();
  const perf = usePerfecta();
  const tasks = useTasks();
  const market = useMarket();
  const nws = useNewsSummary();
  useRules();
  const [now, setNow] = useState<number>(() => Date.now());
  const [forum, setForum] = useState<ForumInfo | null | 'off'>(null);

  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(t); }, []);
  useEffect(() => {
    let dead = false;
    const load = () => {
      void import('./forum/backend').then(({ api }) => api.channels()).then((cs) => {
        if (dead) return;
        const latest = cs.filter((c) => c.last && c.unread > 0).sort((a, b) => (b.last?.created_at ?? '').localeCompare(a.last?.created_at ?? ''))[0];
        setForum({ unread: cs.reduce((n, c) => n + c.unread, 0), mentions: cs.reduce((n, c) => n + c.mention_unread, 0), latest: latest ? (latest.kind === 'dm' ? 'Private message' : '#' + latest.name) + ': ' + (latest.last?.snippet || 'New message') : '' });
      }).catch(() => { if (!dead) setForum('off'); });
    };
    load();
    const t = window.setInterval(load, 60000);
    return () => { dead = true; window.clearInterval(t); };
  }, []);

  const today = todayKey();
  const trading = fin.accounts.filter((a) => a.kind === 'trading');
  const firstCur = trading[0]?.currency;
  const capital = firstCur ? trading.filter((a) => a.currency === firstCur).reduce((n, a) => n + balance(a, fin.txs), 0) : null;
  const rk = evaluate();
  const curSafe = rk.base?.currency || mainCurrency(trades) || firstCur || '';
  const closedCur = trades.filter((t) => isClosed(t) && t.currency === curSafe);
  const todays = closedCur.filter((t) => closedAtKey(t) === today);
  const pnlToday = todays.reduce((n, t) => n + t.pnl, 0);
  const month = stats(closedCur.filter((t) => Date.parse(t.closedAt) >= now - 30 * 86400000));
  const openCount = trades.filter((t) => t.status === 'open').length;
  const dis = discipline();
  const day = store.days[today];
  const total = day?.setups.length ?? 0;
  const confirmed = day?.setups.filter((x) => x.status === 'confirmed').length ?? 0;
  const waiting = store.confirmed.length;
  const riskText = rk.worst === 'bad' ? 'Rule broken' : rk.worst === 'warn' ? 'Close to limit' : rk.worst === 'ok' ? 'Within limits' : 'Not set up';
  const riskBad = rk.items.filter((i) => i.level === 'bad' || i.level === 'warn');

  const CARDS: Card[] = [
    { slug: 'daily-setup', label: 'Today', value: STATUS_LABEL[dayStatus(day)], note: total === 0 ? 'No setup yet' : total + (total === 1 ? ' setup' : ' setups'), tone: 'purple' },
    { slug: 'daily-setup', label: 'Setups', value: confirmed + ' / ' + total, note: 'Confirmed today', tone: 'purple' },
    { slug: 'analysis-perfecta', label: 'Analysis', value: String(waiting), note: waiting === 0 ? 'Nothing waiting' : 'Confirmed, awaiting validation', tone: 'aqua' },
    { slug: 'finance', label: 'Accounts', value: String(fin.accounts.length), note: fin.accounts.length === 0 ? 'None added yet' : trading.length + ' trading, ' + (fin.accounts.length - trading.length) + ' other', tone: 'purple' },
    { slug: 'finance', label: 'Trading capital', value: capital === null || !firstCur ? '—' : fmt(capital, firstCur), note: capital === null ? 'Add a trading account' : 'From your entries', tone: 'aqua' },
    { slug: 'trade-journal', label: 'Profit / loss today', value: todays.length === 0 ? '—' : fmtSigned(pnlToday, curSafe), note: todays.length === 0 ? 'No closed trades' : todays.length + (todays.length === 1 ? ' closed trade' : ' closed trades'), tone: pnlToday < 0 ? 'red' : 'aqua' },
    { slug: 'reports', label: 'Win rate, 30 days', value: month.winRate === null ? '—' : Math.round(month.winRate * 100) + '%', note: month.count === 0 ? 'No closed trades' : month.count + (month.count === 1 ? ' trade' : ' trades'), tone: 'aqua' },
    { slug: 'trade-journal', label: 'Open trades', value: String(openCount), note: openCount === 0 ? 'Nothing running' : 'Still running', tone: 'purple' },
    { slug: 'risk-management', label: 'Risk', value: riskText, note: riskBad.length > 0 ? riskBad[0].label : rk.base ? 'All rules checked' : 'Set a balance or account', tone: rk.worst === 'bad' ? 'red' : 'silver' },
    { slug: 'tasks', label: 'Discipline, 7 days', value: dis.score === null ? '—' : dis.score + ' / 100', note: dis.score === null ? 'Tick the checklist to start' : 'From your checklist, journal and risk', tone: 'purple' },
    { slug: 'news', label: 'Next big news', value: nws.next ? nws.countdown : '—', note: nws.next ? (nws.next.currency + ' ' + nws.next.title).slice(0, 46) : nws.has ? 'No high-impact news ahead' : 'Open News to load the calendar', tone: 'red' },
    { slug: 'news', label: 'High impact today', value: nws.has ? String(nws.todayHigh) : '—', note: nws.has ? 'High-impact releases' : 'Not loaded yet', tone: 'red' },
  ];
  const name = profile?.full_name || (user?.email ?? '').split('@')[0];
  const date = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

  const curve = useMemo(() => stats(closedCur).series, [closedCur]);
  const recent = useMemo(() => trades.slice().sort((a, b) => (b.closedAt || b.openedAt).localeCompare(a.closedAt || a.openedAt)).slice(0, 6), [trades]);
  const events = upcoming(market.events, now, 4);
  const openSessions = SESSIONS.filter((s) => isOpenAt(new Date(now), s)).map((s) => s.name);
  const reports = perf.reports.slice(0, 4);
  const routines = tasks.routines;
  const doneToday = tasks.done[today] ?? [];
  const routineDone = routines.filter((r) => doneToday.includes(r.id)).length;
  const openTasks = tasks.tasks.filter((t) => !t.done).sort((a, b) => Number(b.high) - Number(a.high) || (a.due || '9').localeCompare(b.due || '9')).slice(0, 4);

  return (
    <div className="yk-page">
      <div className="yk-hero">
        <h1>{greeting()}{name ? ', ' + name : ''}</h1>
        <span className="yk-chip">{date}</span>
      </div>

      <section className="yk-cards" aria-label="Summary">
        {CARDS.map((c) => {
          const Icon = NAV.find((n) => n.slug === c.slug)!.icon;
          return (
            <Link key={c.label} to={pathFor(c.slug)} className={'yk-kpi yk-t-' + c.tone}>
              <div className="yk-kpi-top"><span className="yk-ico"><Icon size={20} aria-hidden="true" /></span><ArrowUpRight className="yk-go" size={18} aria-hidden="true" /></div>
              <span className="yk-kpi-label">{c.label}</span>
              <span className="yk-kpi-value">{c.value}</span>
              <span className="yk-kpi-note">{c.note}</span>
            </Link>
          );
        })}
      </section>

      <section className="yk-row">
        <div className="yk-panel yk-t-aqua yk-grow2">
          <Head title="Equity curve" to={pathFor('reports')} />
          {curve.length < 2 ? <div className="yk-empty yk-empty-chart"><span>{curve.length === 0 ? 'No closed trades yet' : 'The curve starts after your second closed trade'}</span></div>
            : <LineChart label={'Cumulative trading result in ' + curSafe} points={curve} />}
        </div>
        <div className="yk-panel yk-t-purple yk-grow1">
          <Head title="Market" to={pathFor('market-intelligence')} />
          <p className="yk-fhint" style={{ margin: 0 }}>{openSessions.length > 0 ? 'Open now: ' + openSessions.join(', ') : 'All main sessions are closed.'}</p>
          {events.length === 0 ? <div className="yk-empty"><span>No events of yours coming up. The full calendar is in Market.</span></div> : (
            <ul className="fin-mini">{events.map((e) => <li key={e.id}><span>{e.title}<br /><small>{new Date(e.at).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · {e.currency}</small></span><strong>{e.impact}</strong></li>)}</ul>
          )}
        </div>
      </section>

      <section className="yk-row">
        <div className="yk-panel yk-t-silver yk-grow2">
          <Head title="Recent trades" to={pathFor('trade-journal')} />
          <div className="yk-tablewrap">
            <table className="yk-table">
              <thead><tr><th>Date</th><th>Pair</th><th>Side</th><th className="r">P/L</th></tr></thead>
              <tbody>{recent.length === 0 ? <tr><td colSpan={4} className="yk-empty-cell">No trades yet</td></tr> : recent.map((t) => (
                <tr key={t.id}><td>{new Date(t.closedAt || t.openedAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}</td><td>{pairLabel(t.pair)}</td><td>{t.direction === 'buy' ? 'Buy' : 'Sell'}</td>
                  <td className="r">{isClosed(t) ? <span className={t.pnl > 0 ? 'sx-pos' : t.pnl < 0 ? 'sx-neg' : ''}>{fmtSigned(t.pnl, t.currency)}</span> : 'Running'}</td></tr>))}</tbody>
            </table>
          </div>
        </div>
        <div className="yk-panel yk-t-purple yk-grow1">
          <Head title="Analysis reports" to={pathFor('analysis-perfecta')} />
          {reports.length === 0 ? <div className="yk-empty"><span>No reports yet</span></div> : (
            <ul className="fin-mini">{reports.map((r) => <li key={r.id}><span>{pairLabel(r.pair)} {r.direction}<br /><small>{r.date}</small></span><Pill tone={r.verdict === 'pass' ? 'ok' : r.verdict === 'fail' ? 'bad' : 'warn'}>{VERDICT_LABEL[r.verdict]} · {r.score}%</Pill></li>)}</ul>
          )}
        </div>
      </section>

      <section className="yk-row">
        <div className="yk-panel yk-t-aqua yk-grow1">
          <Head title="Tasks" to={pathFor('tasks')} />
          {routines.length === 0 && openTasks.length === 0 ? <div className="yk-empty"><span>No tasks or checklist yet</span></div> : (
            <>
              {routines.length > 0 && <p className="yk-fhint" style={{ margin: 0 }}>Checklist today: <strong>{routineDone} of {routines.length}</strong></p>}
              {openTasks.length > 0 && <ul className="fin-mini">{openTasks.map((t) => <li key={t.id}><span>{t.title}</span><small>{t.due ? (t.due < today ? 'Overdue' : t.due.slice(5)) : t.high ? 'High' : ''}</small></li>)}</ul>}
            </>
          )}
        </div>
        <div className="yk-panel yk-t-silver yk-grow1">
          <Head title="Forum" to={pathFor('forum')} />
          {forum === null ? <div className="yk-empty"><span>Checking the forum…</span></div>
            : forum === 'off' ? <div className="yk-empty"><span>Open the forum to see new posts</span></div>
            : forum.unread === 0 ? <div className="yk-empty"><span>You are all caught up</span></div>
            : <><p className="sx-big" style={{ margin: 0 }}>{forum.unread}</p><p className="yk-fhint" style={{ margin: 0 }}>unread{forum.mentions > 0 ? ' · ' + forum.mentions + (forum.mentions === 1 ? ' mention' : ' mentions') : ''}</p>{forum.latest && <p className="yk-fhint" style={{ margin: 0 }}>{forum.latest}</p>}</>}
        </div>
      </section>
    </div>
  );
}
// yk-eof
