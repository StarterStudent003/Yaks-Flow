import { CapacitorHttp } from '@capacitor/core';
import { useEffect, useSyncExternalStore } from 'react';
import { isNative } from '../smart/core/native';
import { categoryOf, importanceOf } from './classify';
import { parseXml } from './parse';
import { SOURCES } from './sources';
import type { Source } from './sources';
import { data } from './store';
import type { HItem, SrcState } from './store';
import { alertFor } from './alerts';

const KEEP_MS = 14 * 86400000;
export const AUTO_MS = 15 * 60000;
export const FORCE_MS = 2 * 60000;
/** A source we have not read successfully for this long is shown as delayed. */
export const STALE_MS = 3 * 3600000;

interface Busy { busy: boolean; at: number }
let st: Busy = { busy: false, at: 0 };
const subs = new Set<() => void>();
const set = (s: Busy): void => { st = s; subs.forEach((f) => f()); };
export const useBusy = (): Busy => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => st, () => st);

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
const wait = (ms: number): Promise<void> => new Promise((r) => { window.setTimeout(r, ms); });

export class SourceError extends Error { constructor(m: string, readonly retry: boolean) { super(m); } }

async function download(src: Source): Promise<string> {
  let last: SourceError | null = null;
  for (let a = 0; a < 2; a++) {
    if (a > 0) await wait(1500);
    try {
      const r = await CapacitorHttp.get({ url: src.url, responseType: 'text', headers: { Accept: 'application/rss+xml, application/xml, text/xml, */*' }, connectTimeout: 15000, readTimeout: 15000 });
      if (r.status === 429) throw new SourceError('The source asked us to slow down.', false);
      if (r.status >= 500) throw new SourceError('The source is having a problem (error ' + r.status + ').', true);
      if (r.status < 200 || r.status >= 300) throw new SourceError('The source answered with error ' + r.status + '.', false);
      if (typeof r.data !== 'string' || r.data.length === 0) throw new SourceError('The source sent nothing readable.', false);
      return r.data;
    } catch (e) {
      if (e instanceof SourceError) { last = e; if (!e.retry) break; continue; }
      last = new SourceError(isNative() ? 'Could not reach the source. Check the connection.' : 'This browser could not read the source. Browsers often block it; the Android app can.', true);
    }
  }
  throw last ?? new SourceError('Could not reach the source.', false);
}

export function toItems(src: Source, xml: string, now: number): HItem[] {
  return parseXml(xml).map((r) => {
    const cat = categoryOf(r.title);
    return { id: src.id + ':' + hash(r.guid), sourceId: src.id, title: r.title, link: r.link, currency: src.currency, cat, imp: importanceOf(r.title, cat), published: r.published, received: now, updated: now };
  });
}

/** Merge: an item keeps the time we first received it; "updated" is the last time the source still listed it. */
export function merge(old: HItem[], fresh: HItem[], now: number): { items: HItem[]; added: HItem[] } {
  const map = new Map(old.map((i) => [i.id, i]));
  const added: HItem[] = [];
  for (const f of fresh) {
    const o = map.get(f.id);
    if (o) map.set(f.id, { ...o, title: f.title, link: f.link, cat: f.cat, imp: f.imp, published: f.published, updated: now });
    else { map.set(f.id, f); added.push(f); }
  }
  const items = [...map.values()].filter((i) => now - i.published < KEEP_MS).sort((a, b) => b.published - a.published).slice(0, 300);
  return { items, added };
}

export async function refreshHeadlines(force: boolean): Promise<void> {
  if (st.busy) return;
  const now0 = Date.now();
  if (now0 - st.at < (force ? FORCE_MS : AUTO_MS)) return;
  set({ busy: true, at: now0 });
  const results = await Promise.all(SOURCES.map(async (s) => {
    try { const xml = await Promise.race([download(s), new Promise<string>((_, no) => { window.setTimeout(() => { no(new SourceError('This source is taking too long.', false)); }, 40000); })]); return { s, items: toItems(s, xml, Date.now()), error: '' }; }
    catch (e) { return { s, items: [] as HItem[], error: e instanceof Error ? e.message : 'Failed.' }; }
  }));
  const now = Date.now();
  const before = data.get();
  let items = before.items;
  const added: HItem[] = [];
  const src: Record<string, SrcState> = { ...before.src };
  for (const r of results) {
    const prev = before.src[r.s.id];
    if (r.error) { src[r.s.id] = { lastOk: prev?.lastOk ?? 0, lastTry: now, error: r.error, count: prev?.count ?? 0 }; continue; }
    const m = merge(items, r.items, now);
    items = m.items;
    // The first read of a source only sets a baseline. Old headlines never ring an alarm.
    if (prev && prev.lastOk > 0) added.push(...m.added);
    src[r.s.id] = { lastOk: now, lastTry: now, error: '', count: r.items.length };
  }
  data.set((d) => ({ ...d, items, src }));
  set({ busy: false, at: now });
  await alertFor(added, now);
}

/** Mounted once. Reads the feeds while the app is open and visible. */
export function useHeadlinesSync(): void {
  useEffect(() => {
    void refreshHeadlines(false);
    const t = window.setInterval(() => { void refreshHeadlines(false); }, AUTO_MS);
    const vis = (): void => { if (document.visibilityState === 'visible') void refreshHeadlines(false); };
    document.addEventListener('visibilitychange', vis);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
}
// yk-eof
