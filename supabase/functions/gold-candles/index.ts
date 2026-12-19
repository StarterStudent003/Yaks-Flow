// Supabase Edge Function: gold-candles
// Fetches real XAUUSD candles (1m, 5m, 15m, 30m, 1h) for the Last Option engine. No key needed.
// Optional: add the secret TWELVEDATA_API_KEY (free at twelvedata.com) as a second source if the first one is down.
// Only a signed-in administrator who finished two-factor can call it. No prices are ever invented here.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// What each timeframe is allowed to ask for, and how far back the free sources go.
const PLAN: Record<string, { yahoo: string; range: string; td: string }> = {
  '1m': { yahoo: '1m', range: '5d', td: '1min' },
  '5m': { yahoo: '5m', range: '30d', td: '5min' },
  '15m': { yahoo: '15m', range: '60d', td: '15min' },
  '30m': { yahoo: '30m', range: '60d', td: '30min' },
  '1h': { yahoo: '60m', range: '180d', td: '1h' },
};

interface Bars { t: number[]; o: number[]; h: number[]; l: number[]; c: number[] }

async function yahoo(iv: string, range: string): Promise<Bars | null> {
  try {
    const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/XAUUSD=X?interval=' + iv + '&range=' + range + '&includePrePost=false', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; YaksTradingFlow/1.0)', Accept: 'application/json' },
    });
    if (!r.ok) return null;
    const d = await r.json();
    const res = d?.chart?.result?.[0];
    const ts: number[] | undefined = res?.timestamp;
    const q = res?.indicators?.quote?.[0];
    if (!Array.isArray(ts) || !q) return null;
    const out: Bars = { t: [], o: [], h: [], l: [], c: [] };
    for (let i = 0; i < ts.length; i++) {
      const o = q.open?.[i]; const h = q.high?.[i]; const l = q.low?.[i]; const c = q.close?.[i];
      if ([o, h, l, c].some((x) => typeof x !== 'number' || !isFinite(x))) continue;
      out.t.push(ts[i] * 1000); out.o.push(o); out.h.push(h); out.l.push(l); out.c.push(c);
    }
    return out.t.length > 20 ? out : null;
  } catch { return null; }
}

async function twelve(key: string, iv: string): Promise<Bars | null> {
  try {
    const r = await fetch('https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=' + iv + '&outputsize=5000&order=ASC&timezone=UTC&apikey=' + encodeURIComponent(key));
    if (!r.ok) return null;
    const d = await r.json();
    if (!Array.isArray(d?.values)) return null;
    const out: Bars = { t: [], o: [], h: [], l: [], c: [] };
    for (const v of d.values) {
      const t = Date.parse(String(v.datetime).replace(' ', 'T') + 'Z');
      const o = Number(v.open); const h = Number(v.high); const l = Number(v.low); const c = Number(v.close);
      if (![t, o, h, l, c].every((x) => isFinite(x))) continue;
      out.t.push(t); out.o.push(o); out.h.push(h); out.l.push(l); out.c.push(c);
    }
    return out.t.length > 20 ? out : null;
  } catch { return null; }
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  // Opening the function address in a browser shows this, so you can check it is deployed.
  if (req.method === 'GET') return json({ ok: true, fn: 'gold-candles' });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json({ error: 'signin' }, 401);
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !anon) return json({ error: 'server' }, 500);
  const sb = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const ok = await sb.rpc('has_trading_access');
  if (ok.error || ok.data !== true) return json({ error: 'not-allowed' }, 403);

  let body: { tf?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad-request' }, 400); }
  const plan = PLAN[String(body.tf ?? '')];
  if (!plan) return json({ error: 'bad-request' }, 400);

  let bars = await yahoo(plan.yahoo, plan.range);
  let source = 'yahoo';
  const tdKey = Deno.env.get('TWELVEDATA_API_KEY');
  if (!bars && tdKey) { bars = await twelve(tdKey, plan.td); source = 'twelvedata'; }
  if (!bars) return json({ error: 'no-data' }, 502);
  return json({ ...bars, source, tf: body.tf });
}

// Answers every browser pre-check by allowing whatever headers it asks about, so newer app versions are never blocked.
Deno.serve(async (req: Request) => {
  const res = await handle(req);
  const h = new Headers(res.headers);
  h.set('Access-Control-Allow-Origin', '*');
  h.set('Access-Control-Allow-Headers', req.headers.get('access-control-request-headers') ?? CORS['Access-Control-Allow-Headers']);
  h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  return new Response(res.body, { status: res.status, headers: h });
});
