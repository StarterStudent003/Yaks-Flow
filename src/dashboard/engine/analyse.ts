import { aggregate, clean, closedOnly } from './indicators';
import type { Candles } from './indicators';
import { backtest, summarize } from './backtest';
import type { Stats } from './backtest';
import { TF_MS, closedIdx, nearestLevel, prep, signalAt, trendAt } from './strategy';
import type { Cfg, Series, Sig, TfId } from './strategy';

export interface RawData { m1: Candles; m5: Candles; m15: Candles; m30: Candles; h1: Candles }
export interface NewsLite { title: string; currency: string; at: number; impact: string }
export interface TfRow { tf: TfId; trend: 'up' | 'down' | 'flat'; rsi: number; atr: number; support: number | null; resistance: number | null }
export interface Candidate { cfg: Cfg; train: Stats; test: Stats }
export interface Analysis {
  price: number | null;
  priceAt: number;
  tfs: TfRow[];
  candidates: Candidate[];
  best: Candidate | null;
  signal: Sig | null;
  ok: boolean;
  why: string[];
  news: { block: boolean; text: string };
  zone: { fast: number; slow: number } | null;
  days: number;
}
export interface Opts { minWin: number; spread: number }

const CFG_TFS: Cfg['tf'][] = ['5m', '15m', '30m', '1h'];
const RRS = [0.75, 1, 1.5, 2];
export const MIN_TRAIN = 12;
export const MIN_TEST = 8;

const trendName = (v: number): 'up' | 'down' | 'flat' => (v === 1 ? 'up' : v === -1 ? 'down' : 'flat');

