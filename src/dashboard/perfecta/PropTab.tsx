import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Field, Pill, Switch } from '../kit';
import { todayKey } from '../setup/dates';
import { CURRENCIES } from '../setup/config';
import { num } from '../setup/calc';
import { propStatus } from './prop';
import { deleteProp, newProp, saveProp, updatePropBalance, usePerfecta } from './store';
import type { Phase, PropAccount } from './types';

const PHASE: Record<Phase, string> = { challenge: 'Challenge', verification: 'Verification', funded: 'Funded' };
const STATE = { ok: ['ok', 'On track'], danger: ['warn', 'Close to a limit'], breached: ['bad', 'Limit passed'], target: ['ok', 'Target reached'] } as const;

function Bar({ label, value, of, tone }: { label: string; value: string; of: number; tone: 'ok' | 'warn' | 'bad' }) {
  const pct = Math.max(0, Math.min(100, Math.round(of * 100)));
  return (
    <div className="pf-bar">
      <div className="pf-bar-top"><span>{label}</span><strong>{value}</strong></div>
      <div className="pf-track" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i className={'is-' + tone} style={{ width: pct + '%' }} /></div>
    </div>
  );
}

function Form({ initial, onDone }: { initial: PropAccount; onDone: () => void }) {
  const fresh = initial.size === 0;
  const s = (n: number): string => (n === 0 && fresh ? '' : String(n));
  const [f, setF] = useState({
    firm: initial.firm, label: initial.label, phase: initial.phase, currency: initial.currency, size: s(initial.size), balance: s(initial.balance), dayStart: s(initial.dayStart),
    targetPct: String(initial.targetPct), dailyPct: String(initial.dailyPct), totalPct: String(initial.totalPct), trailing: initial.trailing,
    minDays: String(initial.minDays), daysTraded: String(initial.daysTraded), deadline: initial.deadline,
  });
  const [err, setErr] = useState<string>('');
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const save = () => {
    const size = num(f.size); const bal = num(f.balance === '' ? f.size : f.balance);
    const ds = num(f.dayStart === '' ? (f.balance === '' ? f.size : f.balance) : f.dayStart);
    const t = num(f.targetPct); const d = num(f.dailyPct); const tot = num(f.totalPct);
    const md = num(f.minDays); const dt = num(f.daysTraded);
    if (f.firm.trim() === '') { setErr('Enter the firm name.'); return; }
    if (size === null || size <= 0 || bal === null || ds === null) { setErr('Enter the account size and balance as numbers above 0.'); return; }
    if (t === null || d === null || d <= 0 || tot === null || tot <= 0 || md === null || dt === null) { setErr('Targets and limits must be numbers (daily and total loss above 0).'); return; }
    saveProp({
      ...initial, firm: f.firm.trim(), label: f.label.trim(), phase: f.phase, currency: f.currency, size, balance: bal, dayStart: ds,
      highWater: Math.max(initial.highWater, bal, size), lastDate: initial.lastDate || todayKey(),
      targetPct: t, dailyPct: d, totalPct: tot, trailing: f.trailing, minDays: Math.round(md), daysTraded: Math.round(dt), deadline: f.deadline,
    });
    onDone();
  };
  return (
    <div className="pf-form">
      <p className="yk-fhint">The percentages below are only starting values. Set them to the rules of your own firm.</p>
      <div className="yk-grid2">
        <Field label="Firm"><input className="yk-in" value={f.firm} maxLength={40} onChange={(e) => set({ firm: e.target.value })} /></Field>
        <Field label="Account name or number"><input className="yk-in" value={f.label} maxLength={30} onChange={(e) => set({ label: e.target.value })} /></Field>
        <Field label="Phase"><select className="yk-in" value={f.phase} onChange={(e) => set({ phase: e.target.value as Phase })}>
          {(Object.keys(PHASE) as Phase[]).map((p) => <option key={p} value={p}>{PHASE[p]}</option>)}</select></Field>
        <Field label="Currency"><select className="yk-in" value={f.currency} onChange={(e) => set({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Starting account size"><input className="yk-in" inputMode="decimal" value={f.size} onChange={(e) => set({ size: e.target.value })} /></Field>
        <Field label="Current balance"><input className="yk-in" inputMode="decimal" value={f.balance} placeholder="Same as size" onChange={(e) => set({ balance: e.target.value })} /></Field>
        <Field label="Balance at start of today" hint="Daily loss is counted from this."><input className="yk-in" inputMode="decimal" value={f.dayStart} placeholder="Same as balance" onChange={(e) => set({ dayStart: e.target.value })} /></Field>
        <Field label="Profit target (%)"><input className="yk-in" inputMode="decimal" value={f.targetPct} onChange={(e) => set({ targetPct: e.target.value })} /></Field>
        <Field label="Maximum daily loss (%)"><input className="yk-in" inputMode="decimal" value={f.dailyPct} onChange={(e) => set({ dailyPct: e.target.value })} /></Field>
        <Field label="Maximum total loss (%)"><input className="yk-in" inputMode="decimal" value={f.totalPct} onChange={(e) => set({ totalPct: e.target.value })} /></Field>
        <Field label="Minimum trading days"><input className="yk-in" inputMode="numeric" value={f.minDays} onChange={(e) => set({ minDays: e.target.value })} /></Field>
        <Field label="Days traded so far"><input className="yk-in" inputMode="numeric" value={f.daysTraded} onChange={(e) => set({ daysTraded: e.target.value })} /></Field>
        <Field label="Deadline (optional)"><input className="yk-in" type="date" value={f.deadline} onChange={(e) => set({ deadline: e.target.value })} /></Field>
      </div>
      <Switch label="Trailing maximum loss" hint="The loss floor rises with your highest balance." checked={f.trailing} onChange={(v) => set({ trailing: v })} />
      {err && <p className="yk-errmsg" role="alert">{err}</p>}
      <div className="yk-actions">
        <button type="button" className="yk-btn" onClick={save}>Save account</button>
        <button type="button" className="yk-ghost" onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}

function Card({ a, onEdit }: { a: PropAccount; onEdit: () => void }) {
  const today = todayKey();
  const st = propStatus(a, today);
  const [val, setVal] = useState<string>('');
  const [traded, setTraded] = useState<boolean>(false);
  const [ask, setAsk] = useState<boolean>(false);
  const [err, setErr] = useState<string>('');
  const [tone, label] = STATE[st.state];
  const m = (n: number): string => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + a.currency;
  const update = () => {
    const n = num(val);
    if (n === null || n <= 0) { setErr('Enter the new balance.'); return; }
    setErr(''); updatePropBalance(a.id, n, traded); setVal(''); setTraded(false);
  };
  return (
    <li className="pf-prop">
      <div className="pf-prop-head">
        <div className="pf-item-txt"><strong>{a.firm}{a.label ? ' · ' + a.label : ''}</strong><small>{PHASE[a.phase]} · {m(a.size)}</small></div>
        <Pill tone={tone}>{label}</Pill>
      </div>
      <div className="pf-metrics">
        <div><small>Balance</small><strong>{m(a.balance)}</strong></div>
        <div><small>Profit</small><strong>{m(st.profit)}</strong></div>
        <div><small>Trading days</small><strong>{a.daysTraded}{a.minDays ? ' / ' + a.minDays : ''}</strong></div>
        <div><small>Days left</small><strong>{st.daysLeft === null ? '—' : st.daysLeft < 0 ? 'Past' : st.daysLeft}</strong></div>
      </div>
      <Bar label={'Profit target ' + m(st.targetAmt)} value={Math.round(st.progress * 100) + '%'} of={st.progress} tone="ok" />
      <Bar label="Daily loss room" value={m(Math.max(st.dailyRemaining, 0)) + ' left'} of={st.dailyLimit > 0 ? st.dailyRemaining / st.dailyLimit : 0} tone={st.dailyRemaining <= 0 ? 'bad' : st.dailyRemaining < st.dailyLimit * 0.25 ? 'warn' : 'ok'} />
      <Bar label={'Total loss room' + (a.trailing ? ' (trailing)' : '')} value={m(Math.max(st.totalRemaining, 0)) + ' left'} of={st.totalLimit > 0 ? st.totalRemaining / st.totalLimit : 0} tone={st.totalRemaining <= 0 ? 'bad' : st.totalRemaining < st.totalLimit * 0.25 ? 'warn' : 'ok'} />
      <div className="pf-upd">
        <Field label="New balance"><input className="yk-in" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} placeholder={String(a.balance)} /></Field>
        <label className="yk-check"><input type="checkbox" checked={traded} onChange={(e) => setTraded(e.target.checked)} /> I traded today</label>
        <button type="button" className="yk-btn" onClick={update}>Update</button>
      </div>
      {err && <p className="yk-errmsg" role="alert">{err}</p>}
      <div className="yk-actions">
        <button type="button" className="yk-ghost" onClick={onEdit}>Edit</button>
        {ask ? <button type="button" className="yk-btn" onClick={() => deleteProp(a.id)}>Yes, delete</button>
          : <button type="button" className="yk-ghost is-danger" aria-label="Delete account" onClick={() => setAsk(true)}><Trash2 size={16} aria-hidden="true" /></button>}
      </div>
    </li>
  );
}

export default function PropTab() {
  const { props } = usePerfecta();
  const [edit, setEdit] = useState<PropAccount | null>(null);
  if (edit) return <Form key={edit.id} initial={edit} onDone={() => setEdit(null)} />;
  return (
    <>
      <div className="yk-bar">
        <p className="yk-fhint pf-grow">Balances are the numbers you enter. Limits follow the rules you set for each firm.</p>
        <button type="button" className="yk-btn" onClick={() => setEdit(newProp())}><Plus size={17} aria-hidden="true" /> Add account</button>
      </div>
      {props.length === 0
        ? <div className="yk-empty pf-empty"><span>No prop firm accounts yet.</span></div>
        : <ul className="pf-props">{props.map((a) => <Card key={a.id} a={a} onEdit={() => setEdit(a)} />)}</ul>}
    </>
  );
}
// yk-eof
