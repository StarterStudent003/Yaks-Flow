import { useEffect, useMemo } from 'react';
import { createPersisted } from '../persist';
import { markRead as alertRead, useAlerts } from '../alerts';
import { onReceive } from '../smart/notifications/native';
import { classify } from './model';
import type { Cat, Pri } from './model';
import { allowed, useHubPrefs } from './prefs';
import type { Tone } from '../nav';

export interface Item { id: string; title: string; body: string; at: string; cat: Cat; pri: Pri; tone: Tone; to?: string; delivered?: boolean }
export interface ItemView extends Item { read: boolean; dismissed: boolean; live: boolean }
interface Hub { v: 1; archive: Item[]; read: string[]; dismissed: string[] }

const CAPS: Cat[] = ['trading', 'market', 'calendar', 'financial', 'client', 'security', 'reminder', 'system'];
const PRIS: Pri[] = ['low', 'normal', 'high', 'critical'];
const TONES: Tone[] = ['red', 'purple', 'aqua', 'silver'];
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export const hub = createPersisted<Hub>('yk.hub.v1', () => ({ v: 1, archive: [], read: [], dismissed: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const arch = (Array.isArray(r.archive) ? r.archive : []).filter((x): x is Item => typeof x === 'object' && x !== null
    && typeof (x as Item).id === 'string' && typeof (x as Item).title === 'string' && typeof (x as Item).at === 'string'
    && CAPS.includes((x as Item).cat) && PRIS.includes((x as Item).pri) && TONES.includes((x as Item).tone)).slice(0, 200);
  return { v: 1, archive: arch, read: strs(r.read).slice(-400), dismissed: strs(r.dismissed).slice(-400) };
});

const mergeArchive = (cur: Item[], add: Item[]): Item[] => {
  const seen = new Set(cur.map((x) => x.id));
  const fresh = add.filter((x) => !seen.has(x.id));
  if (fresh.length === 0) return cur;
  return [...fresh, ...cur].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 200);
};

/** Record something that really arrived on this phone while the app was open. */
export function recordReceived(title: string, body: string, channel: string): void {
  const news = channel === 'yk-news-alarm' || channel === 'yk-news-soft';
  const now = Date.now();
  const twin = hub.get().archive.find((x) => x.id.startsWith('news:') && x.title === title && Math.abs(Date.parse(x.at) - now) < 120000);
  if (twin) { hub.set((h) => ({ ...h, archive: h.archive.map((x) => (x.id === twin.id ? { ...x, delivered: true } : x)) })); return; }
  const minute = Math.floor(now / 60000);
  const item: Item = {
    id: 'rcv:' + minute + ':' + title.slice(0, 40), title, body, at: new Date().toISOString(),
    cat: news ? 'calendar' : 'reminder', pri: channel === 'yk-news-alarm' ? 'high' : 'normal', tone: news ? 'red' : 'purple',
    to: news ? '/dashboard/news' : '/dashboard/notifications', delivered: true,
  };
  hub.set((h) => ({ ...h, archive: mergeArchive(h.archive, [item]) }));
}

/** A market headline that passed the person's alert rules. It is not marked delivered until the phone confirms it showed one. */
export function addNews(n: { id: string; title: string; body: string; at: string; imp: Pri; to: string }): void {
  const item: Item = { id: n.id, title: n.title, body: n.body, at: n.at, cat: 'market', pri: n.imp, tone: n.imp === 'critical' || n.imp === 'high' ? 'red' : 'aqua', to: n.to };
  hub.set((h) => { const m = mergeArchive(h.archive, [item]); return m === h.archive ? h : { ...h, archive: m }; });
}

/** Keeps a longer history than the bell does, and notes system notifications that really arrived. Mounted once. */
export function useHubCapture(): void {
  const { list } = useAlerts();
  useEffect(() => {
    const events: Item[] = list.filter((a) => a.kind === 'event').map((a) => ({ id: a.id, title: a.title, body: a.body, at: a.at, tone: a.tone, to: a.to, ...classify(a.id) }));
    if (events.length) hub.set((h) => { const m = mergeArchive(h.archive, events); return m === h.archive ? h : { ...h, archive: m }; });
  }, [list]);
  useEffect(() => {
    let h: { remove: () => Promise<void> } | null = null;
    let gone = false;
    void onReceive((t, b, c) => { if (!c.startsWith('yk-wake')) recordReceived(t, b, c); }).then((x) => { if (gone) void x?.remove(); else h = x; });
    return () => { gone = true; void h?.remove(); };
  }, []);
}

export function useCenter(): { items: ItemView[]; unread: number } {
  const { list } = useAlerts();
  const h = hub.use();
  const p = useHubPrefs();
  return useMemo(() => {
    const read = new Set(h.read);
    const gone = new Set(h.dismissed);
    const map = new Map<string, ItemView>();
    for (const a of list) {
      const i = classify(a.id);
      map.set(a.id, { id: a.id, title: a.title, body: a.body, at: a.at, tone: a.tone, to: a.to, ...i, read: a.read || read.has(a.id), dismissed: gone.has(a.id), live: a.kind === 'live' });
    }
    for (const a of h.archive) if (!map.has(a.id)) map.set(a.id, { ...a, read: read.has(a.id), dismissed: gone.has(a.id), live: false });
    const items = [...map.values()]
      .filter((x) => allowed(x.cat, x.pri, p))
      .sort((a, b) => Number(b.live) - Number(a.live) || Date.parse(b.at) - Date.parse(a.at));
    return { items, unread: items.filter((x) => !x.read && !x.dismissed).length };
  }, [list, h, p]);
}

export function readItem(id: string): void {
  alertRead(id);
  hub.set((s) => ({ ...s, read: Array.from(new Set([...s.read, id])).slice(-400) }));
}
export const readMany = (ids: string[]): void => ids.forEach(readItem);
export function dismissItem(id: string): void {
  readItem(id);
  hub.set((s) => ({ ...s, dismissed: Array.from(new Set([...s.dismissed, id])).slice(-400) }));
}
export function clearHistory(): void { hub.set((s) => ({ ...s, archive: [], dismissed: [] })); }
// yk-eof
