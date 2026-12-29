import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useSiteConfig } from './data';
import SiteLayout from './SiteLayout';
import PageHead from './PageHead';
import { Jump } from './PageExtras';
import { CHECKLIST } from './learn/content';
import { KIND_LABEL, SESSIONS, breakEvenWin, compound, expectancy, isOpen, localParts, marginNeeded, num, pipValue, positionSize, profit, recoveryNeeded, riskReward } from './learn/calc';
import type { Kind } from './learn/calc';

const money = (n: number): string => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const KINDS: Kind[] = ['usdq', 'jpy', 'usdb', 'custom'];

function Field({ label, value, set, hint, mode = 'decimal' }: { label: string; value: string; set: (v: string) => void; hint?: string; mode?: 'decimal' | 'numeric' }) {
  return (
    <label className="st-fld">{label}
      <input inputMode={mode} autoComplete="off" value={value} onChange={(e) => set(e.target.value)} />
      {hint && <small>{hint}</small>}
    </label>
  );
}
function PairSelect({ kind, set }: { kind: Kind; set: (k: Kind) => void }) {
  return (
    <label className="st-fld">Pair
      <select value={kind} onChange={(e) => set(e.target.value as Kind)}>{KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
    </label>
  );
}
function Card({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return <section className="st-calc st-rv"><h2>{title}</h2><p className="st-fine">{lead}</p>{children}</section>;
}
const Out = ({ children }: { children: React.ReactNode }) => <div className="st-out" role="status" aria-live="polite">{children}</div>;
const Hint = ({ t }: { t: string }) => <p className="st-fine">{t}</p>;

function SizeCalc() {
  const [bal, setBal] = useState('1000'); const [rk, setRk] = useState('1'); const [sl, setSl] = useState('20');
  const [k, setK] = useState<Kind>('usdq'); const [px, setPx] = useState('1.1000'); const [cv, setCv] = useState('10');
  const pv = pipValue(k, num(px), num(cv));
  const r = positionSize(num(bal), num(rk), num(sl), pv);
  return (
    <Card title="Position size" lead="How many lots to trade so that a stop loss costs exactly the amount you chose. Account in US dollars.">
      <Field label="Account balance ($)" value={bal} set={setBal} />
      <Field label="Risk per trade (%)" value={rk} set={setRk} hint="One to two percent is common." />
      <Field label="Stop loss distance (pips)" value={sl} set={setSl} />
      <PairSelect kind={k} set={setK} />
      {(k === 'jpy' || k === 'usdb') && <Field label="Current price" value={px} set={setPx} />}
      {k === 'custom' && <Field label="Pip value of one standard lot ($)" value={cv} set={setCv} />}
      <Out>{r ? <><b>{r.lots.toFixed(2)} lots</b><span>{r.units.toLocaleString('en-US')} units. You risk {money(r.risk)}.</span>{r.lots < 0.01 && <span>Your stop is too wide for this balance and risk. Reduce the risk or tighten the stop.</span>}</> : <span>Enter the figures above.</span>}</Out>
    </Card>
  );
}
function ProfitCalc() {
  const [k, setK] = useState<Kind>('usdq'); const [d, setD] = useState<'buy' | 'sell'>('buy');
  const [lots, setLots] = useState('0.10'); const [en, setEn] = useState('1.1000'); const [ex, setEx] = useState('1.1050');
  const r = profit(k, d, num(lots), num(en), num(ex));
  return (
    <Card title="Profit and loss" lead="The result of a trade in pips and US dollars.">
      <PairSelect kind={k === 'custom' ? 'usdq' : k} set={setK} />
      <label className="st-fld">Direction<select value={d} onChange={(e) => setD(e.target.value as 'buy' | 'sell')}><option value="buy">Buy (long)</option><option value="sell">Sell (short)</option></select></label>
      <Field label="Lot size" value={lots} set={setLots} />
      <Field label="Entry price" value={en} set={setEn} />
      <Field label="Exit price" value={ex} set={setEx} />
      <Out>{r ? <><b className={r.money < 0 ? 'is-neg' : ''}>{money(r.money)}</b><span>{r.pips.toFixed(1)} pips</span></> : <span>Enter the figures above.</span>}</Out>
    </Card>
  );
}
function RrCalc() {
  const [d, setD] = useState<'buy' | 'sell'>('buy'); const [en, setEn] = useState('1.1000'); const [st, setSt] = useState('1.0950'); const [tp, setTp] = useState('1.1100'); const [wr, setWr] = useState('40');
  const r = riskReward(d, num(en), num(st), num(tp));
  const w = num(wr);
  const e = r !== null && w >= 0 && w <= 100 ? expectancy(w, r) : null;
  return (
    <Card title="Risk to reward" lead="Compare what you risk with what you aim to win, and how often you need to be right.">
      <label className="st-fld">Direction<select value={d} onChange={(e2) => setD(e2.target.value as 'buy' | 'sell')}><option value="buy">Buy (long)</option><option value="sell">Sell (short)</option></select></label>
      <Field label="Entry price" value={en} set={setEn} /><Field label="Stop loss price" value={st} set={setSt} /><Field label="Take profit price" value={tp} set={setTp} />
      <Field label="Your win rate (%)" value={wr} set={setWr} hint="Use your journal, not a guess." />
      <Out>{r ? <><b>1 : {r.toFixed(2)}</b><span>You need to win {breakEvenWin(r).toFixed(1)}% of trades to break even, before costs.</span>{e !== null && <span>At {w}% wins you make {e.toFixed(2)}R per trade on average{e <= 0 ? ', which loses money over time.' : '.'}</span>}</> : <span>Stop and target must be on the correct sides of the entry.</span>}</Out>
    </Card>
  );
}
function MarginCalc() {
  const [k, setK] = useState<Kind>('usdq'); const [lots, setLots] = useState('0.50'); const [px, setPx] = useState('1.1000'); const [lv, setLv] = useState('100');
  const m = marginNeeded(k, num(lots), num(px), num(lv));
  return (
    <Card title="Margin and leverage" lead="The deposit your broker holds for a trade. If equity falls too far below it, trades are closed.">
      <PairSelect kind={k === 'custom' ? 'usdq' : k} set={setK} />
      <Field label="Lot size" value={lots} set={setLots} />
      {k === 'usdq' && <Field label="Current price" value={px} set={setPx} />}
      <Field label="Leverage (1 : x)" value={lv} set={setLv} mode="numeric" />
      <Out>{m !== null ? <><b>{money(m)}</b><span>margin held. Position value about {money(num(lots) * 100000 * (k === 'usdq' ? num(px) : 1))}.</span></> : <span>Enter the figures above.</span>}</Out>
    </Card>
  );
}
function DrawCalc() {
  const [dd, setDd] = useState('20'); const [s, setS] = useState('1000'); const [mp, setMp] = useState('3'); const [mo, setMo] = useState('12');
  const d = num(dd); const end = compound(num(s), num(mp), num(mo));
  return (
    <Card title="Drawdown and compounding" lead="Why losses are harder to recover than they look, and what steady growth would do. This is arithmetic, not a forecast.">
      <Field label="Drawdown (%)" value={dd} set={setDd} />
      <Out>{d > 0 && d < 100 ? <><b>+{recoveryNeeded(d).toFixed(1)}%</b><span>needed to get back to where you started.</span></> : <span>Enter a drawdown between 0 and 100.</span>}</Out>
      <Field label="Starting balance ($)" value={s} set={setS} /><Field label="Monthly return (%)" value={mp} set={setMp} hint="A made-up figure. Real returns are not steady." /><Field label="Months" value={mo} set={setMo} mode="numeric" />
      <Out>{Number.isFinite(end) && end >= 0 ? <><b>{money(end)}</b><span>if every month made exactly that return, which never happens in real trading.</span></> : <span>Enter the figures above.</span>}</Out>
    </Card>
  );
}
function Checklist() {
  const KEY = 'yk.site.check.v1';
  const [on, setOn] = useState<boolean[]>(() => { try { const a = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown; if (Array.isArray(a)) return CHECKLIST.map((_, i) => a[i] === true); } catch { /* none */ } return CHECKLIST.map(() => false); });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(on)); } catch { /* full */ } }, [on]);
  const n = on.filter(Boolean).length;
  return (
    <Card title="Before every trade" lead="Tick each line honestly. If you cannot, do not trade.">
      <ul className="st-check">{CHECKLIST.map((c, i) => <li key={c}><label><input type="checkbox" checked={on[i]} onChange={() => setOn(on.map((v, j) => (j === i ? !v : v)))} /><span>{c}</span></label></li>)}</ul>
      <Out><b>{n} / {CHECKLIST.length}</b><span>{n === CHECKLIST.length ? 'All clear. Trade your plan.' : 'Not ready yet.'}</span></Out>
      <button type="button" className="st-btn st-sm" onClick={() => setOn(CHECKLIST.map(() => false))}><RotateCcw size={15} aria-hidden="true" /> Clear</button>
    </Card>
  );
}

