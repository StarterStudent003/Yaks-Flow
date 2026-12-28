import { useCallback, useEffect, useRef, useState } from 'react';

export interface Coin { id: string; symbol: string; name: string; image: string; price: number; change: number | null; cap: number }
export interface FxData { date: string; rates: Record<string, number> }
export type Load = 'loading' | 'ok' | 'error';

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function parseCoins(raw: unknown): Coin[] {
  if (!Array.isArray(raw)) return [];
  const out: Coin[] = [];
  for (const x of raw) {
    if (typeof x !== 'object' || x === null) continue;
    const r = x as Record<string, unknown>;
    const price = num(r.current_price);
    if (typeof r.id !== 'string' || typeof r.symbol !== 'string' || price === null) continue;
    const img = typeof r.image === 'string' && /^https:\/\//.test(r.image) ? r.image : '';
    out.push({ id: r.id, symbol: r.symbol.toUpperCase().slice(0, 10), name: typeof r.name === 'string' ? r.name.slice(0, 40) : r.symbol, image: img, price, change: num(r.price_change_percentage_24h), cap: num(r.market_cap) ?? 0 });
  }
  return out;
}
export function parseFx(raw: unknown): FxData | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.date !== 'string' || typeof r.rates !== 'object' || r.rates === null) return null;
  const rates: Record<string, number> = { USD: 1 };
  for (const [k, v] of Object.entries(r.rates as Record<string, unknown>)) { const n = num(v); if (n !== null && n > 0 && /^[A-Z]{3}$/.test(k)) rates[k] = n; }
  return Object.keys(rates).length > 3 ? { date: r.date.slice(0, 10), rates } : null;
}

async function getJson(url: string, ms = 12000): Promise<unknown> {
  const c = new AbortController();
  const t = window.setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('http ' + r.status);
    return await r.json();
  } finally { window.clearTimeout(t); }
}

const COINS_URL = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&sparkline=false&price_change_percentage=24h';
const FX_URL = 'https://api.frankfurter.app/latest?from=USD';

function useFeed<T>(key: string, load: () => Promise<T>, every: number): { data: T | null; state: Load; at: number; retry: () => void } {
  const [data, setData] = useState<T | null>(() => { try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as { d: T }).d : null; } catch { return null; } });
  const [state, setState] = useState<Load>('loading');
  const [at, setAt] = useState<number>(() => { try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as { at: number }).at : 0; } catch { return 0; } });
  const busy = useRef(false);
  const run = useCallback(async () => {
    if (busy.current || document.visibilityState === 'hidden') return;
    busy.current = true;
    try {
      const d = await load();
      const t = Date.now();
      setData(d); setAt(t); setState('ok');
      try { localStorage.setItem(key, JSON.stringify({ d, at: t })); } catch { /* full */ }
    } catch { setState('error'); } finally { busy.current = false; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    void run();
    const t = window.setInterval(() => { void run(); }, every);
    const v = (): void => { if (document.visibilityState === 'visible') void run(); };
    document.addEventListener('visibilitychange', v);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, [run, every]);
  return { data, state, at, retry: () => { void run(); } };
}

export const useCoins = () => useFeed<Coin[]>('yk.site.coins.v1', async () => { const c = parseCoins(await getJson(COINS_URL)); if (c.length === 0) throw new Error('empty'); return c; }, 60000);
/** Streams trade prices from Coinbase's public feed. Reconnects if the line drops. */
export function useLive(symbols: string): Record<string, { p: number; up: boolean }> {
  const [live, setLive] = useState<Record<string, { p: number; up: boolean }>>({});
  useEffect(() => {
    if (!symbols || !('WebSocket' in window)) return;
    let ws: WebSocket | null = null; let again = 0; let stop = false;
    const buf: Record<string, number> = {};
    const open = (): void => {
      ws = new WebSocket('wss://ws-feed.exchange.coinbase.com');
      ws.onopen = () => ws?.send(JSON.stringify({ type: 'subscribe', product_ids: symbols.split(',').map((x) => x + '-USD'), channels: ['ticker_batch'] }));
      ws.onmessage = (e) => { try { const m = JSON.parse(String(e.data)) as { type?: string; product_id?: string; price?: string }; const n = Number(m.price); if (m.type === 'ticker' && m.product_id && n > 0) buf[m.product_id.split('-')[0]] = n; } catch { /* skip */ } };
      ws.onclose = () => { if (!stop) again = window.setTimeout(open, 5000); };
    };
    open();
    const flush = window.setInterval(() => {
      const got = Object.entries(buf);
      if (got.length === 0) return;
      got.forEach(([k]) => delete buf[k]);
      setLive((o) => { const n = { ...o }; got.forEach(([k, p]) => { n[k] = { p, up: o[k] ? (p === o[k].p ? o[k].up : p > o[k].p) : true }; }); return n; });
    }, 800);
    return () => { stop = true; window.clearTimeout(again); window.clearInterval(flush); ws?.close(); };
  }, [symbols]);
  return live;
}

export const useFx = () => useFeed<FxData>('yk.site.fx.v1', async () => { const f = parseFx(await getJson(FX_URL)); if (!f) throw new Error('empty'); return f; }, 1800000);

export const PAIRS: [string, string][] = [['EUR', 'USD'], ['GBP', 'USD'], ['USD', 'JPY'], ['USD', 'CHF'], ['AUD', 'USD'], ['USD', 'CAD'], ['NZD', 'USD'], ['EUR', 'GBP'], ['EUR', 'JPY'], ['GBP', 'JPY'], ['USD', 'CNY'], ['USD', 'ZAR'], ['USD', 'TRY'], ['USD', 'INR'], ['USD', 'MXN'], ['USD', 'SGD']];
/** 1 base = ? quote, from rates that are quoted per 1 USD. */
export const cross = (r: Record<string, number>, base: string, quote: string): number | null => (r[base] && r[quote] ? r[quote] / r[base] : null);
export const FLAG: Record<string, string> = { USD: 'us', EUR: 'eu', GBP: 'gb', JPY: 'jp', CHF: 'ch', AUD: 'au', CAD: 'ca', NZD: 'nz', CNY: 'cn', ZAR: 'za', TRY: 'tr', INR: 'in', MXN: 'mx', SGD: 'sg', HKD: 'hk', SEK: 'se', NOK: 'no', BRL: 'br', PLN: 'pl', DKK: 'dk', THB: 'th', KRW: 'kr', ILS: 'il', CZK: 'cz', HUF: 'hu', IDR: 'id', MYR: 'my', PHP: 'ph', RON: 'ro', BGN: 'bg', ISK: 'is' };
export function fmtPrice(n: number): string {
  const d = n >= 1000 ? 0 : n >= 1 ? 2 : n >= 0.01 ? 4 : 6;
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}
export const fmtRate = (n: number, quote: string): string => n.toLocaleString('en-US', { minimumFractionDigits: quote === 'JPY' ? 3 : 4, maximumFractionDigits: quote === 'JPY' ? 3 : 4 });
export function fmtCap(n: number): string {
  if (n >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
  if (n >= 1e9) return '$' + (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(0) + 'M';
  return '$' + Math.round(n).toLocaleString('en-US');
}
// yk-eof
