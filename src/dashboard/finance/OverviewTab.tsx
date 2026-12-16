import { Link } from 'react-router-dom';
import { balance, monthSummary, totalsByCurrency } from './calc';
import { fmt } from './money';
import { useFinance } from './store';

export default function OverviewTab({ go }: { go: (t: string) => void }) {
  const { accounts, txs } = useFinance();
  const trading = accounts.filter((a) => a.kind === 'trading');
  const other = accounts.filter((a) => a.kind !== 'trading');
  const tt = totalsByCurrency(trading, txs);
  const ot = totalsByCurrency(other, txs);
  const month = new Date().toISOString().slice(0, 7);
  const cats = Array.from(new Set(other.map((a) => a.currency)));

  if (accounts.length === 0) {
    return (
      <div className="yk-empty pf-empty"><span>
        Start by adding a trading account under Internal, or a personal or business account under External.<br />
        <button type="button" className="yk-textbtn" onClick={() => go('internal')}>Add trading capital</button> · <button type="button" className="yk-textbtn" onClick={() => go('external')}>Add personal money</button>
      </span></div>
    );
  }
  return (
    <>
      <div className="fin-split">
        <section className="pf-bcard">
          <h3 className="fin-h">Trading capital (Internal)</h3>
          {Object.keys(tt).length === 0 ? <p className="yk-fhint">No trading account yet.</p> : Object.entries(tt).map(([c, v]) => <p key={c} className="fin-big">{fmt(v, c)}</p>)}
          <ul className="fin-mini">{trading.map((a) => <li key={a.id}><span>{a.name}</span><strong>{fmt(balance(a, txs), a.currency)}</strong></li>)}</ul>
        </section>
        <section className="pf-bcard">
          <h3 className="fin-h">Personal and business (External)</h3>
          {Object.keys(ot).length === 0 ? <p className="yk-fhint">No personal or business account yet.</p> : Object.entries(ot).map(([c, v]) => <p key={c} className="fin-big">{fmt(v, c)}</p>)}
          <ul className="fin-mini">{other.map((a) => <li key={a.id}><span>{a.name}</span><strong>{fmt(balance(a, txs), a.currency)}</strong></li>)}</ul>
        </section>
      </div>
      {cats.map((c) => {
        const s = monthSummary(txs, other.filter((a) => a.currency === c).map((a) => a.id), month);
        return (
          <div key={c} className="pf-metrics">
            <div><small>Income this month</small><strong className="fin-pos">{fmt(s.income, c)}</strong></div>
            <div><small>Spent this month</small><strong>{fmt(s.expense, c)}</strong></div>
            <div><small>Left over</small><strong className={s.net < 0 ? 'fin-neg' : 'fin-pos'}>{fmt(s.net, c)}</strong></div>
            <div><small>Currency</small><strong>{c}</strong></div>
          </div>
        );
      })}
      <p className="yk-fhint">Different currencies are never added together. <Link to="/dashboard/analysis-perfecta?tab=prop" className="yk-more">Prop firm accounts</Link> are tracked in Analysis Perfecta.</p>
    </>
  );
}
// yk-eof
