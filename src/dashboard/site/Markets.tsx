import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { FLAG, PAIRS, cross, fmtCap, fmtPrice, fmtRate, useCoins, useFx, useLive } from './market';
import type { Coin } from './market';
import { Digits } from './LiveBoard';

const hm = (t: number): string => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function Flag({ cur, size = 26 }: { cur: string; size?: number }) {
  const cc = FLAG[cur];
  const [bad, setBad] = useState(false);
  if (!cc || bad) return <span className="st-flag st-flag-t" style={{ width: size, height: size }} aria-hidden="true">{cur.slice(0, 3)}</span>;
  return <img className="st-flag" src={'https://flagcdn.com/w80/' + cc + '.png'} alt="" width={size} height={size} loading="lazy" onError={() => setBad(true)} />;
}
function CoinLogo({ c }: { c: Coin }) {
  const [bad, setBad] = useState(false);
  if (!c.image || bad) return <span className="st-coin st-flag-t" aria-hidden="true">{c.symbol.slice(0, 3)}</span>;
  return <img className="st-coin" src={c.image} alt="" width={30} height={30} loading="lazy" onError={() => setBad(true)} />;
}
const Chg = ({ v }: { v: number | null }) => v === null ? <span className="st-chg">n/a</span> : (
  <span className={'st-chg ' + (v >= 0 ? 'is-up' : 'is-down')}>{v >= 0 ? '+' : '−'}{Math.abs(v).toFixed(2)}%</span>
);

export function CryptoTable() {
  const { data, state, at, retry } = useCoins();
  const [mode, setMode] = useState<'cap' | 'price' | 'up' | 'down' | 'fav'>('cap');
  const [q, setQ] = useState('');
  const [fav, setFav] = useState<string[]>(() => { try { const a = JSON.parse(localStorage.getItem('yk.site.fav.v1') ?? '[]') as unknown; return Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : []; } catch { return []; } });
  useEffect(() => { try { localStorage.setItem('yk.site.fav.v1', JSON.stringify(fav)); } catch { /* full */ } }, [fav]);
  const rows = useMemo(() => {
    if (!data) return [];
    const s = q.trim().toLowerCase();
    let list = data.filter((c) => !s || c.name.toLowerCase().indexOf(s) >= 0 || c.symbol.toLowerCase().indexOf(s) >= 0);
    if (mode === 'price') list = [...list].sort((a, b) => b.price - a.price);
    if (mode === 'up') list = [...list].sort((a, b) => (b.change ?? -1e9) - (a.change ?? -1e9));
    if (mode === 'down') list = [...list].sort((a, b) => (a.change ?? 1e9) - (b.change ?? 1e9));
    if (mode === 'fav') list = list.filter((c) => fav.indexOf(c.id) >= 0);
    return list.slice(0, 10);
  }, [data, mode, q, fav]);
  const live = useLive(rows.map((c) => c.symbol).filter((x) => x !== 'USDT' && x !== 'USDC').sort().join(','));
  return (
    <div className="st-panel">
      <div className="st-ph">
        <h3>Crypto</h3>
      </div>
      <div className="st-tools">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a coin" aria-label="Search a coin" />
        <div className="st-filter" role="group" aria-label="Filter coins">
          {([['cap', 'Biggest'], ['price', 'Highest price'], ['up', 'Gainers'], ['down', 'Losers'], ['fav', 'Saved']] as const).map(([k, label]) => <button type="button" key={k} className={mode === k ? 'is-on' : ''} aria-pressed={mode === k} onClick={() => setMode(k)}>{label}</button>)}
        </div>
      </div>
      <div className="st-rows" aria-live="polite">
        {rows.map((c) => (
          <div key={c.id} className="st-row">
            <button type="button" className={'st-star' + (fav.indexOf(c.id) >= 0 ? ' is-on' : '')} aria-label={'Save ' + c.name} aria-pressed={fav.indexOf(c.id) >= 0} onClick={() => setFav((f) => (f.indexOf(c.id) >= 0 ? f.filter((x) => x !== c.id) : [...f, c.id]))}>★</button>
            <CoinLogo c={c} />
            <span className="st-nm"><b>{c.name}</b><small>{c.symbol}</small></span>
            <span className="st-px"><span className={live[c.symbol] ? (live[c.symbol].up ? 'st-up' : 'st-down') : ''}><Digits text={'$' + fmtPrice(live[c.symbol]?.p ?? c.price)} /></span><small>{fmtCap(c.cap)}</small></span>
            <Chg v={c.change} />
          </div>
        ))}
        {rows.length === 0 && data && <p className="st-empty">{mode === 'fav' ? 'Tap a star to save a coin here.' : 'No coin matches that.'}</p>}
        {!data && Array.from({ length: 6 }, (_, i) => <div key={i} className="st-row st-sk" aria-hidden="true" />)}
      </div>
      <div className="st-pf">
        {state === 'error' && data === null
          ? <span>Prices are not available right now. <button type="button" className="st-lnk" onClick={retry}><RefreshCw size={13} aria-hidden="true" /> Try again</button></span>
          : <span>{at ? 'Updated ' + hm(at) + (state === 'error' ? ' (retrying)' : '') : 'Loading…'} · Prices in US dollars from CoinGecko, refreshed every minute. 24 h change.</span>}
      </div>
    </div>
  );
}

