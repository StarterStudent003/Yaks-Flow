import { useEffect, useState } from 'react';
import LiveForex from './Tv';

type Kind = 'forex' | 'crypto';
const LIST: [string, Kind][] = [['EUR/USD', 'forex'], ['GBP/USD', 'forex'], ['USD/JPY', 'forex'], ['USD/CHF', 'forex'], ['AUD/USD', 'forex'], ['USD/CAD', 'forex'], ['BTC/USD', 'crypto'], ['ETH/USD', 'crypto'], ['SOL/USD', 'crypto'], ['XRP/USD', 'crypto']];
interface Tick { price: number; dir: 'up' | 'down' | ''; change: number | null }

/** Real trades and quotes from Kraken's public feed. Nothing is invented: a price only moves when the market sends one. */
function useKraken(): { ticks: Record<string, Tick>; failed: boolean } {
  const [ticks, setTicks] = useState<Record<string, Tick>>({});
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!('WebSocket' in window)) { setFailed(true); return; }
    let ws: WebSocket | null = null; let again = 0; let stop = false; let got = false;
    const buf: Record<string, { price: number; change: number | null }> = {};
    const open = (): void => {
      ws = new WebSocket('wss://ws.kraken.com/v2');
      ws.onopen = () => ws?.send(JSON.stringify({ method: 'subscribe', params: { channel: 'ticker', symbol: LIST.map(([s]) => s), event_trigger: 'bbo' } }));
      ws.onmessage = (e) => {
        try {
          const m = JSON.parse(String(e.data)) as { channel?: string; data?: { symbol?: string; bid?: number; ask?: number; last?: number; change_pct?: number }[] };
          if (m.channel !== 'ticker' || !m.data) return;
          m.data.forEach((d) => {
            const mid = d.bid && d.ask ? (d.bid + d.ask) / 2 : d.last;
            if (d.symbol && mid && mid > 0) { got = true; buf[d.symbol] = { price: mid, change: typeof d.change_pct === 'number' ? d.change_pct : null }; }
          });
        } catch { /* skip */ }
      };
      ws.onclose = () => { if (!stop) again = window.setTimeout(open, 4000); };
    };
    open();
    const flush = window.setInterval(() => {
      const items = Object.entries(buf);
      if (items.length === 0) return;
      items.forEach(([k]) => delete buf[k]);
      setFailed(false);
      setTicks((old) => {
        const next = { ...old };
        items.forEach(([k, v]) => { const was = old[k]; next[k] = { ...v, dir: !was ? '' : v.price > was.price ? 'up' : v.price < was.price ? 'down' : was.dir }; });
        return next;
      });
    }, 500);
    const give = window.setTimeout(() => { if (!got) setFailed(true); }, 12000);
    return () => { stop = true; window.clearTimeout(again); window.clearTimeout(give); window.clearInterval(flush); ws?.close(); };
  }, []);
  return { ticks, failed };
}

const fmt = (n: number, pair: string): string => {
  const d = pair.indexOf('JPY') > 0 ? 3 : n >= 100 ? 2 : n >= 2 ? 4 : 5;
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
};

/** Each digit rolls in when it changes. */
export function Digits({ text }: { text: string }) {
  return <span className="st-digits" aria-label={text}>{text.split('').map((c, i) => <i key={i + '-' + c + '-' + text.length} aria-hidden="true">{c}</i>)}</span>;
}

export default function LiveBoard() {
  const { ticks, failed } = useKraken();
  const [late, setLate] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setLate(true), 12000); return () => window.clearTimeout(t); }, []);
  const [show, setShow] = useState<'all' | Kind>('all');
  if (failed) return <LiveForex />;
  return (
    <section className="st-sec st-dark st-board">
      <div className="st-wrap">
        <div className="st-sh st-rv"><p className="st-eyebrow">Live prices</p><h2 className="st-h2">Forex and crypto, moving now.</h2></div>
        <div className="st-filter" role="group" aria-label="Filter prices">
          {(['all', 'forex', 'crypto'] as const).map((k) => <button type="button" key={k} className={show === k ? 'is-on' : ''} aria-pressed={show === k} onClick={() => setShow(k)}>{k === 'all' ? 'All' : k === 'forex' ? 'Forex' : 'Crypto'}</button>)}
        </div>
        <ul className="st-blist">
          {LIST.filter(([p, k]) => (show === 'all' || k === show) && (!late || ticks[p])).map(([pair, k]) => { const t = ticks[pair]; return (
            <li key={pair} className={t && t.dir ? 'is-' + t.dir : ''}>
              <span className="st-bp"><b>{pair}</b><small>{k === 'forex' ? 'Forex' : 'Crypto'}</small></span>
              <span className="st-bv">{t ? <Digits text={fmt(t.price, pair)} /> : <small>Waiting</small>}
                {t && t.change !== null && <small className="st-bc">{(t.change >= 0 ? '+' : '−') + Math.abs(t.change).toFixed(2) + '%'}</small>}</span>
            </li>
          ); })}
        </ul>
        <p className="st-fine">Live mid prices from Kraken's public market feed, with the 24 hour change. Your broker's prices can differ. Forex moves little or not at all at weekends.</p>
      </div>
    </section>
  );
}
// yk-eof
