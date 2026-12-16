import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { balance, tradingStats } from './calc';
import { fmt } from './money';
import { LineChart } from './charts';
import { AccountForm, TxForm } from './forms';
import { deleteAccount, useFinance } from './store';

export default function InternalTab() {
  const { accounts, txs } = useFinance();
  const mine = accounts.filter((a) => a.kind === 'trading');
  const [sel, setSel] = useState<string>('');
  const [mode, setMode] = useState<'' | 'account' | 'tx'>('');
  const [ask, setAsk] = useState<boolean>(false);
  const cur = mine.find((a) => a.id === sel) ?? mine[0];

  return (
    <>
      <p className="yk-fhint">Internal finance is your trading capital: what you put in, what you take out, and what trading made or lost. Enter your broker balances here by hand.</p>
      <div className="pf-brokers">
        {mine.map((a) => (
          <button key={a.id} type="button" className={'pf-broker' + (cur?.id === a.id ? ' is-on' : '')} aria-pressed={cur?.id === a.id} onClick={() => { setSel(a.id); setAsk(false); }}>
            <span className="pf-item-txt"><strong>{a.name}</strong><small>{fmt(balance(a, txs), a.currency)}</small></span>
          </button>
        ))}
        <button type="button" className="pf-broker is-add" onClick={() => setMode('account')}><Plus size={20} aria-hidden="true" /> Add trading account</button>
      </div>
      {mode === 'account' && <AccountForm kinds={['trading']} onDone={() => setMode('')} />}
      {mine.length === 0 && mode !== 'account' && <div className="yk-empty pf-empty"><span>No trading account yet. Add one to start tracking your capital.</span></div>}
      {cur && mode !== 'account' && (() => {
        const s = tradingStats(cur, txs);
        const c = cur.currency;
        return (
          <section className="pf-bcard">
            <div className="pf-metrics">
              <div><small>Capital now</small><strong>{fmt(s.capital, c)}</strong></div>
              <div><small>Put in</small><strong>{fmt(s.deposited, c)}</strong></div>
              <div><small>Taken out</small><strong>{fmt(s.withdrawn, c)}</strong></div>
              <div><small>Trading result</small><strong className={s.net < 0 ? 'fin-neg' : 'fin-pos'}>{fmt(s.net, c)}</strong></div>
            </div>
            <div className="pf-metrics">
              <div><small>Profits</small><strong>{fmt(s.profit, c)}</strong></div>
              <div><small>Losses</small><strong>{fmt(s.loss, c)}</strong></div>
              <div><small>Fees</small><strong>{fmt(s.fees, c)}</strong></div>
              <div><small>Return on money put in</small><strong>{s.returnPct === null ? '—' : s.returnPct + '%'}</strong></div>
            </div>
            <LineChart points={s.series} label={'Capital of ' + cur.name} />
            {mode === 'tx'
              ? <TxForm accounts={mine} all={accounts} defaultId={cur.id} onDone={() => setMode('')} />
              : <div className="yk-actions">
                  <button type="button" className="yk-btn" onClick={() => setMode('tx')}><Plus size={17} aria-hidden="true" /> Add entry</button>
                  <span className="yk-grow" />
                  {ask ? <button type="button" className="yk-btn" onClick={() => { deleteAccount(cur.id); setAsk(false); }}>Yes, delete account and its entries</button>
                    : <button type="button" className="yk-ghost is-danger" aria-label="Delete account" onClick={() => setAsk(true)}><Trash2 size={16} aria-hidden="true" /></button>}
                </div>}
          </section>
        );
      })()}
    </>
  );
}
// yk-eof
