import { pipsBetween } from '../setup/calc';

export type Bias = 'buy' | 'sell' | 'wait';

export interface Reading {
  readable: boolean;
  bias: Bias;
  pair: string;
  timeframe: string;
  lastPrice: number | null;
  axisMin: number | null;
  axisMax: number | null;
  entry: number | null;
  stopLoss: number | null;
  tp1: number | null;
  tp2: number | null;
  rationale: string;
  warnings: string[];
}

export interface Verdict {
  /** Problems block "Apply". Notes are shown but do not block. */
  problems: string[];
  notes: string[];
  riskPips: number;
  rewardPips: number;
  rr: number | null;
}

const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Pulls the JSON object out of a reply and keeps only fields of the right type. Returns null if there is none. */
export function parseReading(text: string): Reading | null {
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  let o: Record<string, unknown>;
  try { o = JSON.parse(text.slice(a, b + 1)) as Record<string, unknown>; } catch { return null; }
  if (!o || typeof o !== 'object') return null;
  const bias: Bias = o.bias === 'buy' || o.bias === 'sell' ? o.bias : 'wait';
  const warnings = Array.isArray(o.warnings) ? o.warnings.filter((w): w is string => typeof w === 'string').map((w) => w.slice(0, 200)).slice(0, 6) : [];
  return {
    readable: o.readable === true,
    bias,
    pair: str(o.pair, 12).toUpperCase().replace(/[^A-Z]/g, ''),
    timeframe: str(o.timeframe, 6).toUpperCase(),
    lastPrice: n(o.lastPrice),
    axisMin: n(o.axisMin),
    axisMax: n(o.axisMax),
    entry: n(o.entry),
    stopLoss: n(o.stopLoss),
    tp1: n(o.tp1),
    tp2: n(o.tp2),
    rationale: str(o.rationale, 700),
    warnings,
  };
}

/**
 * Sanity checks on numbers read from a picture. The reading can be wrong, so nothing is applied
 * unless the levels are on the correct sides of each other and close to the price on the chart.
 */
export function checkReading(r: Reading, pair: string, minRR: number): Verdict {
  const problems: string[] = [];
  const notes: string[] = [];
  const v: Verdict = { problems, notes, riskPips: 0, rewardPips: 0, rr: null };
  if (!r.readable) { problems.push('The price scale on the picture could not be read clearly.'); return v; }
  if (r.bias === 'wait') { notes.push('No clean trade was found on this picture. Waiting is a valid answer.'); problems.push('No trade suggested.'); return v; }
  const { entry, stopLoss, tp1 } = r;
  if (entry === null || stopLoss === null || tp1 === null) { problems.push('Entry, stop loss or target is missing.'); return v; }
  const buy = r.bias === 'buy';
  if (buy && !(stopLoss < entry && entry < tp1)) problems.push('For a buy the stop loss must be below the entry and the target above it.');
  if (!buy && !(stopLoss > entry && entry > tp1)) problems.push('For a sell the stop loss must be above the entry and the target below it.');
  if (r.tp2 !== null && ((buy && r.tp2 <= tp1) || (!buy && r.tp2 >= tp1))) { notes.push('The second target was ignored because it is not beyond the first.'); }
  const last = r.lastPrice;
  if (last !== null) {
    const far = pair === 'XAUUSD' ? 0.012 : 0.006;
    if (Math.abs(entry - last) / last > far) notes.push('The entry is far from the last price on the picture. Check it before using it.');
  } else notes.push('The last price could not be read, so the entry could not be compared with it.');
  if (r.axisMin !== null && r.axisMax !== null && r.axisMax > r.axisMin) {
    const pad = (r.axisMax - r.axisMin) * 0.6;
    for (const p of [entry, stopLoss, tp1]) {
      if (p < r.axisMin - pad || p > r.axisMax + pad) { problems.push('A level is far outside the price range shown, so it was probably misread.'); break; }
    }
  }
  v.riskPips = pipsBetween(entry, stopLoss, pair);
  v.rewardPips = pipsBetween(entry, tp1, pair);
  if (v.riskPips <= 0) problems.push('The stop loss is on top of the entry.');
  else {
    v.rr = Math.round((v.rewardPips / v.riskPips) * 100) / 100;
    if (v.rr < minRR) notes.push('Reward to risk is ' + v.rr + ', below your minimum of ' + minRR + '.');
  }
  return v;
}

/** Prints a price with the number of decimals the pair normally uses. */
export function priceText(p: number, pair: string): string {
  const d = pair.endsWith('JPY') ? 3 : pair === 'XAUUSD' ? 2 : 5;
  return p.toFixed(d);
}
// yk-eof
