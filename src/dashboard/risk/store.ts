import { createPersisted } from '../persist';
import { notify } from '../notify';

export interface RiskRules {
  v: 1;
  /** Finance trading account the limits are measured against. Empty means the balance set in Settings. */
  accountId: string;
  dailyLossPct: string;
  weeklyLossPct: string;
  maxTradesDay: string;
  maxOpen: string;
  maxConsecLosses: string;
}

export const DEFAULT_RULES: RiskRules = { v: 1, accountId: '', dailyLossPct: '3', weeklyLossPct: '6', maxTradesDay: '5', maxOpen: '3', maxConsecLosses: '3' };

const str = (v: unknown, d: string): string => (typeof v === 'string' ? v : d);
const store = createPersisted<RiskRules>('yk.risk.v1', () => ({ ...DEFAULT_RULES }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  return {
    v: 1, accountId: str(r.accountId, ''), dailyLossPct: str(r.dailyLossPct, DEFAULT_RULES.dailyLossPct), weeklyLossPct: str(r.weeklyLossPct, DEFAULT_RULES.weeklyLossPct),
    maxTradesDay: str(r.maxTradesDay, DEFAULT_RULES.maxTradesDay), maxOpen: str(r.maxOpen, DEFAULT_RULES.maxOpen), maxConsecLosses: str(r.maxConsecLosses, DEFAULT_RULES.maxConsecLosses),
  };
});

export const useRules = store.use;
export const getRules = store.get;
export function setRules(patch: Partial<RiskRules>): void { store.set((s) => ({ ...s, ...patch })); }
export function resetRules(): void { store.set({ ...DEFAULT_RULES }); notify({ kind: 'tick', title: 'Risk rules reset' }); }
// yk-eof
