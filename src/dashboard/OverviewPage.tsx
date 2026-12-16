import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { NAV, pathFor } from './nav';
import type { Tone } from './nav';
import { dayStatus, useSetupStore } from './setup/store';
import { STATUS_LABEL } from './setup/config';
import { todayKey } from './setup/dates';
import { useFinance } from './finance/store';
import { balance } from './finance/calc';
import { fmt } from './finance/money';

interface Card { slug: string; label: string; value: string; note: string; tone: Tone; }

const PNL_CARD: Card = { slug: 'trade-journal', label: 'Profit / loss today', value: '—', note: 'No closed trades', tone: 'red' };

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function More({ to }: { to: string }) {
  return (
    <Link to={to} className="yk-more">View <ArrowUpRight size={14} aria-hidden="true" /></Link>
  );
}

function Head({ title, to }: { title: string; to: string }) {
  return (
    <div className="yk-panel-head">
      <h2><i className="yk-dot" aria-hidden="true" />{title}</h2>
      <More to={to} />
    </div>
  );
}

export default function OverviewPage() {
  const { user, profile } = useAuth();
  const store = useSetupStore();
  const fin = useFinance();
  const trading = fin.accounts.filter((a) => a.kind === 'trading');
  const firstCur = trading[0]?.currency;
  const capital = firstCur ? trading.filter((a) => a.currency === firstCur).reduce((n, a) => n + balance(a, fin.txs), 0) : null;
  const financeCards: Card[] = [
    { slug: 'finance', label: 'Accounts', value: String(fin.accounts.length), note: fin.accounts.length === 0 ? 'None added yet' : trading.length + ' trading, ' + (fin.accounts.length - trading.length) + ' other', tone: 'purple' },
    { slug: 'finance', label: 'Trading capital', value: capital === null || !firstCur ? '—' : fmt(capital, firstCur), note: capital === null ? 'Add a trading account' : 'From your entries', tone: 'aqua' },
  ];
  const today = store.days[todayKey()];
  const total = today?.setups.length ?? 0;
  const confirmed = today?.setups.filter((x) => x.status === 'confirmed').length ?? 0;
  const waiting = store.confirmed.length;
  const CARDS: Card[] = [
    { slug: 'daily-setup', label: 'Today', value: STATUS_LABEL[dayStatus(today)], note: total === 0 ? 'No setup yet' : total + (total === 1 ? ' setup' : ' setups'), tone: 'purple' },
    { slug: 'daily-setup', label: 'Setups', value: confirmed + ' / ' + total, note: 'Confirmed today', tone: 'purple' },
    { slug: 'analysis-perfecta', label: 'Analysis', value: String(waiting), note: waiting === 0 ? 'Nothing waiting' : 'Confirmed, awaiting validation', tone: 'aqua' },
    ...financeCards,
    PNL_CARD,
  ];
  const name = profile?.full_name || (user?.email ?? '').split('@')[0];
  const date = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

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
              <div className="yk-kpi-top">
                <span className="yk-ico"><Icon size={20} aria-hidden="true" /></span>
                <ArrowUpRight className="yk-go" size={18} aria-hidden="true" />
              </div>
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
          <div className="yk-empty yk-empty-chart">
            <svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 20H400M0 60H400M0 100H400" />
            </svg>
            <span>No trades yet</span>
          </div>
        </div>
        <div className="yk-panel yk-t-purple yk-grow1">
          <Head title="Economic events" to={pathFor('market-intelligence')} />
          <div className="yk-empty"><span>Calendar not set up</span></div>
        </div>
      </section>

      <section className="yk-row">
        <div className="yk-panel yk-t-silver yk-grow2">
          <Head title="Recent trades" to={pathFor('trade-journal')} />
          <div className="yk-tablewrap">
            <table className="yk-table">
              <thead><tr><th>Date</th><th>Pair</th><th>Side</th><th className="r">P/L</th></tr></thead>
              <tbody><tr><td colSpan={4} className="yk-empty-cell">No trades yet</td></tr></tbody>
            </table>
          </div>
        </div>
        <div className="yk-panel yk-t-purple yk-grow1">
          <Head title="Analysis reports" to={pathFor('analysis-perfecta')} />
          <div className="yk-empty"><span>No reports yet</span></div>
        </div>
      </section>

      <section className="yk-row">
        <div className="yk-panel yk-t-aqua yk-grow1">
          <Head title="Tasks" to={pathFor('tasks')} />
          <div className="yk-empty"><span>No tasks today</span></div>
        </div>
        <div className="yk-panel yk-t-silver yk-grow1">
          <Head title="Forum" to={pathFor('forum')} />
          <div className="yk-empty"><span>No posts yet</span></div>
        </div>
      </section>
    </div>
  );
}
// yk-eof