/** Everything in one pass: read the six timeframes, test the rules on history, and only then look at right now. */
export function analyse(raw: RawData, news: NewsLite[], now: number, o: Opts): Analysis {
  const why: string[] = [];
  const closed = (c: Candles, tf: TfId): Series => prep(closedOnly(clean(c), TF_MS[tf], now), TF_MS[tf]);
  const clean1h = clean(raw.h1);
  const S: Record<TfId, Series> = {
    '1m': closed(raw.m1, '1m'), '5m': closed(raw.m5, '5m'), '15m': closed(raw.m15, '15m'), '30m': closed(raw.m30, '30m'),
    '1h': closed(raw.h1, '1h'), '4h': prep(closedOnly(aggregate(clean1h, TF_MS['4h']), TF_MS['4h'], now), TF_MS['4h']),
  };
  const out: Analysis = { price: null, priceAt: 0, tfs: [], candidates: [], best: null, signal: null, ok: false, why, news: { block: false, text: '' }, zone: null, days: 0 };

  // The latest price: the newest 1 minute bar if it is fresh, otherwise the 5 minute bar.
  const m1 = S['1m'].c;
  const m5 = S['5m'].c;
  if (m1.t.length > 0 && now - m1.t[m1.t.length - 1] < 20 * 60000) { out.price = m1.c[m1.c.length - 1]; out.priceAt = m1.t[m1.t.length - 1] + 60000; }
  else if (m5.t.length > 0) { out.price = m5.c[m5.c.length - 1]; out.priceAt = m5.t[m5.t.length - 1] + 300000; }
  if (out.price === null) { why.push('No recent gold prices were received.'); return out; }
  if (now - out.priceAt > 3 * 3600000) why.push('The newest price is old. The market may be closed (weekend).');

  for (const tf of Object.keys(TF_MS) as TfId[]) {
    const s = S[tf];
    const i = s.c.t.length - 1;
    if (i < 0) continue;
    out.tfs.push({
      tf, trend: trendName(trendAt(s, i)), rsi: Number.isFinite(s.rsi[i]) ? s.rsi[i] : NaN, atr: Number.isFinite(s.atr[i]) ? s.atr[i] : NaN,
      support: nearestLevel(s, i, out.price, false), resistance: nearestLevel(s, i, out.price, true),
    });
  }

  // Test every rule set on history: choose on the first 70 percent, then report on the last 30 percent it never saw.
  for (const tf of CFG_TFS) {
    const E = S[tf];
    if (E.c.t.length < 200) continue;
    const t0 = E.c.t[60];
    const t1 = E.c.t[E.c.t.length - 1] + 1;
    const cut = t0 + 0.7 * (t1 - t0);
    for (const rr of RRS) for (const strict of [true, false]) for (const strong of [true, false]) {
      const cfg: Cfg = { tf, rr, strict, strong };
      out.candidates.push({
        cfg,
        train: summarize(backtest(E, S['1h'], S['4h'], cfg, o.spread, t0, cut)),
        test: summarize(backtest(E, S['1h'], S['4h'], cfg, o.spread, cut, t1)),
      });
    }
  }
  // Choose only among rule sets that already earned the win rate AND made money on the practice period.
  const hit = (c: Candidate): boolean => c.train.winRate >= o.minWin - 0.03 && c.train.avgR > 0;
  const pool = out.candidates.filter((c) => c.train.trades >= MIN_TRAIN).sort((a, b) => Number(hit(b)) - Number(hit(a)) || b.train.avgR - a.train.avgR || b.train.winRate - a.train.winRate);
  out.best = pool.length > 0 ? pool[0] : null;
  out.candidates.sort((a, b) => b.test.avgR - a.test.avgR);
  out.candidates = out.candidates.slice(0, 6);
  out.days = Math.max(0, Math.round((S['5m'].c.t.length > 0 ? (now - S['5m'].c.t[0]) : 0) / 86400000));

  // News: gold moves hard on US data, so no new trade around it.
  const ev = news.filter((n) => n.impact === 'high' && n.currency === 'USD').sort((a, b) => a.at - b.at);
  const near = ev.find((n) => n.at - now < 30 * 60000 && now - n.at < 10 * 60000);
  const soon = ev.find((n) => n.at > now && n.at - now < 3 * 3600000);
  if (near) { out.news = { block: true, text: 'High-impact US news "' + near.title + '" is ' + (near.at > now ? 'in ' + Math.max(1, Math.round((near.at - now) / 60000)) + ' min' : 'just out') + '. Wait until it settles.' }; }
  else if (soon) out.news = { block: false, text: 'US news "' + soon.title + '" in ' + Math.round((soon.at - now) / 60000) + ' min. A trade may be cut short by it.' };

  if (out.best === null) { why.push('There is not enough price history to test the rules yet.'); return out; }
  const E = S[out.best.cfg.tf];
  out.zone = { fast: E.e20[E.c.t.length - 1], slow: E.e50[E.c.t.length - 1] };
  const t = out.best.test;
  if (t.trades < MIN_TEST) why.push('Only ' + t.trades + ' test trades: too few to trust the rules right now.');
  else if (t.winRate < o.minWin) why.push('On history the rules won ' + Math.round(t.winRate * 100) + '% of ' + t.trades + ' unseen trades, below your ' + Math.round(o.minWin * 100) + '% minimum.');
  if (t.avgR <= 0) why.push('On history the rules did not make money after the spread.');
  if (out.best.train.winRate < o.minWin - 0.05) why.push('The rules did not reach your win rate in the practice period either.');
  if (out.news.block) why.push(out.news.text);

  // Is there a setup in the last 3 closed bars that price has not yet run away from?
  const last = E.c.t.length - 1;
  for (let k = 0; k < 3 && out.signal === null; k++) {
    const s = signalAt(E, last - k, S['1h'], S['4h'], out.best.cfg, o.spread);
    if (s) out.signal = s;
  }
  if (out.signal === null) why.push('No entry signal on the ' + out.best.cfg.tf + ' chart right now. Gold has not pulled back and turned in the trend direction.');
  else {
    const s = out.signal;
    const run = Math.abs(out.price - s.entry);
    const gone = s.side === 'buy' ? out.price <= s.sl || out.price - s.entry > 0.5 * (s.tp - s.entry) : out.price >= s.sl || s.entry - out.price > 0.5 * (s.entry - s.tp);
    if (gone || run > 1.5 * s.atr) { why.push('The signal has already moved away from price. Chasing it would break the risk plan.'); out.signal = null; }
  }
  out.ok = out.signal !== null && t.trades >= MIN_TEST && t.winRate >= o.minWin && t.avgR > 0 && out.best.train.winRate >= o.minWin - 0.05 && !out.news.block;
  if (out.ok) why.length = 0;
  return out;
}

export { closedIdx };
export type { Candles };
// yk-eof
