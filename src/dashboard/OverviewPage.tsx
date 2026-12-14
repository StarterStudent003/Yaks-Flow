import { Link } from 'react-router-dom';

interface Card { label: string; value: string; note: string; to: string; cta: string; tone: 'red' | 'purple' | 'grey'; }

const CARDS: Card[] = [
  { label: "Today's trading status", value: 'Not started', note: 'No daily setup saved for today.', to: '/dashboard/daily-setup', cta: 'Open Daily Setup Center', tone: 'red' },
  { label: 'Daily setup progress', value: '0 setups', note: 'Build and confirm a setup to track progress here.', to: '/dashboard/daily-setup', cta: 'Plan your day', tone: 'purple' },
  { label: 'Analysis Perfecta results', value: 'No reports', note: 'Rule-based validation reports will appear here.', to: '/dashboard/analysis-perfecta', cta: 'Open Analysis Perfecta', tone: 'purple' },
  { label: 'Active trading accounts', value: '0', note: 'Trading accounts are added under Finance.', to: '/dashboard/finance', cta: 'Open Finance', tone: 'red' },
  { label: 'Recorded trading capital', value: 'Not recorded', note: 'Manually recorded figures only, not a verified broker balance.', to: '/dashboard/finance', cta: 'Open Finance', tone: 'grey' },
  { label: "Today's profit or loss", value: 'No records', note: 'Shown only from closed trades you save.', to: '/dashboard/trade-journal', cta: 'Open Trade Journal', tone: 'grey' },
];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function Empty({ children }: { children: string }) {
  return <p className="yk-empty">{children}</p>;
}

export default function OverviewPage() {
  return (
    <div className="yk-page">
      <section className="yk-hero">
        <h1>{greeting()}, welcome back</h1>
        <p>Your trading workspace at a glance. Figures appear here only from records you save. Nothing on this page is sample data.</p>
      </section>

      <section className="yk-cards" aria-label="Summary">
        {CARDS.map((c) => (
          <Link key={c.label} to={c.to} className={'yk-card yk-tone-' + c.tone}>
            <span className="yk-card-label">{c.label}</span>
            <span className="yk-card-value">{c.value}</span>
            <span className="yk-card-note">{c.note}</span>
            <span className="yk-card-cta">{c.cta}</span>
          </Link>
        ))}
      </section>

      <section className="yk-row">
        <div className="yk-panel yk-grow2">
          <div className="yk-panel-head"><h2>Equity curve</h2><span>Calculated from recorded trades</span></div>
          <div className="yk-chart-empty">
            <strong>No closed trades recorded yet</strong>
            <span>Your equity curve and drawdown will draw here once trades are saved in the Trade Journal.</span>
          </div>
        </div>
        <div className="yk-panel yk-grow1">
          <div className="yk-panel-head"><h2>Upcoming economic events</h2></div>
          <div className="yk-chart-empty">
            <strong>Calendar data not yet configured</strong>
            <span>A calendar provider must be chosen and its key added before events can show. No figures are invented.</span>
          </div>
        </div>
      </section>

      <section className="yk-row">
        <div className="yk-panel yk-grow2">
          <div className="yk-panel-head"><h2>Recent trades</h2><Link to="/dashboard/trade-journal">Trade Journal</Link></div>
          <div className="yk-tablewrap">
            <table className="yk-table">
              <thead><tr><th>Date</th><th>Pair</th><th>Side</th><th>Result</th><th className="r">P/L</th></tr></thead>
              <tbody><tr><td colSpan={5} className="yk-empty-cell">No trades recorded yet. Completed trades will list here.</td></tr></tbody>
            </table>
          </div>
        </div>
        <div className="yk-panel yk-grow1">
          <div className="yk-panel-head"><h2>Recent analysis reports</h2><Link to="/dashboard/analysis-perfecta">Analysis Perfecta</Link></div>
          <Empty>No validation reports yet. Confirm a setup, then send it to Analysis Perfecta.</Empty>
        </div>
      </section>

      <section className="yk-row">
        <div className="yk-panel yk-grow1">
          <div className="yk-panel-head"><h2>Tasks and reminders</h2><Link to="/dashboard/tasks">Discipline</Link></div>
          <Empty>No tasks for today. Add a pre-market routine to build a discipline score.</Empty>
        </div>
        <div className="yk-panel yk-grow1">
          <div className="yk-panel-head"><h2>Recent forum activity</h2><Link to="/dashboard/forum">Forum</Link></div>
          <Empty>No announcements or posts yet.</Empty>
        </div>
      </section>
    </div>
  );
}
// yk-eof
