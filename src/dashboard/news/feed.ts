import { CapacitorHttp } from '@capacitor/core';
import { useSyncExternalStore } from 'react';
import { createPersisted } from '../persist';
import { toImpact } from './classify';
import type { Impact } from './classify';

export interface NewsEvent { id: string; title: string; currency: string; at: number; impact: Impact; forecast: string; previous: string }
interface Cache { v: 1; fetchedAt: number; events: NewsEvent[] }

const BASE = 'https://nfs.faireconomy.media/';
export const SOURCE_NAME = 'Forex Factory calendar feed';
const HOUR = 3600000;

const str = (v: unknown, n = 120): string => (typeof v === 'string' ? v.trim().slice(0, n) : '');
function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

/** Reads the feed defensively: anything that is not a proper event is skipped. */
export function parseFeed(raw: unknown): NewsEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: NewsEvent[] = [];
  for (const x of raw) {
    if (typeof x !== 'object' || x === null) continue;
    const r = x as Record<string, unknown>;
    const title = str(r.title);
    const at = Date.parse(str(r.date, 40));
    if (!title || !Number.isFinite(at)) continue;
    const cur = str(r.country, 8).toUpperCase() || 'ALL';
    out.push({ id: hash(title + '|' + cur + '|' + at), title, currency: cur, at, impact: toImpact(r.impact), forecast: str(r.forecast, 30), previous: str(r.previous, 30) });
  }
  return out;
}

const store = createPersisted<Cache>('yk.news.cache.v1', () => ({ v: 1, fetchedAt: 0, events: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const ev = Array.isArray(r.events) ? (r.events as unknown[]) : [];
  const events = ev.filter((e): e is NewsEvent => typeof e === 'object' && e !== null && typeof (e as NewsEvent).id === 'string' && typeof (e as NewsEvent).title === 'string' && Number.isFinite((e as NewsEvent).at)).slice(0, 600);
  return { v: 1, fetchedAt: typeof r.fetchedAt === 'number' && Number.isFinite(r.fetchedAt) ? r.fetchedAt : 0, events };
});
export const useNewsCache = store.use;
export const getNewsCache = store.get;

interface Status { busy: boolean; error: string }
let status: Status = { busy: false, error: '' };
const subs = new Set<() => void>();
const setStatus = (s: Status): void => { status = s; subs.forEach((f) => f()); };
export const useNewsStatus = (): Status => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => status, () => status);

/** A request can never hang the page: after this long it counts as failed and the saved calendar stays on screen. */
function withTimeout<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = window.setTimeout(() => { reject(new Error(msg)); }, ms);
    p.then((v) => { window.clearTimeout(t); resolve(v); }, (e: unknown) => { window.clearTimeout(t); reject(e instanceof Error ? e : new Error('failed')); });
  });
}
const SLOW = 'The calendar feed is taking too long. Check your internet and press Refresh.';

async function get(file: string, optional: boolean): Promise<NewsEvent[]> {
  const r = await withTimeout(CapacitorHttp.get({ url: BASE + file, headers: { Accept: 'application/json' }, connectTimeout: 12000, readTimeout: 12000 }), 20000, SLOW);
  if (r.status === 404 && optional) return [];
  if (r.status === 429) throw new Error('The calendar feed asked us to slow down. Try again in a few minutes.');
  if (r.status < 200 || r.status >= 300) throw new Error('The calendar feed answered with an error (' + r.status + ').');
  let data: unknown = r.data;
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch { throw new Error('The calendar feed refused this request. Try again in a few minutes.'); } }
  if (!Array.isArray(data)) throw new Error('The calendar feed sent something unexpected.');
  return parseFeed(data);
}

/** Loads this week and next week. At most once an hour on its own; "force" still waits at least 5 minutes. */
export async function refreshNews(force = false): Promise<void> {
  if (status.busy) return;
  const age = Date.now() - store.get().fetchedAt;
  if (age < (force ? 5 * 60000 : HOUR)) return;
  setStatus({ busy: true, error: '' });
  try {
    const week = await get('ff_calendar_thisweek.json', false);
    let next: NewsEvent[] = [];
    try { next = await get('ff_calendar_nextweek.json', true); } catch { /* next week is optional */ }
    const map = new Map<string, NewsEvent>();
    for (const e of [...week, ...next]) map.set(e.id, e);
    const events = [...map.values()].sort((a, b) => a.at - b.at).slice(0, 600);
    if (events.length === 0) throw new Error('The calendar feed had no events.');
    store.set({ v: 1, fetchedAt: Date.now(), events });
    setStatus({ busy: false, error: '' });
  } catch (e) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const msg = offline ? 'No internet connection.' : e instanceof Error && e.message && !/^(Failed to fetch|Load failed|NetworkError)/i.test(e.message) ? e.message : 'Could not reach the calendar feed. On a web browser this can be blocked; the Android app can always read it.';
    setStatus({ busy: false, error: msg });
  }
}
// yk-eof