function Sessions() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 20000); return () => window.clearInterval(t); }, []);
  const weekend = ['Sat', 'Sun'].includes(localParts('UTC', now).day) && true;
  const mine = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <section className="st-sec st-dark st-sess">
      <div className="st-wrap">
        <div className="st-sh"><p className="st-eyebrow">Market hours</p><h2 className="st-h2">Which markets are open now.</h2><p className="st-lead">Your time is {mine}. Trading is busiest when two sessions overlap, usually London with New York.</p></div>
        <ul className="st-sgrid">
          {SESSIONS.map((s) => { const o = isOpen(s, now); return (
            <li key={s.id} className={'st-sc' + (o ? ' is-open' : '')}><span className="st-dot" aria-hidden="true" /><b>{s.city}</b><em>{o ? 'Open' : 'Closed'}</em><small>Local time {localParts(s.tz, now).text}</small><small>{String(s.from).padStart(2, '0')}:00 to {String(s.to).padStart(2, '0')}:00 local</small></li>
          ); })}
        </ul>
        <p className="st-fine">Hours are the main trading day in each city and follow daylight saving. Forex trades around the clock on weekdays and is closed on weekends{weekend ? ', and it is the weekend now' : ''}.</p>
      </div>
    </section>
  );
}

export default function ToolsPage() {
  const cfg = useSiteConfig();
  useEffect(() => { document.title = 'Trading tools · ' + cfg.brand; }, [cfg.brand]);
  return (
    <SiteLayout cfg={cfg}>
      <PageHead eyebrow="Tools" title="Calculators for careful traders." lead="Work out your size, your risk and your margin before you place a trade, not after." />
      <Jump items={[['Market hours', '.st-sess'], ['Lot size', '.st-calc', 0], ['Profit', '.st-calc', 1], ['Risk reward', '.st-calc', 2], ['Margin', '.st-calc', 3], ['Checklist', '.st-calc', 5], ['My plan', '.st-plan']]} />
      <Sessions />
      <section className="st-sec st-light">
        <div className="st-wrap">
          <div className="st-cgrid"><SizeCalc /><ProfitCalc /><RrCalc /><MarginCalc /><DrawCalc /><Checklist /></div>
          <Hint t="These tools use standard contract sizes and assume your account is in US dollars. Your broker's figures can differ, for example because of spreads, commissions and rounding, so confirm with them. Nothing here is financial advice." />
        </div>
      </section>
    </SiteLayout>
  );
}
// yk-eof
