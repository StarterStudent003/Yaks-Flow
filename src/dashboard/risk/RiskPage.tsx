import { useMemo, useState } from 'react';
import { Calculator, Gauge, Layers, SlidersHorizontal } from 'lucide-react';
import Shell, { Metric, useTab } from '../shell';
import { Field } from '../kit';
import { fmt } from '../finance/money';
import { useFinance } from '../finance/store';
import { lotSize, num, pipValuePerLot, pipsBetween } from '../setup/calc';
import { CURRENCIES } from '../setup/config';
import { usePairs } from '../setup/pairs';
import { label as pairLabel, spec } from '../setup/instruments';
import { updateSettings, useSetupStore } from '../setup/store';
import { useJournal } from '../journal/store';
import { fmtSigned } from '../journal/calc';
import { DEFAULT_RULES, resetRules, setRules, useRules } from './store';
import { evaluate, riskBase } from './watch';
import type { RiskItem } from './watch';
import { MASK, masked } from '../smart/privacy/mask';
const mm = (t: string): string => (masked() ? MASK : t);

const TABS = [
  { id: 'status', label: 'Status', icon: Gauge }, { id: 'calculator', label: 'Position size', icon: Calculator },
  { id: 'rules', label: 'Rules', icon: SlidersHorizontal }, { id: 'exposure', label: 'Exposure', icon: Layers },
] as const;

const LVL: Record<RiskItem['level'], string> = { ok: 'Within limit', warn: 'Close', bad: 'Limit reached', off: 'Not set' };

function Status() {
  useJournal(); useRules(); useFinance(); useSetupStore(); // re-read when any of them changes
  const { base, items, worst } = evaluate();
  return (
    <>
      <div className="pf-metrics">
        <Metric label="Overall" value={worst === 'bad' ? 'Rule broken' : worst === 'warn' ? 'Close to a limit' : worst === 'ok' ? 'All within limits' : 'Not set up'} tone={worst === 'bad' ? 'neg' : worst === 'ok' ? 'pos' : ''} />
        <Metric label="Measured against" value={base ? fmt(base.balance, base.currency) : '—'} />
        <Metric label="Balance from" value={base ? base.source : 'Nothing yet'} />
      </div>
      {!base && <p className="yk-fhint">Choose a trading account under Rules, or enter your account balance in Settings, so limits can be worked out in money.</p>}
      <ul className="sx-list">
        {items.map((i) => (
          <li key={i.id} className="sx-row" style={{ cursor: 'default' }}>
            <span><strong>{i.label}</strong><br /><small>{i.note}</small></span>
            <span className="sx-r"><span className={'sx-lvl ' + (i.level === 'bad' ? 'bad' : i.level === 'warn' ? 'warn' : i.level === 'ok' ? 'ok' : 'off')}>{LVL[i.level]}</span><br /><small>{i.value} of {i.limit}</small></span>
          </li>
        ))}
      </ul>
      <p className="yk-fhint">These numbers come from the trades in your Trade Journal. A warning also appears in the bell once per rule each day.</p>
    </>
  );
}

