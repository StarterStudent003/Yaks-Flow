import { createPersisted } from '../persist';
import { setGate } from '../notify';
import type { SoundKind } from '../notify';
import { CATS, PRI_RANK, kindInfo } from './model';
import type { Cat, Pri } from './model';

export interface HubPrefs { v: 1; off: Cat[]; minPri: Pri }
const PRI: Pri[] = ['low', 'normal', 'high', 'critical'];
const IDS = CATS.map((c) => c.id as string);

export const prefs = createPersisted<HubPrefs>('yk.hub.prefs.v1', () => ({ v: 1, off: [], minPri: 'low' }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  return {
    v: 1,
    off: Array.isArray(r.off) ? (r.off.filter((x): x is Cat => typeof x === 'string' && IDS.includes(x))) : [],
    minPri: PRI.includes(r.minPri as Pri) ? (r.minPri as Pri) : 'low',
  };
});
export const useHubPrefs = prefs.use;

/** Critical alerts (such as a prop firm loss limit) can never be muted. */
export function allowed(cat: Cat, pri: Pri, p: HubPrefs = prefs.get()): boolean {
  if (pri === 'critical') return true;
  if (p.off.includes(cat)) return false;
  return PRI_RANK[pri] >= PRI_RANK[p.minPri];
}

setGate((kind: SoundKind) => { const i = kindInfo(kind); return allowed(i.cat, i.pri); });

export function setCat(cat: Cat, on: boolean): void {
  prefs.set((p) => ({ ...p, off: on ? p.off.filter((c) => c !== cat) : Array.from(new Set([...p.off, cat])) }));
}
export function setMinPri(minPri: Pri): void { prefs.set((p) => ({ ...p, minPri })); }
// yk-eof
