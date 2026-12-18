import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { TYPE_LABEL, effect } from './calc';
import { fmt } from './money';
import { TxForm } from './forms';
import { deleteTx, useFinance } from './store';
import { Field } from '../kit';
import RepeatChips from './RepeatChips';

export default function TransactionsTab() {
  const { accounts, txs } = useFinance();
  const [acc, setAcc] = useState<string>('');
  const [adding, setAdding] = useState<boolean>(false);
  const [ask, setAsk] = useState<string>('');
  const rows = useMemo(
    () => txs.filter((t) => !acc || t.accountId === acc || t.toAccountId === acc)
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date))).slice(0, 300),
    [txs, acc],
  );
  const name = (id: string): string => accounts.find((a) => a.id === id)?.name ?? 'Deleted account';

  if (accounts.length === 0) return <div className="yk-empty pf-empty"><span>Add an account under Internal or External first.</span></div>;
  return (
    <>
      <div className="yk-bar">
        <Field label="Account"><select className="yk-in" value={acc} onChange={(e) => setAcc(e.target.value)}>
          <option value="">All accounts</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <span className="yk-grow" />
        <button type="button" className="yk-btn" onClick={() => setAdding(!adding)}><Plus size={17} aria-hidden="true" /> Add entry</button>
      </div>
      <RepeatChips accountId={acc} />
      {adding && <TxForm accounts={accounts} all={accounts} defaultId={acc || undefined} onDone={() => setAdding(false)} />}
      {rows.length === 0 ? <div className="yk-empty pf-empty"><span>No entries yet.</span></div> : (
        <ul className="fin-rows">
          {rows.map((t) => {
            const a = accounts.find((x) => x.id === t.accountId);
            const e = acc ? effect(t, acc) : t.type === 'transfer' ? 0 : effect(t, t.accountId);
            return (
              <li key={t.id} className="fin-row">
                <span className="fin-date">{t.date.slice(5)}</span>
                <span className="pf-item-txt">
                  <strong>{TYPE_LABEL[t.type]}{t.category ? ' · ' + t.category : ''}</strong>
                  <small>{name(t.accountId)}{t.type === 'transfer' ? ' to ' + name(t.toAccountId) : ''}{t.note ? ' · ' + t.note : ''}</small>
                </span>
                <strong className={e < 0 ? 'fin-neg' : e > 0 ? 'fin-pos' : ''}>{fmt(t.type === 'transfer' && !acc ? t.amount : e, a?.currency ?? '')}</strong>
                {ask === t.id
                  ? <button type="button" className="yk-btn" onClick={() => { deleteTx(t.id); setAsk(''); }}>Delete</button>
                  : <button type="button" className="yk-iconbtn" aria-label="Delete entry" onClick={() => setAsk(t.id)}><Trash2 size={15} aria-hidden="true" /></button>}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
// yk-eof
