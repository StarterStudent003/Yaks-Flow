import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { createPersisted } from './persist';
import { getPrefs, usePrefs } from './prefs';
import { setSink, signal } from './notify';
import { fmtLeft, sessionEnd } from './session';
import { useSetupStore } from './setup/store';
import { todayKey } from './setup/dates';
import type { Tone } from './nav';

export interface Alert { id: string; title: string; body: string; tone: Tone; to?: string; at: string; }
export interface AlertView extends Alert { read: boolean; kind: 'live' | 'event'; }
interface AlertState { v: 1; items: Alert[]; read: string[]; }

const TONES: Tone[] = ['red', 'purple', 'aqua', 'silver'];
const store = createPersisted<AlertState>('yk.alerts.v1', () => ({ v: 1, items: [], read: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const items = Array.isArray(r.items) ? r.items : [];
  return {
    v: 1,
    items: items.filter((x): x is Alert => typeof x === 'object' && x !== null
      && typeof (x as Alert).id === 'string' && typeof (x as Alert).title === 'string'
      && TONES.includes((x as Alert).tone)).slice(0, 50),
    read: Array.isArray(r.read) ? r.read.filter((x): x is string => typeof x === 'string').slice(-300) : [],
  };
});

/** Records an event alert once (the same id is never added twice). */
export function pushAlert(a: Omit<Alert, 'at'>): void {
  if (store.get().items.some((x) => x.id === a.id)) return;
  store.set((s) => ({ ...s, items: [{ ...a, at: new Date().toISOString() }, ...s.items].slice(0, 50) }));
  // a new warning rings and shows a toast, unless the person turned that kind off
  if ((a.id.startsWith('prop:') || a.id.startsWith('risk:')) && !getPrefs().alertRisk) return;
  signal(a.tone === 'red' ? 'danger' : 'win', a.title, a.body, a.tone, a.to);
}
function addQuiet(a: Omit<Alert, 'at'>): void {
  store.set((s) => ({ ...s, items: [{ ...a, at: new Date().toISOString() }, ...s.items].slice(0, 50) }));
}
setSink(addQuiet);
export function markAllRead(ids: string[]): void {
  store.set((s) => ({ ...s, read: Array.from(new Set([...s.read, ...ids])).slice(-300) }));
}
export function markRead(id: string): void { markAllRead([id]); }
export function clearEvents(): void { store.set((s) => ({ ...s, items: [] })); }

const REVIEWED_KEY = 'yk.perfecta.reviewed.v1';
function reviewedIds(): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(REVIEWED_KEY) ?? '[]') as unknown;
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch { return new Set(); }
}

export function ago(iso: string): string {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!Number.isFinite(m) || m < 1) return 'Just now';
  if (m < 60) return m + ' min ago';
  if (m < 1440) return Math.round(m / 60) + ' h ago';
  return Math.round(m / 1440) + ' d ago';
}

/** Alerts that describe the current state (they go away when the situation is resolved), plus saved events. */
export function useAlerts(): { list: AlertView[]; unread: number; ids: string[]; hasEvents: boolean } {
  const st = store.use();
  const setup = useSetupStore();
  const prefs = usePrefs();
  const { user } = useAuth();
  const [now, setNow] = useState<number>(() => Date.now());
  const [bump, setBump] = useState<number>(0);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30000);
    const b = () => setBump((n) => n + 1);
    window.addEventListener('yk-reviewed', b);
    return () => { window.clearInterval(t); window.removeEventListener('yk-reviewed', b); };
  }, []);

  const endsAt = sessionEnd(user);

  return useMemo(() => {
    const nowIso = new Date(now).toISOString();
    const live: Alert[] = [];
    const day = todayKey();
    const open = (setup.days[day]?.setups ?? []).filter((s) => s.status !== 'confirmed').length;
    if (prefs.alertSetup && open > 0) {
      live.push({ id: 'open:' + day + ':' + open, tone: 'purple', to: '/dashboard/daily-setup', at: nowIso,
        title: open === 1 ? '1 setup is not confirmed' : open + ' setups are not confirmed',
        body: 'Finish and confirm today’s setups.' });
    }
    const reviewed = reviewedIds();
    const waiting = setup.confirmed.filter((c) => !reviewed.has(c.id)).length;
    if (prefs.alertSetup && waiting > 0) {
      live.push({ id: 'validate:' + waiting, tone: 'aqua', to: '/dashboard/analysis-perfecta', at: nowIso,
        title: waiting === 1 ? '1 setup awaits validation' : waiting + ' setups await validation',
        body: 'Run them through Analysis Perfecta.' });
    }
    if (prefs.alertSession && endsAt !== null && endsAt - now < 15 * 60000) {
      live.push({ id: 'session:' + endsAt, tone: 'red', to: '/dashboard/settings', at: nowIso,
        title: endsAt - now > 0 ? 'Session ends in ' + fmtLeft(endsAt - now) : 'Session is ending',
        body: 'You will be signed out automatically. Save your work.' });
    }
    const readSet = new Set(st.read);
    const events = prefs.alertRisk ? st.items : st.items.filter((x) => !x.id.startsWith('prop:') && !x.id.startsWith('risk:'));
    const list: AlertView[] = [
      ...live.map((a) => ({ ...a, kind: 'live' as const, read: readSet.has(a.id) })),
      ...events.map((a) => ({ ...a, kind: 'event' as const, read: readSet.has(a.id) })),
    ];
    return { list, unread: list.filter((a) => !a.read).length, ids: list.map((a) => a.id), hasEvents: st.items.length > 0 };
    // bump re-reads which setups Analysis Perfecta has already reviewed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st, setup, prefs, endsAt, now, bump]);
}
// yk-eof