function Calculator_() {
  const pairs = usePairs();
  const setup = useSetupStore();
  const st = setup.settings;
  useRules();
  const b0 = riskBase();
  const [pair, setPair] = useState<string>(pairs[0] ?? 'XAUUSD');
  const [entry, setEntry] = useState<string>('');
  const [sl, setSl] = useState<string>('');
  const [tp, setTp] = useState<string>('');
  const [riskPct, setRiskPct] = useState<string>(st.defaultRisk);
  const [bal, setBal] = useState<string>(b0 ? String(b0.balance / 100) : st.balance);
  const [cur, setCur] = useState<string>(b0 ? b0.currency : st.currency);
  const [conv, setConv] = useState<string>('');
  const out = useMemo(() => {
    const e = num(entry); const s = num(sl); const t = num(tp); const b = num(bal); const r = num(riskPct); const c = num(conv);
    if (e === null || s === null || b === null || b <= 0 || r === null || r <= 0 || e === s) return null;
    const riskPips = pipsBetween(e, s, pair);
    const pv = pipValuePerLot(pair, cur, e, c);
    const riskAmt = Math.round(b * (r / 100) * 100) / 100;
    const sides = t === null ? null : (e > s ? t > e : t < e);
    const rewardPips = t !== null && sides ? pipsBetween(e, t, pair) : null;
    if (pv === null) return { needConv: true as const, riskPips, riskAmt };
    const lots = lotSize(riskAmt, riskPips, pv);
    return { needConv: false as const, riskPips, riskAmt, lots, actual: Math.round(lots * riskPips * pv * 100) / 100, rewardPips, rr: rewardPips !== null && riskPips > 0 ? Math.round((rewardPips / riskPips) * 100) / 100 : null, wrongSide: t !== null && !sides, pv };
  }, [entry, sl, tp, bal, riskPct, conv, pair, cur]);
  const maxRisk = num(st.maxRisk); const minRR = num(st.minRR); const r = num(riskPct);
  const q = spec(pair);
  return (
    <>
      <p className="yk-fhint">Works out the position size so a stop-loss hit costs only the chosen percentage. Lots are rounded down to 0.01.</p>
      <div className="yk-grid2">
        <Field label="Pair"><select className="yk-in" value={pair} onChange={(e) => setPair(e.target.value)}>{pairs.map((p) => <option key={p} value={p}>{pairLabel(p)}</option>)}</select></Field>
        <Field label="Account balance"><input className="yk-in" inputMode="decimal" value={bal} onChange={(e) => setBal(e.target.value)} /></Field>
        <Field label="Account currency"><select className="yk-in" value={cur} onChange={(e) => setCur(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Risk per trade (%)"><input className="yk-in" inputMode="decimal" value={riskPct} onChange={(e) => setRiskPct(e.target.value)} aria-invalid={r !== null && maxRisk !== null && r > maxRisk} /></Field>
        <Field label="Entry price"><input className="yk-in" inputMode="decimal" value={entry} onChange={(e) => setEntry(e.target.value)} /></Field>
        <Field label="Stop-loss price"><input className="yk-in" inputMode="decimal" value={sl} onChange={(e) => setSl(e.target.value)} /></Field>
        <Field label="Take-profit price (optional)"><input className="yk-in" inputMode="decimal" value={tp} onChange={(e) => setTp(e.target.value)} /></Field>
        {out && out.needConv && <Field label={'Rate ' + pair.slice(3, 6) + ' to ' + cur} hint={'How many ' + cur + ' one ' + pair.slice(3, 6) + ' buys right now.'}><input className="yk-in" inputMode="decimal" value={conv} onChange={(e) => setConv(e.target.value)} /></Field>}
      </div>
      {out === null ? <div className="yk-empty pf-empty"><span>Enter the balance, entry and stop-loss to see the position size.</span></div> : out.needConv ? (
        <div className="yk-empty pf-empty"><span>Stop distance {out.riskPips} pips. Enter the conversion rate to continue.</span></div>
      ) : (
        <>
          <div className="pf-metrics">
            <Metric label="Position size" value={out.lots.toFixed(2) + ' lots'} />
            <Metric label="Stop distance" value={out.riskPips + ' pips'} />
            <Metric label="Money at risk" value={mm(out.actual.toFixed(2) + ' ' + cur)} tone="neg" />
            <Metric label="Target risk" value={mm(out.riskAmt.toFixed(2) + ' ' + cur)} />
            {out.rewardPips !== null && <Metric label="Reward" value={out.rewardPips + ' pips'} />}
            {out.rr !== null && <Metric label="Reward to risk" value={out.rr.toFixed(2)} tone={minRR !== null && out.rr < minRR ? 'neg' : 'pos'} />}
            {out.rewardPips !== null && out.lots > 0 && <Metric label="Potential profit" value={mm((out.lots * out.rewardPips * out.pv).toFixed(2) + ' ' + cur)} tone="pos" />}
          </div>
          {out.lots < 0.01 && <p className="yk-errmsg">The risk amount is too small for the 0.01 minimum lot at this stop distance.</p>}
          {out.wrongSide && <p className="yk-errmsg">The take-profit is on the wrong side of the entry for this stop-loss.</p>}
          {r !== null && maxRisk !== null && r > maxRisk && <p className="yk-errmsg">{r}% is above your {maxRisk}% maximum risk per trade.</p>}
          {out.rr !== null && minRR !== null && out.rr < minRR && <p className="yk-errmsg">Reward to risk {out.rr.toFixed(2)} is below your minimum of {minRR}.</p>}
          <p className="yk-fhint">One pip is {q.pip} for {pairLabel(pair)}; one lot is {q.contract.toLocaleString('en-US')} units. Check your broker’s contract size before trading.</p>
        </>
      )}
    </>
  );
}

function Rules() {
  const r = useRules();
  const fin = useFinance();
  const setup = useSetupStore();
  const st = setup.settings;
  const trading = fin.accounts.filter((a) => a.kind === 'trading');
  const bad = (v: string): boolean => v.trim() !== '' && (num(v) === null || (num(v) ?? 0) <= 0);
  return (
    <>
      <p className="yk-fhint">Limits are checked against your Trade Journal. Percent limits use the balance of the account below.</p>
      <div className="yk-grid2">
        <Field label="Account the limits use" hint="A Finance trading account, or the balance set below.">
          <select className="yk-in" value={r.accountId} onChange={(e) => setRules({ accountId: e.target.value })}><option value="">Use the balance below</option>{trading.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select></Field>
        {r.accountId === '' && <Field label="Account balance"><input className="yk-in" inputMode="decimal" value={st.balance} onChange={(e) => updateSettings({ balance: e.target.value })} /></Field>}
        {r.accountId === '' && <Field label="Currency"><select className="yk-in" value={st.currency} onChange={(e) => updateSettings({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>}
        <Field label="Default risk per trade (%)"><input className="yk-in" inputMode="decimal" value={st.defaultRisk} onChange={(e) => updateSettings({ defaultRisk: e.target.value })} aria-invalid={bad(st.defaultRisk)} /></Field>
        <Field label="Maximum risk per trade (%)"><input className="yk-in" inputMode="decimal" value={st.maxRisk} onChange={(e) => updateSettings({ maxRisk: e.target.value })} aria-invalid={bad(st.maxRisk)} /></Field>
        <Field label="Minimum reward to risk"><input className="yk-in" inputMode="decimal" value={st.minRR} onChange={(e) => updateSettings({ minRR: e.target.value })} aria-invalid={bad(st.minRR)} /></Field>
        <Field label="Daily loss limit (%)"><input className="yk-in" inputMode="decimal" value={r.dailyLossPct} onChange={(e) => setRules({ dailyLossPct: e.target.value })} aria-invalid={bad(r.dailyLossPct)} /></Field>
        <Field label="Weekly loss limit (%)"><input className="yk-in" inputMode="decimal" value={r.weeklyLossPct} onChange={(e) => setRules({ weeklyLossPct: e.target.value })} aria-invalid={bad(r.weeklyLossPct)} /></Field>
        <Field label="Most trades in a day"><input className="yk-in" inputMode="numeric" value={r.maxTradesDay} onChange={(e) => setRules({ maxTradesDay: e.target.value })} aria-invalid={bad(r.maxTradesDay)} /></Field>
        <Field label="Most open trades at once"><input className="yk-in" inputMode="numeric" value={r.maxOpen} onChange={(e) => setRules({ maxOpen: e.target.value })} aria-invalid={bad(r.maxOpen)} /></Field>
        <Field label="Stop after this many losses in a row"><input className="yk-in" inputMode="numeric" value={r.maxConsecLosses} onChange={(e) => setRules({ maxConsecLosses: e.target.value })} aria-invalid={bad(r.maxConsecLosses)} /></Field>
      </div>
      <p className="yk-fhint">Changes save as you type. Prop firm loss limits are set under Analysis Perfecta, in Prop firms. Defaults: daily {DEFAULT_RULES.dailyLossPct}%, weekly {DEFAULT_RULES.weeklyLossPct}%.</p>
      <div className="yk-actions"><button type="button" className="yk-ghost" onClick={resetRules}>Reset risk rules</button></div>
    </>
  );
}

function Exposure() {
  const { trades } = useJournal();
  const base = evaluate().base;
  const open = trades.filter((t) => t.status === 'open');
  const net = useMemo(() => {
    const m = new Map<string, number>();
    open.forEach((t) => {
      const lots = num(t.lots) ?? 0; const units = lots * spec(t.pair).contract; const s = t.direction === 'buy' ? 1 : -1;
      const b = t.pair.slice(0, 3); const q = t.pair.slice(3, 6);
      const px = num(t.entry);
      m.set(b, (m.get(b) ?? 0) + s * units);
      if (px !== null) m.set(q, (m.get(q) ?? 0) - s * units * px);
    });
    return Array.from(m.entries()).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  }, [open]);
  const byCur = new Map<string, number>();
  open.forEach((t) => byCur.set(t.currency, (byCur.get(t.currency) ?? 0) + t.risk));
  if (open.length === 0) return <div className="yk-empty pf-empty"><span>No open trades. Exposure is worked out from the trades you mark as open in the Trade Journal.</span></div>;
  return (
    <>
      <div className="pf-metrics">
        <Metric label="Open trades" value={String(open.length)} />
        {Array.from(byCur.entries()).map(([c, v]) => <Metric key={c} label={'Money at risk (' + c + ')'} value={v > 0 ? fmtSigned(v, c, false) : 'Not recorded'} tone={v > 0 ? 'neg' : ''} />)}
        {base && byCur.get(base.currency) ? <Metric label="Share of balance" value={(((byCur.get(base.currency) ?? 0) / Math.max(1, base.balance)) * 100).toFixed(2) + '%'} /> : null}
      </div>
      <div className="yk-tablewrap"><table className="yk-table sx-table">
        <thead><tr><th>Pair</th><th>Side</th><th className="r">Lots</th><th className="r">Risk</th></tr></thead>
        <tbody>{open.map((t) => <tr key={t.id}><td>{pairLabel(t.pair)}</td><td>{t.direction === 'buy' ? 'Buy' : 'Sell'}</td><td className="r">{t.lots || '—'}</td><td className="r">{t.risk > 0 ? fmtSigned(t.risk, t.currency, false) : '—'}</td></tr>)}</tbody>
      </table></div>
      {net.length > 0 && (
        <>
          <h3 className="fin-h">Currency exposure (units, estimated from entry prices)</h3>
          <ul className="fin-mini">{net.map(([c, v]) => <li key={c}><span>{c}</span><strong className={v < 0 ? 'fin-neg' : 'fin-pos'}>{v > 0 ? '+' : ''}{Math.round(v).toLocaleString('en-US')}</strong></li>)}</ul>
          <p className="yk-fhint">A buy of EUR/USD is long EUR and short USD. Several trades that are long the same currency are one bet, not several.</p>
        </>
      )}
    </>
  );
}

export default function RiskPage() {
  const [tab, go] = useTab(TABS);
  return (
    <Shell title="Risk Management" lead="Position size, risk rules and what is open right now." tabs={TABS} tab={tab} onTab={go} tone="red">
      {tab === 'status' && <Status />}
      {tab === 'calculator' && <Calculator_ />}
      {tab === 'rules' && <Rules />}
      {tab === 'exposure' && <Exposure />}
    </Shell>
  );
}
// yk-eof
