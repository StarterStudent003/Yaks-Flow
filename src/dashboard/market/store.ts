import { createPersisted } from '../persist';
import { uid } from '../setup/store';
import { notify } from '../notify';

export type Impact = 'low' | 'medium' | 'high';
export interface MyEvent { id: string; title: string; at: string; impact: Impact; currency: string; note: string; createdAt: string; }
export interface MarketNote { id: string; date: string; pair: string; title: string; body: string; createdAt: string; }
interface MState { v: 1; events: MyEvent[]; notes: MarketNote[]; }

const IMPACTS: Impact[] = ['low', 'medium', 'high'];
const s = (v: unknown): v is string => typeof v === 'string';
const store = createPersisted<MState>('yk.market.v1', () => ({ v: 1, events: [], notes: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const ev = Array.isArray(r.events) ? r.events : []; const nt = Array.isArray(r.notes) ? r.notes : [];
  return {
    v: 1,
    events: ev.filter((e): e is MyEvent => typeof e === 'object' && e !== null && s((e as MyEvent).id) && s((e as MyEvent).title) && s((e as MyEvent).at) && IMPACTS.includes((e as MyEvent).impact)),
    notes: nt.filter((n): n is MarketNote => typeof n === 'object' && n !== null && s((n as MarketNote).id) && s((n as MarketNote).title) && s((n as MarketNote).body)),
  };
});

export const useMarket = store.use;
export const getMarket = store.get;
const now = (): string => new Date().toISOString();

export function addEvent(e: Omit<MyEvent, 'id' | 'createdAt'>): void {
  store.set((st) => ({ ...st, events: [...st.events, { ...e, id: uid(), createdAt: now() }].sort((a, b) => a.at.localeCompare(b.at)) }));
  notify({ kind: 'created', title: 'Event added: ' + e.title, to: '/dashboard/market-intelligence?tab=notes' });
}
export function deleteEvent(id: string): void { store.set((st) => ({ ...st, events: st.events.filter((e) => e.id !== id) })); notify({ kind: 'deleted', title: 'Event removed' }); }
export function addNote(n: Omit<MarketNote, 'id' | 'createdAt'>): void {
  store.set((st) => ({ ...st, notes: [{ ...n, id: uid(), createdAt: now() }, ...st.notes] }));
  notify({ kind: 'saved', title: 'Market note saved', to: '/dashboard/market-intelligence?tab=notes' });
}
export function deleteNote(id: string): void { store.set((st) => ({ ...st, notes: st.notes.filter((n) => n.id !== id) })); notify({ kind: 'deleted', title: 'Note removed' }); }
/** Events that have not started yet, soonest first. */
export function upcoming(events: MyEvent[], nowMs: number, limit = 5): MyEvent[] {
  return events.filter((e) => Date.parse(e.at) >= nowMs - 15 * 60000).sort((a, b) => a.at.localeCompare(b.at)).slice(0, limit);
}
// yk-eof
