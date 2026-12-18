export type Impact = 'high' | 'medium' | 'low' | 'holiday';
export type CatId = 'inflation' | 'jobs' | 'bank' | 'growth' | 'housing' | 'trade' | 'sentiment' | 'other' | 'holiday';

export interface Cat { id: CatId; label: string; why: string }

const CATS: Record<CatId, Cat> = {
  inflation: { id: 'inflation', label: 'Inflation', why: 'How fast prices are rising. Central banks watch it closely, so the currency can move sharply.' },
  jobs: { id: 'jobs', label: 'Jobs', why: 'How healthy the job market is. A surprise here can move the currency fast.' },
  bank: { id: 'bank', label: 'Central bank', why: 'Interest-rate decisions and speeches by the people who set them. These often move prices the most.' },
  growth: { id: 'growth', label: 'Growth', why: 'How strong the economy or business activity is.' },
  housing: { id: 'housing', label: 'Housing', why: 'Home building and sales. A slower-moving signal of how the economy feels.' },
  trade: { id: 'trade', label: 'Trade', why: 'What a country sells and buys abroad.' },
  sentiment: { id: 'sentiment', label: 'Confidence', why: 'How confident people and businesses feel.' },
  other: { id: 'other', label: 'Other', why: 'Other economic news.' },
  holiday: { id: 'holiday', label: 'Holiday', why: 'Markets in this country may be closed or quiet.' },
};

/** Puts a news title into one plain-English group. */
export function categoryOf(title: string, impact: Impact): Cat {
  if (impact === 'holiday') return CATS.holiday;
  const t = title;
  if (/\b(CPI|PPI|PCE|inflation|price index|deflator|RPI)\b/i.test(t)) return CATS.inflation;
  if (/(non-?farm|NFP|payrolls|employment|unemployment|jobless|claims|\bADP\b|hourly earnings|job openings|JOLTS|labou?r)/i.test(t)) return CATS.jobs;
  if (/(rate decision|interest rate|cash rate|official bank rate|FOMC|monetary policy|press conference|minutes|statement|speaks|speech|testifies|governor|\bfed\b|\bECB\b|\bBOE\b|\bBOJ\b|\bSNB\b|\bRBA\b|\bRBNZ\b|\bBOC\b)/i.test(t)) return CATS.bank;
  if (/(GDP|PMI|retail sales|industrial|manufacturing|\bISM\b|durable|factory orders|services|business activity)/i.test(t)) return CATS.growth;
  if (/(housing|building permits|home sales|construction|house price)/i.test(t)) return CATS.housing;
  if (/(trade balance|current account|imports|exports)/i.test(t)) return CATS.trade;
  if (/(consumer confidence|sentiment|business climate|\bZEW\b|\bIfo\b|tankan|confidence)/i.test(t)) return CATS.sentiment;
  return CATS.other;
}

export const IMPACT_LABEL: Record<Impact, string> = { high: 'HIGH IMPACT', medium: 'MEDIUM', low: 'LOW', holiday: 'HOLIDAY' };
export const IMPACT_BARS: Record<Impact, number> = { high: 3, medium: 2, low: 1, holiday: 0 };

export function toImpact(v: unknown): Impact {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  return s === 'high' ? 'high' : s === 'medium' ? 'medium' : s === 'holiday' ? 'holiday' : 'low';
}

/** "EURUSD" and "XAUUSD" give the currencies whose news matters: EUR and USD. Metals are not currencies in the feed. */
export function currenciesOfPairs(pairs: string[]): Set<string> {
  const out = new Set<string>();
  for (const p of pairs) {
    const c = p.replace(/[^A-Za-z]/g, '').toUpperCase();
    if (c.length < 6) continue;
    for (const x of [c.slice(0, 3), c.slice(3, 6)]) if (x !== 'XAU' && x !== 'XAG') out.add(x);
  }
  return out;
}

export function fmtOffset(min: number): string {
  if (min === 0) return 'NOW';
  if (min % 60 === 0) { const h = min / 60; return h + (h === 1 ? ' HOUR' : ' HOURS'); }
  return min + ' MIN';
}

export function fmtCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400); const h = Math.floor((s % 86400) / 3600); const m = Math.floor((s % 3600) / 60); const sec = s % 60;
  if (d > 0) return d + 'd ' + h + 'h';
  if (h > 0) return h + 'h ' + String(m).padStart(2, '0') + 'm';
  if (m >= 10) return m + ' min';
  return m + ':' + String(sec).padStart(2, '0');
}
// yk-eof
