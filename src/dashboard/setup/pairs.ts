import { createPersisted } from '../persist';
import { BASIC, isPairCode } from './instruments';

interface PairState { v: 1; list: string[]; }
const store = createPersisted<PairState>('yk.pairs.v1', () => ({ v: 1, list: [...BASIC] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const l = (raw as { list?: unknown }).list;
  if (!Array.isArray(l)) return null;
  const list = Array.from(new Set(l.filter((x): x is string => typeof x === 'string' && isPairCode(x))));
  return { v: 1, list: list.length ? list : [...BASIC] };
});

export function usePairs(): string[] { return store.use().list; }
export function addPair(p: string): void {
  if (!isPairCode(p)) return;
  store.set((s) => (s.list.includes(p) ? s : { ...s, list: [...s.list, p] }));
}
export function removePair(p: string): void {
  store.set((s) => (s.list.length <= 1 ? s : { ...s, list: s.list.filter((x) => x !== p) }));
}
export function resetPairs(): void { store.set({ v: 1, list: [...BASIC] }); }
// yk-eof
export function getPairs(): string[] { return store.get().list; }
