import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Eye } from 'lucide-react';
import { api } from './backend';
import type { FStatusGroup } from './types';
import { signal } from '../notify';

interface Ex {
  statuses: FStatusGroup[]; statusOk: boolean; refreshStatuses: () => Promise<void>;
  seen: Record<string, string>; need: (ids: string[]) => void;
  hide: boolean; setHide: (b: boolean) => Promise<void>;
  views: Record<string, number>; loadViews: (channelId: string, ids: string[], mark: boolean) => void;
}
const X = createContext<Ex | null>(null);
export function useExtras(): Ex {
  const v = useContext(X);
  if (!v) throw new Error('Forum is not ready.');
  return v;
}

/** "Online", "last seen today at 14:05", "last seen yesterday at ...", or a date. */
export function lastSeenText(iso: string | undefined, online: boolean): string {
  if (online) return 'Online';
  if (!iso) return '';
  const d = new Date(iso); const t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1);
  const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === t.toDateString()) return 'last seen today at ' + hm;
  if (d.toDateString() === y.toDateString()) return 'last seen yesterday at ' + hm;
  return 'last seen ' + d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export function ExtrasProvider({ children }: { children: ReactNode }) {
  const [statuses, setStatuses] = useState<FStatusGroup[]>([]);
  const [statusOk, setStatusOk] = useState<boolean>(true);
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [hide, setHideState] = useState<boolean>(false);
  const [views, setViews] = useState<Record<string, number>>({});
  const asked = useRef<Map<string, number>>(new Map());

  const refreshStatuses = useCallback(async () => {
    try { setStatuses(await api.statusFeed()); setStatusOk(true); } catch { setStatusOk(false); }
  }, []);

  useEffect(() => {
    void refreshStatuses();
    void api.myPrivacy().then(setHideState).catch(() => { /* before the 1.0.31 SQL */ });
    const off = api.subscribeExtras(() => { void refreshStatuses(); });
    const t = window.setInterval(() => { if (!document.hidden) void refreshStatuses(); }, 120000);
    return () => { off(); window.clearInterval(t); };
  }, [refreshStatuses]);

  // "Last seen" heartbeat: once a minute while the Forum is open and visible.
  useEffect(() => {
    const beat = () => { if (!document.hidden) void api.touch().catch(() => { /* before the 1.0.31 SQL */ }); };
    beat();
    const t = window.setInterval(beat, 60000);
    document.addEventListener('visibilitychange', beat);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', beat); };
  }, []);

  const need = useCallback((ids: string[]) => {
    const now = Date.now();
    const want = ids.filter((id) => now - (asked.current.get(id) ?? 0) > 45000).slice(0, 200);
    if (want.length === 0) return;
    want.forEach((id) => asked.current.set(id, now));
    void api.lastSeen(want).then((m) => setSeen((o) => ({ ...o, ...m }))).catch(() => { /* hidden or not set up */ });
  }, []);

  const setHide = useCallback(async (b: boolean) => {
    try {
      const r = await api.setPrivacy(b);
      setHideState(r); asked.current.clear(); if (r) setSeen({});
      signal('saved', r ? 'Your last seen is hidden. You will not see others either.' : 'Your last seen is visible again.', '', 'purple');
    } catch (e) { signal('warning', e instanceof Error ? e.message : 'Could not save.', '', 'red'); }
  }, []);

  const loadViews = useCallback((channelId: string, ids: string[], mark: boolean) => {
    if (ids.length === 0) return;
    void api.views(channelId, ids.slice(-60), mark).then((m) => setViews((o) => ({ ...o, ...m }))).catch(() => { /* before the 1.0.31 SQL */ });
  }, []);

  const value = useMemo<Ex>(() => ({ statuses, statusOk, refreshStatuses, seen, need, hide, setHide, views, loadViews }),
    [statuses, statusOk, refreshStatuses, seen, need, hide, setHide, views, loadViews]);
  return <X.Provider value={value}>{children}</X.Provider>;
}

export function LastSeenToggle() {
  const x = useExtras();
  return (
    <label className="fm-check fm-privrow">
      <input type="checkbox" checked={x.hide} onChange={(e) => void x.setHide(e.target.checked)} />
      <span><b>Hide my last seen</b><small className="fm-muted">If you hide yours, you will not see anyone else's. Online and typing still show while you are in the Forum.</small></span>
    </label>
  );
}

export function ViewCount({ n }: { n: number }) {
  return <span className="fm-viewc" aria-label={n + ' views'}><Eye size={12} aria-hidden="true" /> {n}</span>;
}
// yk-eof
