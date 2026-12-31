import type { Direction } from './types';
import { TIMEFRAMES } from './config';
import { CATALOG } from './instruments';
import { decimals, num } from './calc';

export interface Parsed {
  pair: string;
  direction: Direction | '';
  timeframe: string;
  entry: string;
  stopLoss: string;
  takeProfit: string;
  riskPct: string;
  setupType: string;
  rationale: string;
  /** Things the program worked out itself, shown to the trader so nothing is hidden. */
  auto: string[];
  /** Things that are still missing. */
  missing: string[];
}

const ALIAS: [RegExp, string][] = [
  [/\b(gold|xau)\b/, 'XAUUSD'], [/\bcable\b/, 'GBPUSD'], [/\bfiber\b/, 'EURUSD'], [/\baussie\b/, 'AUDUSD'],
  [/\bkiwi\b/, 'NZDUSD'], [/\bloonie\b/, 'USDCAD'], [/\bswissy\b/, 'USDCHF'],
];
const TYPES: [RegExp, string][] = [
  [/\border ?block\b|\bob\b/, 'Order block'], [/\bfvg\b|fair value/, 'Fair value gap'], [/liquidity|sweep|stop hunt/, 'Liquidity sweep'],
  [/\bbreak ?out\b/, 'Breakout'], [/\bre-?test\b/, 'Retest'], [/\breversal\b/, 'Reversal'], [/supply|demand/, 'Supply / demand zone'],
  [/\brange\b/, 'Range play'], [/\bnews\b/, 'News'], [/continuation|\btrend/, 'Trend continuation'],
];
const N = '(\\d{1,3}(?:,\\d{3})+(?!\\d)(?:\\.\\d+)?|\\d+(?:[.,]\\d+)?)';

const clean = (v: string, gold: boolean): string => {
  let t = v.trim();
  if (gold && /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else t = t.replace(',', '.');
  return t;
};

function timeframe(t: string): string {
  const names: [RegExp, string][] = [[/\b(daily|1 ?d(ay)?)\b/, 'D1'], [/\b(weekly|1 ?w(eek)?)\b/, 'W1']];
  for (const [re, tf] of names) if (re.test(t)) return tf;
  const a = /\b([mhdw])\s?(1|5|15|30|4)\b/.exec(t);
  if (a) { const l = (a[1].toUpperCase() + a[2]); if (TIMEFRAMES.some((x) => x.label === l)) return l; }
  const b = /\b(1|5|15|30|4)\s?(m|min|mins|minute|minutes|h|hr|hrs|hour|hours)\b/.exec(t);
  if (b) { const l = (/^m/.test(b[2]) ? 'M' : 'H') + b[1]; if (TIMEFRAMES.some((x) => x.label === l)) return l; }
  return '';
}

/** Reads one trade written the way people type or say it. Nothing is invented: a number is only filled if it was written or worked out from the written numbers. */
export function parseSetup(raw: string, opt: { minRR: number; lastTf: string }): Parsed {
  const text = raw.replace(/\bpoint\b/gi, '.').replace(/(\d)\s*\.\s*(\d)/g, '$1.$2');
  let t = ' ' + text.toLowerCase() + ' ';
  const out: Parsed = { pair: '', direction: '', timeframe: '', entry: '', stopLoss: '', takeProfit: '', riskPct: '', setupType: '', rationale: raw.trim(), auto: [], missing: [] };

  for (const [re, p] of ALIAS) if (re.test(t)) { out.pair = p; break; }
  if (!out.pair) {
    const re = /\b([a-z]{3})\s?[/\-_ ]?\s?([a-z]{3})\b/g; let m: RegExpExecArray | null;
    while ((m = re.exec(t))) { const c = (m[1] + m[2]).toUpperCase(); if (CATALOG.includes(c)) { out.pair = c; break; } }
  }
  out.timeframe = timeframe(t);
  const buy = t.search(/\b(buy|long)\b/), sell = t.search(/\b(sell|short)\b/);
  if (buy >= 0 && (sell < 0 || buy < sell)) out.direction = 'buy';
  else if (sell >= 0) out.direction = 'sell';
  const take = (re: RegExp): string => {
    const m = re.exec(t); if (!m) return '';
    t = t.slice(0, m.index) + ' '.repeat(m[0].length) + t.slice(m.index + m[0].length);
    return clean(m[1], out.pair === 'XAUUSD');
  };
  out.stopLoss = take(new RegExp('(?:\\bsl\\b|stop ?loss|(?<!buy |sell )\\bstop\\b)[^\\d\\n]{0,12}' + N));
  out.takeProfit = take(new RegExp('(?:\\btp(?:\\s?\\d(?![\\d.,]))?\\b|take ?profit|\\btarget\\b|\\btgt\\b)[^\\d\\n]{0,12}' + N));
  out.riskPct = take(new RegExp('\\brisk[^\\d\\n]{0,8}' + N + '\\s?%?')) || take(new RegExp(N + '\\s?%'));
  out.entry = take(new RegExp('(?:\\bentry\\b|\\benter\\b|@|\\bat\\b|\\bprice\\b|\\blimit\\b|\\bstop\\b|\\bbuy\\b|\\bsell\\b|\\blong\\b|\\bshort\\b)[^\\d\\n]{0,14}' + N));

  for (const [re, ty] of TYPES) if (re.test(t)) { out.setupType = ty; break; }

  if (!out.entry) {
    const rest = t.replace(/\b[mhdw]\s?\d{1,2}\b/g, ' ').match(new RegExp('\\b' + N + '\\b', 'g'));
    const cand = (rest ?? []).map((x) => clean(x, out.pair === 'XAUUSD')).find((x) => x.includes('.') || x.length >= 4);
    if (cand) { out.entry = cand; out.auto.push('Entry price taken from the first price in your text'); }
  }
  const e = num(out.entry), sl = num(out.stopLoss), tp = num(out.takeProfit);
  if (!out.direction && e !== null) {
    if (sl !== null) { out.direction = sl < e ? 'buy' : 'sell'; out.auto.push('Direction worked out from your stop-loss'); }
    else if (tp !== null && tp !== e) { out.direction = tp > e ? 'buy' : 'sell'; out.auto.push('Direction worked out from your take-profit'); }
  }
  if (!out.timeframe) { out.timeframe = opt.lastTf; out.auto.push('Timeframe ' + opt.lastTf + ' (the one you used last)'); }
  if (out.takeProfit === '' && e !== null && sl !== null && sl !== e && out.direction) {
    const d = Math.abs(e - sl) * opt.minRR, dec = Math.max(decimals(out.entry), decimals(out.stopLoss));
    out.takeProfit = (out.direction === 'buy' ? e + d : e - d).toFixed(dec);
    out.auto.push('Take-profit suggested at 1:' + opt.minRR + ' (change it if you wish)');
  }
  if (out.riskPct === '') out.auto.push('Risk % comes from your default');
  if (!out.pair) out.missing.push('pair');
  if (!out.direction) out.missing.push('buy or sell');
  if (!out.entry) out.missing.push('entry price');
  if (!out.stopLoss) out.missing.push('stop-loss');
  return out;
}

/** Splits a pasted message that holds several trades (blank line between them, or a new line starting with a pair). */
export function splitTrades(raw: string): string[] {
  const parts = raw.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  return parts.length ? parts : [];
}
// yk-eof
