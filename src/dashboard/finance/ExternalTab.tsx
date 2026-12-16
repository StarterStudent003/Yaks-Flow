import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { balance, budgetUsed, monthSummary } from './calc';
import { fmt, parseMoney } from './money';
import { Meter } from './charts';
import { AccountForm, EXPENSE_CATS, TxForm } from './forms';
import { deleteAccount, deleteBudget, setBudget, useFinance } from './store';
import { Field } from '../kit';

const monthNow = (): string => new Date().toISOString().slice(0, 7);

export default function ExternalTab() {
  const { accounts, txs, budgets } = useFinance();
  const mine = accounts.filter((a) => a.kind !== 'trading');
  const [mode, setMode] = useState<'' | 'account' | 'tx'>('');
  const [ask, setAsk] = useState<string>('');
  const [bc, setBc] = useState<string>(EXPENSE_CATS[0]);
  const [bl, setBl] = useState<string>('');
  const [bcur, setBcur] = useState<string>('');
  const [berr, setBerr] = useState<string>('');
  const month = monthNow();
  const currencies = Array.from(new Set(mine.map((a) => a.currency)));
  const useCur = bcur || currencies[0] || 'NGN';

  return (
    <>
      <p className="yk-fhint">External finance is your personal and business money, kept apart from trading capital. Everything here is what you enter yourself.</p>
      <div className="pf-brokers">
        {mine.map((a) => (
          <div key={a.id} className="pf-broker fin-acc">
            <span className="pf-item-txt"><strong>{a.name}</strong><small>{a.kind === 'business' ? 'Business' : 'Personal'} · {fmt(balance(a, txs), a.currency)}</small></span>
            {ask === a.id
              ? <button type="button" className="yk-btn" onClick={() => { deleteAccount(a.id); setAsk(''); }}>Delete</button>
              : <button type="button" className="yk-iconbtn" aria-label={'Delete ' + a.name} onClick={() => setAsk(a.id)}><Trash2 size={16} aria-hidden="true" /></button>}
          </div>
        ))}
        <button type="button" className="pf-broker is-add" onClick={() => setMode('account')}><Plus size={20} aria-hidden="true" /> Add account</button>
      </div>
      {mode === 'account' && <AccountForm kinds={['personal', 'business']} onDone={() => setMode('')} />}
      {mine.length > 0 && mode !== 'account' && (mode === 'tx'
        ? <TxForm accounts={mine} all={accounts} onDone={() => setMode('')} />
        : <div className="yk-actions"><button type="button" className="yk-btn" onClick={() => setMode('tx')}><Plus size={17} aria-hidden="true" /> Add income or expense</button></div>)}

      {currencies.map((c) => {
        const ids = mine.filter((a) => a.currency === c).map((a) => a.id);
        const s = monthSummary(txs, ids, month);
        const cats = Object.entries(s.byCategory).sort((a, b) => b[1] - a[1]);
        return (
          <section key={c} className="pf-bcard">
            <h3 className="fin-h">This month in {c}</h3>
            <div className="pf-metrics">
              <div><small>Income</small><strong className="fin-pos">{fmt(s.income, c)}</strong></div>
              <div><small>Spent</small><strong>{fmt(s.expense, c)}</strong></div>
              <div><small>Left over</small><strong className={s.net < 0 ? 'fin-neg' : 'fin-pos'}>{fmt(s.net, c)}</strong></div>
              <div><small>Saved</small><strong>{s.income > 0 ? Math.round((s.net / s.income) * 100) + '%' : '—'}</strong></div>
            </div>
            {cats.length === 0 ? <p className="yk-fhint">No spending recorded this month.</p>
              : cats.map(([k, v]) => <Meter key={k} label={k} value={fmt(v, c)} of={s.expense > 0 ? v / s.expense : 0} tone="ok" />)}
          </section>
        );
      })}

      {mine.length > 0 && (
        <section className="pf-bcard">
          <h3 className="fin-h">Monthly budgets</h3>
          {budgets.length === 0 && <p className="yk-fhint">Set a limit for a category and watch it fill up through the month.</p>}
          {budgets.map((b) => {
            const used = budgetUsed(b, accounts, txs, month);
            const r = b.limit > 0 ? used / b.limit : 0;
            return (
              <div key={b.id} className="fin-budget">
                <Meter label={b.category + ' (' + b.currency + ')'} value={fmt(used, b.currency) + ' of ' + fmt(b.limit, b.currency)} of={r} tone={r >= 1 ? 'bad' : r >= 0.8 ? 'warn' : 'ok'} />
                <button type="button" className="yk-iconbtn" aria-label={'Remove budget ' + b.category} onClick={() => deleteBudget(b.id)}><Trash2 size={15} aria-hidden="true" /></button>
              </div>
            );
          })}
          <div className="pf-upd">
            <Field label="Category"><select className="yk-in" value={bc} onChange={(e) => setBc(e.target.value)}>{EXPENSE_CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Currency"><select className="yk-in" value={useCur} onChange={(e) => setBcur(e.target.value)}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Monthly limit"><input className="yk-in" inputMode="decimal" value={bl} onChange={(e) => setBl(e.target.value)} /></Field>
            <button type="button" className="yk-ghost" onClick={() => { const n = parseMoney(bl); if (n === null) { setBerr('Enter a limit above 0.'); return; } setBerr(''); setBudget(bc, useCur, n); setBl(''); }}>Set budget</button>
          </div>
          {berr && <p className="yk-errmsg" role="alert">{berr}</p>}
        </section>
      )}
    </>
  );
}
// yk-eof
