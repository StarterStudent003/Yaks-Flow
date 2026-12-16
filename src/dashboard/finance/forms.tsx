import { useState } from 'react';
import { Field } from '../kit';
import { todayKey } from '../setup/dates';
import { TYPES_FOR, TYPE_LABEL } from './calc';
import { parseMoney, parseMoneyOrZero } from './money';
import { addAccount, addTx } from './store';
import type { Account, Kind, TxType } from './types';

export const CURRENCIES_ALL = ['USD', 'NGN', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD', 'ZAR', 'GHS', 'KES'];
export const INCOME_CATS = ['Salary', 'Business', 'Trading withdrawal', 'Gift', 'Other'];
export const EXPENSE_CATS = ['Rent', 'Food', 'Transport', 'Airtime and data', 'Utilities', 'Family', 'Education', 'Health', 'Subscriptions', 'Business cost', 'Taxes', 'Other'];

export function AccountForm({ kinds, onDone }: { kinds: Kind[]; onDone: () => void }) {
  const [name, setName] = useState<string>('');
  const [kind, setKind] = useState<Kind>(kinds[0]);
  const [cur, setCur] = useState<string>(kinds[0] === 'trading' ? 'USD' : 'NGN');
  const [open, setOpen] = useState<string>('');
  const [err, setErr] = useState<string>('');
  const save = () => {
    const o = parseMoneyOrZero(open);
    if (name.trim() === '') { setErr('Give the account a name.'); return; }
    if (o === null) { setErr('Opening balance must be a number with at most 2 decimals.'); return; }
    addAccount({ name: name.trim().slice(0, 40), kind, currency: cur, opening: o });
    onDone();
  };
  return (
    <div className="pf-form">
      <div className="yk-grid2">
        <Field label="Account name"><input className="yk-in" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>
        {kinds.length > 1 && (
          <Field label="Type"><select className="yk-in" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            {kinds.map((k) => <option key={k} value={k}>{k === 'personal' ? 'Personal' : k === 'business' ? 'Business' : 'Trading capital'}</option>)}</select></Field>
        )}
        <Field label="Currency"><select className="yk-in" value={cur} onChange={(e) => setCur(e.target.value)}>{CURRENCIES_ALL.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Opening balance" hint="What the account holds today. You can leave it empty."><input className="yk-in" inputMode="decimal" value={open} onChange={(e) => setOpen(e.target.value)} /></Field>
      </div>
      {err && <p className="yk-errmsg" role="alert">{err}</p>}
      <div className="yk-actions">
        <button type="button" className="yk-btn" onClick={save}>Save account</button>
        <button type="button" className="yk-ghost" onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}

export function TxForm({ accounts, all, defaultId, onDone }: { accounts: Account[]; all: Account[]; defaultId?: string; onDone: () => void }) {
  const first = accounts.find((a) => a.id === defaultId) ?? accounts[0];
  const [accountId, setAccountId] = useState<string>(first?.id ?? '');
  const acc = accounts.find((a) => a.id === accountId) ?? first;
  const types = acc ? TYPES_FOR[acc.kind] : [];
  const [type, setType] = useState<TxType>(types[0] ?? 'income');
  const [date, setDate] = useState<string>(todayKey());
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [to, setTo] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [err, setErr] = useState<string>('');
  if (!acc) return <p className="yk-fhint">Add an account first.</p>;
  const t: TxType = types.includes(type) ? type : types[0];
  const targets = all.filter((a) => a.id !== acc.id && a.currency === acc.currency);
  const cats = t === 'income' ? INCOME_CATS : t === 'expense' ? EXPENSE_CATS : [];

  const save = () => {
    const amt = parseMoney(amount);
    if (amt === null) { setErr('Enter an amount above 0, with at most 2 decimals.'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) { setErr('Choose a valid date.'); return; }
    if (t === 'transfer' && !to) { setErr(targets.length ? 'Choose the account the money goes to.' : 'A transfer needs another account in the same currency.'); return; }
    addTx({ date, accountId: acc.id, type: t, amount: amt, toAccountId: t === 'transfer' ? to : '', category: cats.length ? (category || 'Other') : '', note: note.trim().slice(0, 120) });
    setAmount(''); setNote(''); setErr('');
    onDone();
  };

  return (
    <div className="pf-form">
      <div className="yk-grid2">
        <Field label="Account"><select className="yk-in" value={acc.id} onChange={(e) => { setAccountId(e.target.value); setTo(''); }}>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select></Field>
        <Field label="What happened"><select className="yk-in" value={t} onChange={(e) => setType(e.target.value as TxType)}>
          {types.map((x) => <option key={x} value={x}>{TYPE_LABEL[x]}</option>)}</select></Field>
        <Field label={'Amount (' + acc.currency + ')'}><input className="yk-in" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Date"><input className="yk-in" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        {cats.length > 0 && <Field label="Category"><select className="yk-in" value={category || 'Other'} onChange={(e) => setCategory(e.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}</select></Field>}
        {t === 'transfer' && <Field label="Money goes to"><select className="yk-in" value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose</option>{targets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}
        <Field label="Note (optional)" wide><input className="yk-in" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
      {err && <p className="yk-errmsg" role="alert">{err}</p>}
      <div className="yk-actions">
        <button type="button" className="yk-btn" onClick={save}>Save entry</button>
        <button type="button" className="yk-ghost" onClick={onDone}>Close</button>
      </div>
    </div>
  );
}
// yk-eof
