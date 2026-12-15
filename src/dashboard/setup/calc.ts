import type { Bias, Setup, Settings } from './types';

export interface Issue { id: string; text: string; }

export interface Metrics {
  riskPips: number | null;
  rewardPips: number | null;
  rr: number | null;
  riskAmount: number | null;
  lots: number | null;
  actualRisk: number | null;
  pipValue: number | null;
  needsConv: boolean;
}

export interface Validation {
  metrics: Metrics;
  missing: Issue[];
  errors: Issue[];
  warnings: Issue[];
  blockers: Issue[];
}

const CONTRACT = 100000;

export function num(v: string): number | null {
  const t = v.trim().replace(',', '.');
  if (t === '' || !/^[0-9]*\.?[0-9]+$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function pipSize(pair: string): number {
  return pair.slice(3, 6) === 'JPY' ? 0.01 : 0.0001;
}

export function decimals(v: string): number {
  const t = v.trim().replace(',', '.');
  const i = t.indexOf('.');
  return i < 0 ? 0 : t.length - i - 1;
}

export function pipsBetween(a: number, b: number, pair: string): number {
  return Math.round((Math.abs(a - b) / pipSize(pair)) * 10) / 10;
}

/** Value of one pip for one standard lot (100,000 units), in the account currency. */
export function pipValuePerLot(pair: string, account: string, entry: number, conv: number | null): number | null {
  const base = pair.slice(0, 3);
  const quote = pair.slice(3, 6);
  const inQuote = pipSize(pair) * CONTRACT;
  if (quote === account) return inQuote;
  if (base === account) return inQuote / entry;
  if (conv !== null && conv > 0) return inQuote * conv;
  return null;
}

/** Lots rounded DOWN to 0.01 so the risk never exceeds the chosen amount. */
export function lotSize(riskAmount: number, riskPips: number, pipValue: number): number {
  if (riskPips <= 0 || pipValue <= 0) return 0;
  return Math.floor((riskAmount / (riskPips * pipValue)) * 100 + 1e-9) / 100;
}

export function validateSetup(s: Setup, st: Settings, bias: Bias): Validation {
  const missing: Issue[] = [];
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const m: Metrics = { riskPips: null, rewardPips: null, rr: null, riskAmount: null, lots: null, actualRisk: null, pipValue: null, needsConv: false };

  const e = num(s.entry);
  const sl = num(s.stopLoss);
  const tp = num(s.takeProfit);
  if (e === null) missing.push({ id: 'entry', text: 'Enter the entry price' });
  if (sl === null) missing.push({ id: 'sl', text: 'Enter the stop-loss' });
  if (tp === null) missing.push({ id: 'tp', text: 'Enter the take-profit' });

  const risk = num(s.riskPct);
  const maxRisk = num(st.maxRisk);
  const minRR = num(st.minRR);
  if (risk === null || risk <= 0) missing.push({ id: 'risk', text: 'Enter a risk percentage above 0' });
  else if (maxRisk !== null && risk > maxRisk) errors.push({ id: 'risk-max', text: 'Risk ' + risk + '% is above your ' + maxRisk + '% maximum. Lower the risk percentage.' });

  const jpy = s.pair.slice(3, 6) === 'JPY';
  const maxDec = jpy ? 3 : 5;
  [s.entry, s.stopLoss, s.takeProfit].forEach((v) => {
    if (decimals(v) > maxDec && !warnings.some((w) => w.id === 'dec')) {
      warnings.push({ id: 'dec', text: s.pair + ' prices use at most ' + maxDec + ' decimals. Check the price you typed.' });
    }
  });

  let levelsOk = false;
  if (e !== null && sl !== null && tp !== null) {
    const buy = s.direction === 'buy';
    if (buy) {
      if (!(sl < e)) errors.push({ id: 'sl-side', text: 'For a buy, the stop-loss must be below the entry.' });
      if (!(tp > e)) errors.push({ id: 'tp-side', text: 'For a buy, the take-profit must be above the entry.' });
    } else {
      if (!(sl > e)) errors.push({ id: 'sl-side', text: 'For a sell, the stop-loss must be above the entry.' });
      if (!(tp < e)) errors.push({ id: 'tp-side', text: 'For a sell, the take-profit must be below the entry.' });
    }
    levelsOk = !errors.some((x) => x.id === 'sl-side' || x.id === 'tp-side');
    if (levelsOk) {
      m.riskPips = pipsBetween(e, sl, s.pair);
      m.rewardPips = pipsBetween(e, tp, s.pair);
      m.rr = m.riskPips > 0 ? Math.round((m.rewardPips / m.riskPips) * 100) / 100 : null;
      if (m.riskPips > 0 && m.riskPips < 5) warnings.push({ id: 'tight', text: 'Stop-loss is only ' + m.riskPips + ' pips from entry. Check it sits beyond normal price noise.' });
      if (m.rr !== null && minRR !== null && m.rr < minRR) warnings.push({ id: 'rr', text: 'Risk-to-reward ' + m.rr.toFixed(2) + ' is below your minimum of ' + minRR + '.' });
    }
  }

  if ((bias === 'bullish' && s.direction === 'sell') || (bias === 'bearish' && s.direction === 'buy')) {
    warnings.push({ id: 'bias', text: 'This ' + s.direction + ' goes against your recorded ' + bias + ' bias for the day.' });
  }

  const balance = num(st.balance);
  if (levelsOk && m.riskPips !== null && m.riskPips > 0 && e !== null) {
    const conv = num(s.convRate);
    m.pipValue = pipValuePerLot(s.pair, st.currency, e, conv);
    if (m.pipValue === null) {
      m.needsConv = true;
      warnings.push({ id: 'conv', text: 'Enter the rate that converts ' + s.pair.slice(3, 6) + ' to ' + st.currency + ' to calculate position size.' });
    } else if (balance === null || balance <= 0) {
      warnings.push({ id: 'balance', text: 'Set your account balance under Risk settings to calculate position size.' });
    } else if (risk !== null && risk > 0) {
      m.riskAmount = Math.round(balance * (risk / 100) * 100) / 100;
      m.lots = lotSize(m.riskAmount, m.riskPips, m.pipValue);
      m.actualRisk = Math.round(m.lots * m.riskPips * m.pipValue * 100) / 100;
      if (m.lots < 0.01) warnings.push({ id: 'minlot', text: 'The risk amount is too small for the 0.01 minimum lot at this stop distance.' });
    }
  }

  const blockers: Issue[] = [...missing, ...errors];
  if (s.rationale.trim() === '') blockers.push({ id: 'rationale', text: 'Record your reasoning for this trade.' });
  return { metrics: m, missing, errors, warnings, blockers };
}

export function fibLevels(high: number, low: number, bearishLeg: boolean): { label: string; price: number }[] {
  const range = high - low;
  const at = (r: number): number => (bearishLeg ? low + range * r : high - range * r);
  const ext = (x: number): number => (bearishLeg ? low - range * (x - 1) : high + range * (x - 1));
  return [
    { label: '0%', price: at(0) },
    { label: '23.6%', price: at(0.236) },
    { label: '38.2%', price: at(0.382) },
    { label: '50%', price: at(0.5) },
    { label: '61.8%', price: at(0.618) },
    { label: '78.6%', price: at(0.786) },
    { label: '100%', price: at(1) },
    { label: '127.2% ext', price: ext(1.272) },
    { label: '161.8% ext', price: ext(1.618) },
  ];
}
// yk-eof
