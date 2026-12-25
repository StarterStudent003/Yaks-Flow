import { createPersisted } from '../persist';
import { HCATS } from './classify';
import type { HCat, Imp } from './classify';

export interface HItem { id: string; sourceId: string; title: string; link: string; currency: string; cat: HCat; imp: Imp; published: number; received: number; updated: number }
export interface SrcState { lastOk: number; lastTry: number; error: string; count: number }
interface Data { v: 1; items: HItem[]; src: Record<string, SrcState>; alerted: string[] }

const CATS = HCATS.map((c) => c.id);
const IMPS: Imp[] = ['low', 'normal', 'high', 'critical'];
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const text = (v: unknown, n: number): string => (typeof v === 'string' ? v.slice(0, n) : '');

export const data = createPersisted<Data>('yk.headlines.v1', () => ({ v: 1, items: [], src: {}, alerted: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const items: HItem[] = [];
  for (const x of Array.isArray(r.items) ? r.items : []) {
    if (typeof x !== 'object' || x === null) continue;
    const i = x as Record<string, unknown>;
    if (typeof i.id !== 'string' || typeof i.title !== 'string' || typeof i.link !== 'string' || !CATS.includes(i.cat as HCat) || !IMPS.includes(i.imp as Imp) || !num(i.published)) continue;
    items.push({ id: i.id, sourceId: text(i.sourceId, 40), title: i.title.slice(0, 300), link: i.link.slice(0, 600), currency: text(i.currency, 4), cat: i.cat as HCat, imp: i.imp as Imp, published: num(i.published), received: num(i.received), updated: num(i.updated) });
  }
  const src: Record<string, SrcState> = {};
  if (typeof r.src === 'object' && r.src !== null) for (const [k, v] of Object.entries(r.src as Record<string, unknown>)) {
    if (typeof v !== 'object' || v === null) continue;
    const s = v as Record<string, unknown>;
    src[k.slice(0, 40)] = { lastOk: num(s.lastOk), lastTry: num(s.lastTry), error: text(s.error, 200), count: num(s.count) };
  }
  const alerted = (Array.isArray(r.alerted) ? r.alerted : []).filter((x): x is string => typeof x === 'string').slice(-500);
  return { v: 1, items: items.slice(0, 300), src, alerted };
});
export const useHeadlines = data.use;

// The rules people set: which headlines to show, and which ones may alert.
export interface Rule { currencies: string[]; mine: boolean; cats: HCat[]; minImp: Imp }
export interface ViewRule extends Rule { breaking: boolean }
export interface AlertRule extends Rule { on: boolean; quiet: boolean }

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'AUD'] as const;
const strs = <T extends string>(v: unknown, ok: readonly T[]): T[] => (Array.isArray(v) ? v.filter((x): x is T => ok.includes(x as T)) : []);
const rule = (r: Record<string, unknown>): Rule => ({
  currencies: strs(r.currencies, CURRENCIES), mine: r.mine === true, cats: strs(r.cats, CATS),
  minImp: IMPS.includes(r.minImp as Imp) ? (r.minImp as Imp) : 'low',
});

export const view = createPersisted<ViewRule>('yk.headlines.view.v1', () => ({ currencies: [], mine: false, cats: [], minImp: 'low', breaking: false }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  return { ...rule(r), breaking: r.breaking === true };
});
export const alertRule = createPersisted<AlertRule>('yk.headlines.alerts.v1', () => ({ currencies: [], mine: true, cats: [], minImp: 'high', on: false, quiet: true }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  return { ...rule(r), on: r.on === true, quiet: r.quiet !== false };
});
export const useView = view.use;
export const useAlertRule = alertRule.use;
// yk-eof
