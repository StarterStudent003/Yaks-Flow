import { LocalNotifications } from '@capacitor/local-notifications';
import { createPersisted } from '../persist';
import { isNative } from '../smart/core/native';
import { applyPlan, notifPermission } from '../smart/notifications/native';
import type { PermState } from '../smart/notifications/native';
import type { PlanItem } from '../smart/notifications/plan';
import { exactAlarmState } from '../wake/native';
import type { ExactState } from '../wake/native';
import { baseId, planOf } from './reminders';
import type { Reminder } from './reminders';

interface Health { v: 1; at: number; ok: boolean; err: string; count: number }
const store = createPersisted<Health>('yk.hub.health.v1', () => ({ v: 1, at: 0, ok: true, err: '', count: 0 }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  return { v: 1, at: typeof r.at === 'number' ? r.at : 0, ok: r.ok !== false, err: typeof r.err === 'string' ? r.err.slice(0, 200) : '', count: typeof r.count === 'number' ? r.count : 0 };
});
export const useHealth = store.use;

/** Puts the plan on the phone and remembers whether that worked. */
export async function applyTracked(plan: PlanItem[]): Promise<number> {
  if (!isNative()) return 0;
  try {
    const n = await applyPlan(plan);
    store.set({ v: 1, at: Date.now(), ok: true, err: '', count: n });
    return n;
  } catch (e) {
    store.set((s) => ({ ...s, v: 1, at: Date.now(), ok: false, err: e instanceof Error ? e.message.slice(0, 200) : 'Scheduling failed' }));
    return 0;
  }
}

export interface Probe { permission: PermState; native: boolean; exact: ExactState; pending: Set<number>; delivered: Set<number>; online: boolean; at: number }
export async function probe(): Promise<Probe> {
  const native = isNative();
  const out: Probe = { permission: await notifPermission(), native, exact: 'na', pending: new Set(), delivered: new Set(), online: navigator.onLine, at: Date.now() };
  if (!native) return out;
  try { out.exact = await exactAlarmState(); } catch { /* unknown */ }
  try { out.pending = new Set((await LocalNotifications.getPending()).notifications.map((n) => n.id)); } catch { /* unknown */ }
  try { out.delivered = new Set((await LocalNotifications.getDeliveredNotifications()).notifications.map((n) => n.id)); } catch { /* unknown */ }
  return out;
}

export type RState = 'off' | 'past' | 'blocked' | 'webonly' | 'scheduled' | 'waiting' | 'shown';
export interface RStatus { state: RState; text: string; next: number | null }

/** Says honestly where a reminder stands. "Scheduled" only when the phone itself lists its alarms. */
export function statusOf(r: Reminder, p: Probe | null, now: number): RStatus {
  const plan = planOf(r, now);
  const next = plan.reduce<number | null>((m, x) => { const t = x.at ?? null; return t !== null && (m === null || t < m) ? t : m; }, null);
  if (!r.on) return { state: 'off', text: 'Switched off', next: null };
  if (r.rec === 'once' && plan.length === 0) {
    const shown = p?.native && p.delivered.has(baseId(r.id));
    return shown ? { state: 'shown', text: 'Shown on this phone', next: null } : { state: 'past', text: 'Time has passed (delivery cannot be confirmed)', next: null };
  }
  if (!p) return { state: 'waiting', text: 'Checking…', next: next };
  if (p.permission !== 'granted') return { state: 'blocked', text: p.permission === 'unsupported' ? 'This browser cannot show notifications' : 'Not scheduled: notification permission is off', next };
  if (!p.native) return { state: 'webonly', text: 'Rings only while this page is open. Install the Android app to ring when closed', next };
  const ids = plan.map((x) => x.id);
  if (ids.length > 0 && ids.every((i) => p.pending.has(i))) return { state: 'scheduled', text: 'Scheduled on this phone (' + ids.length + ' alarm' + (ids.length === 1 ? '' : 's') + ')', next };
  return { state: 'waiting', text: 'Not on the phone yet. It is scheduled the next time the app opens', next };
}
// yk-eof
