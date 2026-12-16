import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { TYPE_LABEL, balance, csvCell, effect, monthSummary } from './calc';
import { fmt, plain } from './money';
import { useFinance } from './store';
import { Field } from '../kit';

export default function StatementsTab() {
  const { accounts, txs } = useFinance();
  const [accId, setAccId] = useState<string>('');
  const [month, setMonth] = useState<string>(new Date().toISOString().slice(0, 7));
  const acc = accounts.find((a) => a.id === accId) ?? accounts[0];
  const rows = useMemo(() => {
    if (!acc) return [];
    return txs.filter((t) => t.date.startsWith(month) && (t.accountId === acc.id || t.toAccountId === acc.id))
      .sort((a, b) => (a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)));
  }, [txs, acc, month]);
  if (!acc) return <div className="yk-empty pf-empty"><span>Add an account first.</span></div>;

  const before = balance(acc, txs.filter((t) => t.date < month + '-01'));
  let run = before;
  const lines = rows.map((t) => { const e = effect(t, acc.id); run += e; return { t, e, run }; });
  const sum = monthSummary(txs, [acc.id], month);

  const csv = () => {
    const head = ['Date', 'Type', 'Category', 'Note', 'Amount', 'Balance'].map(csvCell).join(',');
    const body = lines.map((l) => [l.t.date, TYPE_LABEL[l.t.type], l.t.category, l.t.note, plain(l.e), plain(l.run)].map(csvCell).join(','));
    const url = URL.createObjectURL(new Blob([[head, ...body].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'statement-' + acc.name.replace(/[^A-Za-z0-9]+/g, '-') + '-' + month + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div className="fin-statement">
      <div className="yk-bar fin-noprint">
        <Field label="Account"><select className="yk-in" value={acc.id} onChange={(e) => setAccId(e.target.value)}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <Field label="Month"><input className="yk-in" type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></Field>
        <span className="yk-grow" />
        <button type="button" className="yk-ghost" onClick={csv} disabled={lines.length === 0}><Download size={16} aria-hidden="true" /> CSV</button>
        <button type="button" className="yk-ghost" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print</button>
      </div>
      <h3 className="fin-h">{acc.name} · {month}</h3>
      <div className="pf-metrics">
        <div><small>Opening</small><strong>{fmt(before, acc.currency)}</strong></div>
        <div><small>Money in</small><strong className="fin-pos">{fmt(lines.filter((l) => l.e > 0).reduce((s, l) => s + l.e, 0), acc.currency)}</strong></div>
        <div><small>Money out</small><strong>{fmt(-lines.filter((l) => l.e < 0).reduce((s, l) => s + l.e, 0), acc.currency)}</strong></div>
        <div><small>Closing</small><strong>{fmt(run, acc.currency)}</strong></div>
      </div>
      {acc.kind !== 'trading' && sum.expense > 0 && <p className="yk-fhint">Spent {fmt(sum.expense, acc.currency)}; the biggest category was {Object.entries(sum.byCategory).sort((a, b) => b[1] - a[1])[0][0]}.</p>}
      {lines.length === 0 ? <div className="yk-empty pf-empty"><span>No entries in this month.</span></div> : (
        <div className="yk-tablewrap">
          <table className="yk-table">
            <thead><tr><th>Date</th><th>Details</th><th className="r">Amount</th><th className="r">Balance</th></tr></thead>
            <tbody>{lines.map((l) => (
              <tr key={l.t.id}><td>{l.t.date}</td><td>{TYPE_LABEL[l.t.type]}{l.t.category ? ' · ' + l.t.category : ''}{l.t.note ? ' · ' + l.t.note : ''}</td>
                <td className={'r ' + (l.e < 0 ? 'fin-neg' : 'fin-pos')}>{plain(l.e)}</td><td className="r">{plain(l.run)}</td></tr>))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
// yk-eof