export function FxPanel() {
  const { data, state, at, retry } = useFx();
  const [amt, setAmt] = useState<string>('100');
  const [from, setFrom] = useState<string>('USD');
  const [to, setTo] = useState<string>('EUR');
  const list = data ? Object.keys(data.rates).filter((k) => FLAG[k]).sort() : [];
  const out = data ? cross(data.rates, from, to) : null;
  const n = Number(amt.replace(/,/g, ''));
  const [copied, setCopied] = useState('');
  return (
    <div className="st-panel">
      <div className="st-ph"><h3>Currencies</h3><span className="st-pill">ECB daily rates</span></div>
      <div className="st-fx">
        {data && PAIRS.map(([b, q]) => { const r = cross(data.rates, b, q); return r === null ? null : (
          <div key={b + q} className="st-pair">
            <span className="st-flags"><Flag cur={b} size={24} /><Flag cur={q} size={24} /></span>
            <b>{b}/{q}</b><span className="st-rt">{fmtRate(r, q)}</span>
          </div>
        ); })}
        {!data && Array.from({ length: 8 }, (_, i) => <div key={i} className="st-pair st-sk" aria-hidden="true" />)}
      </div>
      {data && (
        <div className="st-conv">
          <label><span>Amount</span><input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="Amount to convert" /></label>
          <label><span>From</span><select value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From currency">{list.map((k) => <option key={k}>{k}</option>)}</select></label>
          <label><span>To</span><select value={to} onChange={(e) => setTo(e.target.value)} aria-label="To currency">{list.map((k) => <option key={k}>{k}</option>)}</select></label>
          <div className="st-res" aria-live="polite">{out !== null && Number.isFinite(n) ? <><small>{n.toLocaleString('en-US')} {from} =</small><b>{(n * out).toLocaleString('en-US', { maximumFractionDigits: 4 })} {to}</b></> : <small>Type an amount.</small>}</div>
          <div className="st-quick">
            {['100', '500', '1000', '10000'].map((v) => <button type="button" key={v} onClick={() => setAmt(v)}>{Number(v).toLocaleString('en-US')}</button>)}
            <button type="button" onClick={() => { setFrom(to); setTo(from); }}>Swap</button>
            <button type="button" onClick={() => { if (out !== null && Number.isFinite(n)) navigator.clipboard?.writeText(n + ' ' + from + ' = ' + (n * out).toFixed(4) + ' ' + to).then(() => setCopied('Copied'), () => setCopied('')); }}>{copied || 'Copy'}</button>
          </div>
        </div>
      )}
      <div className="st-pf">
        {state === 'error' && data === null
          ? <span>Rates are not available right now. <button type="button" className="st-lnk" onClick={retry}><RefreshCw size={13} aria-hidden="true" /> Try again</button></span>
          : <span>{data ? 'Rates of ' + data.date : 'Loading…'}{at ? ' · checked ' + hm(at) : ''} · European Central Bank reference rates, published once each working day. They are not live trading quotes and not an offer to deal.</span>}
      </div>
    </div>
  );
}

/** The scrolling strip under the hero. Shows nothing until real prices have arrived. */
export function Ticker() {
  const c = useCoins();
  const f = useFx();
  const items: { k: string; label: string; v: string; up: boolean | null }[] = [];
  (c.data ?? []).slice(0, 8).forEach((x) => items.push({ k: x.id, label: x.symbol, v: '$' + fmtPrice(x.price), up: x.change === null ? null : x.change >= 0 }));
  if (f.data) PAIRS.slice(0, 7).forEach(([b, q]) => { const r = cross(f.data!.rates, b, q); if (r !== null) items.push({ k: b + q, label: b + '/' + q, v: fmtRate(r, q), up: null }); });
  if (items.length === 0) return <div className="st-tick" aria-hidden="true"><span className="st-tick-w">Loading market prices…</span></div>;
  const row = items.map((i) => (
    <span key={i.k} className="st-ti"><b>{i.label}</b>{i.v}{i.up !== null && <em className={i.up ? 'is-up' : 'is-down'}>{i.up ? '+' : '−'}</em>}</span>
  ));
  return (
    <div className="st-tick" role="marquee" aria-label="Market prices">
      <div className="st-track">{row}{row}</div>
    </div>
  );
}
// yk-eof
