import { currenciesOfPairs } from '../news/classify';
import type { HItem, Rule, ViewRule } from './store';

export const BREAKING_MS = 30 * 60000;

/** The same test is used for what you see and for what may alert you. */
export function matches(i: HItem, r: Rule, pairs: string[]): boolean {
  if (r.currencies.length > 0 && !r.currencies.includes(i.currency)) return false;
  if (r.mine && !currenciesOfPairs(pairs).has(i.currency)) return false;
  if (r.cats.length > 0 && !r.cats.includes(i.cat)) return false;
  const rank = { low: 0, normal: 1, high: 2, critical: 3 };
  return rank[i.imp] >= rank[r.minImp];
}
export const matchesView = (i: HItem, r: ViewRule, pairs: string[], now: number): boolean => matches(i, r, pairs) && (!r.breaking || now - i.published <= BREAKING_MS);

export interface Preset { id: string; label: string; set: Partial<ViewRule> }
export const PRESETS: Preset[] = [
  { id: 'all', label: 'Everything', set: { currencies: [], mine: false, cats: [], minImp: 'low', breaking: false } },
  { id: 'usd', label: 'USD news', set: { currencies: ['USD'], mine: false, cats: [], minImp: 'low', breaking: false } },
  { id: 'eurgbp', label: 'EUR and GBP', set: { currencies: ['EUR', 'GBP'], mine: false, cats: [], minImp: 'low', breaking: false } },
  { id: 'banks', label: 'Central banks', set: { currencies: [], mine: false, cats: ['rates', 'speeches'], minImp: 'low', breaking: false } },
  { id: 'high', label: 'High impact', set: { currencies: [], mine: false, cats: [], minImp: 'high', breaking: false } },
  { id: 'pairs', label: 'My pairs', set: { currencies: [], mine: true, cats: [], minImp: 'low', breaking: false } },
  { id: 'breaking', label: 'Breaking (30 min)', set: { currencies: [], mine: false, cats: [], minImp: 'low', breaking: true } },
];
const same = (a: unknown[], b: unknown[]): boolean => a.length === b.length && a.every((x) => b.includes(x));
export function activePreset(r: ViewRule): string {
  for (const p of PRESETS) {
    const s = p.set as ViewRule;
    if (same(s.currencies, r.currencies) && s.mine === r.mine && same(s.cats, r.cats) && s.minImp === r.minImp && s.breaking === r.breaking) return p.id;
  }
  return '';
}
// yk-eof
