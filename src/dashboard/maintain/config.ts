import { useMemo } from 'react';
import { createPersisted } from '../persist';
import { supabase } from '../../lib/supabase';
import { BY_KEY, MODULES, REGISTRY, defaults, slugOf } from './registry';
import type { Item } from './registry';

export type Val = boolean | string | number;
export type Values = Record<string, Val>;

export interface Announcement {
  id: string; title: string; body: string;
  level: 'info' | 'success' | 'warning' | 'critical';
  show_on: 'all' | 'login' | 'dashboard';
  starts_at: string; ends_at: string | null; active: boolean;
}

interface Cache { at: number; values: Values; ann: Announcement[] }

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Accepts a stored value only if it is valid for its control. Anything else becomes the default. */
export function clean(item: Item, v: unknown): Val {
  switch (item.t) {
    case 'bool': return typeof v === 'boolean' ? v : item.d;
    case 'num': {
      const n = typeof v === 'number' ? v : Number.NaN;
      if (!Number.isFinite(n)) return item.d;
      return Math.min(item.max ?? n, Math.max(item.min ?? n, n));
    }
    case 'color': return typeof v === 'string' && HEX.test(v) ? v.toUpperCase() : item.d;
    case 'sel': return typeof v === 'string' && (item.opts ?? []).some((o) => o.v === v) ? v : item.d;
    default: return typeof v === 'string' ? v.slice(0, item.len ?? 120) : item.d;
  }
}

/** Only known keys, each checked. Unknown keys are dropped. */
export function cleanAll(raw: unknown): Values {
  const out: Values = {};
  if (typeof raw !== 'object' || raw === null) return out;
  const r = raw as Record<string, unknown>;
  for (const k of Object.keys(r)) {
    const item = BY_KEY[k];
    if (!item) continue;
    const v = clean(item, r[k]);
    if (v !== item.d) out[k] = v;
  }
  return out;
}

const cleanAnn = (raw: unknown): Announcement[] => {
  if (!Array.isArray(raw)) return [];
  const levels = ['info', 'success', 'warning', 'critical'];
  const shows = ['all', 'login', 'dashboard'];
  const out: Announcement[] = [];
  for (const a of raw.slice(0, 20)) {
    if (typeof a !== 'object' || a === null) continue;
    const r = a as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.title !== 'string') continue;
    out.push({
      id: r.id.slice(0, 60), title: r.title.slice(0, 120),
      body: typeof r.body === 'string' ? r.body.slice(0, 2000) : '',
      level: (levels.includes(r.level as string) ? r.level : 'info') as Announcement['level'],
      show_on: (shows.includes(r.show_on as string) ? r.show_on : 'all') as Announcement['show_on'],
      starts_at: typeof r.starts_at === 'string' ? r.starts_at : '',
      ends_at: typeof r.ends_at === 'string' ? r.ends_at : null,
      active: r.active !== false,
    });
  }
  return out;
};

const store = createPersisted<Cache>('yk.cfg.v1', () => ({ at: 0, values: {}, ann: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  return { at: typeof r.at === 'number' ? r.at : 0, values: cleanAll(r.values), ann: cleanAnn(r.ann) };
});

/** The value of every control, with the default filled in. */
export const effective = (values: Values): Values => ({ ...defaults(), ...values });

export function useCfg(): Values { const snap = store.use(); return useMemo(() => effective(snap.values), [snap.values]); }
export function useLoadedAt(): number { return store.use().at; }
export function useAnnouncements(): Announcement[] { return store.use().ann; }
export function clearCache(): void { store.set({ at: 0, values: {}, ann: [] }); }
export function getCfg(): Values { return effective(store.get().values); }

export async function refreshConfig(): Promise<boolean> {
  try {
    const [s, a] = await Promise.all([
      supabase.from('app_settings').select('key,value').limit(500),
      supabase.from('announcements').select('id,title,body,level,show_on,starts_at,ends_at,active').order('created_at', { ascending: false }).limit(20),
    ]);
    if (s.error || !s.data) return false;
    const raw: Record<string, unknown> = {};
    for (const row of s.data as { key: string; value: unknown }[]) raw[row.key] = row.value;
    store.set({ at: Date.now(), values: cleanAll(raw), ann: a.error ? store.get().ann : cleanAnn(a.data) });
    return true;
  } catch {
    return false;
  }
}

/** Puts the settings into effect on the page. Default values leave the page exactly as it was. */
export function applyConfig(cfg: Values): void {
  const root = document.documentElement;
  const set: string[] = [];
  for (const it of REGISTRY) {
    const slug = slugOf(it.k);
    root.removeAttribute('data-yk-' + slug);
    if (it.css) root.style.removeProperty('--' + it.css);
    const v = cfg[it.k];
    if (v === it.d) continue;
    if (it.css) {
      root.style.setProperty('--' + it.css, it.t === 'num' ? String(v) + (it.unit === '%' ? '' : 'px') : String(v));
      set.push(it.css.replace(/^yk-/, ''));
    }
    if (it.attr) root.setAttribute('data-yk-' + slug, typeof v === 'boolean' ? (v ? 'on' : 'off') : String(v));
  }
  if (set.length) root.setAttribute('data-yk-set', set.join(' ')); else root.removeAttribute('data-yk-set');
  const off = MODULES.filter((m) => cfg['mod.' + m.slug] === false).map((m) => m.slug);
  if (off.length) root.setAttribute('data-yk-off', off.join(' ')); else root.removeAttribute('data-yk-off');

  const color = String(cfg['brand.theme_color']);
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta && color !== BY_KEY['brand.theme_color'].d) {
    meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta);
  }
  if (meta && color !== BY_KEY['brand.theme_color'].d) meta.content = color;
}

export const maintenanceActive = (cfg: Values, now = Date.now()): boolean => {
  if (cfg['maintenance.on'] !== true) return false;
  const until = String(cfg['maintenance.until'] || '');
  if (!until) return true;
  const t = Date.parse(until);
  return !Number.isFinite(t) || t > now;
};

export const disabledModule = (cfg: Values, pathname: string): string | null => {
  const m = /^\/dashboard\/([^/]+)/.exec(pathname);
  if (!m) return null;
  return cfg['mod.' + m[1]] === false ? m[1] : null;
};

export const digits = (s: string): string => s.replace(/\D/g, '').slice(0, 15);
// yk-eof
