import { useMemo, useState } from 'react';
import { Field, Seg } from '../kit';
import { useFinance } from '../finance/store';
import { parseMoney } from '../finance/money';
import { TIMEFRAMES, SETUP_TYPES } from '../setup/config';
import { usePairs } from '../setup/pairs';
import { label as pairLabel } from '../setup/instruments';
import { useSetupStore } from '../setup/store';
import { CURRENCIES_ALL } from '../finance/forms';
import { checkRisk } from '../risk/watch';
import { fromLocalInput, saveTrade, toLocalInput, useJournal } from './store';
import { parseSigned, plainSigned } from './calc';
import type { Trade } from './types';

const EMOTIONS = ['Calm', 'Confident', 'Anxious', 'Greedy', 'Fearful', 'Impatient', 'Revenge', 'Bored', 'Tired'];
const numOk = (v: string): boolean => v.trim() === '' || /^[0-9]*\.?[0-9]+$/.test(v.trim().replace(',', '.'));

export default function TradeForm({ initial, closing, onDone }: { initial: Trade; closing: boolean; onDone: () => void }) {
  const pairs = usePairs();
  const fin = useFinance();
  const setup = useSetupStore();
  const { trades } = useJournal();
  const [t, setT] = useState<Trade>(closing && initial.status === 'open' ? { ...initial, status: 'closed', closedAt: new Date().toISOString() } : initial);
  const [riskTxt, setRiskTxt] = useState<string>(initial.risk > 0 ? plainSigned(initial.risk) : '');
  const [pnlTxt, setPnlTxt] = useState<string>(initial.status === 'closed' ? plainSigned(initial.pnl) : '');
  const [post, setPost] = useState<boolean>(true);
  const [err, setErr] = useState<string>('');
  const trading = fin.accounts.filter((a) => a.kind === 'trading');
  const posted = initial.txId !== '' && fin.txs.some((x) => x.id === initial.txId);
  const isNew = !trades.some((x) => x.id === initial.id);
  const strategies = useMemo(() => Array.from(new Set([...SETUP_TYPES, ...trades.map((x) => x.strategy).filter((x) => x !== '')])), [trades]);
  const pairList = pairs.includes(t.pair) ? pairs : [t.pair, ...pairs];
  const set = <K extends keyof Trade>(k: K, v: Trade[K]) => setT((x) => ({ ...x, [k]: v }));
  const confirmed = setup.confirmed.slice().sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt)).slice(0, 60);

  const pick = (id: string) => {
    const c = setup.confirmed.find((x) => x.id === id);
    if (!c) { set('recordId', ''); return; }
    const s = c.setup;
    setT((x) => ({ ...x, recordId: c.id, pair: s.pair, direction: s.direction, timeframe: s.timeframe, entry: s.entry, stopLoss: s.stopLoss, takeProfit: s.takeProfit, strategy: x.strategy || s.setupType }));
  };
  const pickAccount = (id: string) => {
    const a = trading.find((x) => x.id === id);
    setT((x) => ({ ...x, accountId: id, currency: a ? a.currency : x.currency }));
  };

  const save = () => {
    const closed = t.status === 'closed';
    for (const [n, v] of [['Entry', t.entry], ['Exit', t.exit], ['Stop-loss', t.stopLoss], ['Take-profit', t.takeProfit], ['Lots', t.lots]] as const) {
      if (!numOk(v)) { setErr(n + ' must be a number.'); return; }
    }
    const risk = riskTxt.trim() === '' ? 0 : parseMoney(riskTxt);
    if (risk === null) { setErr('Risk must be an amount with at most 2 decimals.'); return; }
    let pnl = 0;
    if (closed) {
      const p = parseSigned(pnlTxt);
      if (p === null) { setErr('Enter the final result, for example 45.50 or -30.'); return; }
      pnl = p;
      if (t.closedAt === '' || Number.isNaN(Date.parse(t.closedAt))) { setErr('Enter when the trade closed.'); return; }
      if (Date.parse(t.closedAt) < Date.parse(t.openedAt)) { setErr('The close time is before the open time.'); return; }
    }
    if (Number.isNaN(Date.parse(t.openedAt))) { setErr('Enter when the trade opened.'); return; }
    saveTrade({ ...t, risk, pnl, closedAt: closed ? t.closedAt : '', exit: closed ? t.exit : '' }, post && !posted);
    checkRisk();
    onDone();
  };

  const closed = t.status === 'closed';
  return (
    <div className="pf-form">
      <Seg label="Trade status" value={t.status} onChange={(v) => setT((x) => ({ ...x, status: v, closedAt: v === 'closed' ? x.closedAt || new Date().toISOString() : '' }))}
        options={[{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }]} />
      {confirmed.length > 0 && (
        <Field label="From a confirmed setup (optional)" hint="Fills the pair and price levels, and ties this trade to its Analysis Perfecta report.">
          <select className="yk-in" value={t.recordId} onChange={(e) => pick(e.target.value)}>
            <option value="">None</option>
            {confirmed.map((c) => <option key={c.id} value={c.id}>{c.date} · {pairLabel(c.setup.pair)} {c.setup.direction}</option>)}
          </select>
        </Field>
      )}
      <div className="yk-grid2">
        <Field label="Pair"><select className="yk-in" value={t.pair} onChange={(e) => set('pair', e.target.value)}>{pairList.map((p) => <option key={p} value={p}>{pairLabel(p)}</option>)}</select></Field>
        <Field label="Side"><Seg label="Side" value={t.direction} onChange={(v) => set('direction', v)} options={[{ value: 'buy', label: 'Buy' }, { value: 'sell', label: 'Sell' }]} /></Field>
        <Field label="Timeframe"><select className="yk-in" value={t.timeframe} onChange={(e) => set('timeframe', e.target.value)}>{TIMEFRAMES.map((f) => <option key={f.label}>{f.label}</option>)}</select></Field>
        <Field label="Strategy"><input className="yk-in" list="jr-strats" value={t.strategy} maxLength={40} onChange={(e) => set('strategy', e.target.value)} placeholder="Breakout, Retest…" />
          <datalist id="jr-strats">{strategies.map((s) => <option key={s} value={s} />)}</datalist></Field>
        <Field label="Opened"><input className="yk-in" type="datetime-local" value={toLocalInput(t.openedAt)} onChange={(e) => set('openedAt', fromLocalInput(e.target.value))} /></Field>
        {closed && <Field label="Closed"><input className="yk-in" type="datetime-local" value={toLocalInput(t.closedAt)} onChange={(e) => set('closedAt', fromLocalInput(e.target.value))} /></Field>}
        <Field label="Entry price"><input className="yk-in" inputMode="decimal" value={t.entry} onChange={(e) => set('entry', e.target.value)} /></Field>
        {closed && <Field label="Exit price"><input className="yk-in" inputMode="decimal" value={t.exit} onChange={(e) => set('exit', e.target.value)} /></Field>}
        <Field label="Stop-loss"><input className="yk-in" inputMode="decimal" value={t.stopLoss} onChange={(e) => set('stopLoss', e.target.value)} /></Field>
        <Field label="Take-profit"><input className="yk-in" inputMode="decimal" value={t.takeProfit} onChange={(e) => set('takeProfit', e.target.value)} /></Field>
        <Field label="Lots"><input className="yk-in" inputMode="decimal" value={t.lots} onChange={(e) => set('lots', e.target.value)} /></Field>
        <Field label={'Money risked (' + t.currency + ')'} hint="What you lose if the stop-loss is hit. Used for R and risk limits."><input className="yk-in" inputMode="decimal" value={riskTxt} onChange={(e) => setRiskTxt(e.target.value)} /></Field>
        <Field label="Trading account (optional)" hint="Sets the currency, and can enter the result in Finance.">
          <select className="yk-in" value={t.accountId} onChange={(e) => pickAccount(e.target.value)} disabled={posted}>
            <option value="">None</option>{trading.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select></Field>
        {t.accountId === '' && <Field label="Currency"><select className="yk-in" value={t.currency} onChange={(e) => set('currency', e.target.value)}>{CURRENCIES_ALL.map((c) => <option key={c}>{c}</option>)}</select></Field>}
        {closed && <Field label={'Final result after fees (' + t.currency + ')'} hint="Use a minus for a loss, for example -30."><input className="yk-in" inputMode="decimal" value={pnlTxt} onChange={(e) => setPnlTxt(e.target.value)} disabled={posted} /></Field>}
      </div>
      {closed && posted && <p className="yk-fhint">This result is already in Finance, so the amount and account are locked. To change them, delete the trade and add it again.</p>}
      {closed && !posted && t.accountId !== '' && (
        <label className="yk-check"><input type="checkbox" checked={post} onChange={(e) => setPost(e.target.checked)} /> Also enter this result in Finance as trading profit or loss</label>
      )}
      <div className="yk-grid2">
        <Field label="How did you feel?"><select className="yk-in" value={t.emotion} onChange={(e) => set('emotion', e.target.value)}><option value="">Not recorded</option>{EMOTIONS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Followed your plan?"><Seg label="Followed plan" value={t.followedPlan === null ? 'na' : t.followedPlan ? 'yes' : 'no'} onChange={(v) => set('followedPlan', v === 'na' ? null : v === 'yes')}
          options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'na', label: 'Skip' }]} /></Field>
        <Field label="Execution rating (1 to 5)"><Seg label="Rating" value={String(t.rating)} onChange={(v) => set('rating', Number(v))}
          options={['0', '1', '2', '3', '4', '5'].map((v) => ({ value: v, label: v === '0' ? '—' : v }))} /></Field>
      </div>
      <Field label="Notes" wide><textarea className="yk-in" value={t.notes} maxLength={2000} onChange={(e) => set('notes', e.target.value)} /></Field>
      <Field label="Lesson learned" wide hint={closed ? 'What will you do the same, or differently, next time?' : 'You can add this after the trade closes.'}><textarea className="yk-in" value={t.lesson} maxLength={2000} onChange={(e) => set('lesson', e.target.value)} /></Field>
      {err && <p className="yk-errmsg" role="alert">{err}</p>}
      <div className="yk-actions">
        <button type="button" className="yk-btn" onClick={save}>{isNew ? 'Save trade' : 'Save changes'}</button>
        <button type="button" className="yk-ghost" onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}
// yk-eof
