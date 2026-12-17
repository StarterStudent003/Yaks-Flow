import { createPersisted } from '../persist';
import { uid } from '../setup/store';
import { notify } from '../notify';
import { addTx, deleteTx, getFinance } from '../finance/store';
import { deleteImage } from '../setup/images';
import { closedAtKey, fmtSigned, isClosed } from './calc';
import type { JournalState, Trade } from './types';

const ok = (i: unknown): i is Trade => typeof i === 'object' && i !== null && typeof (i as Trade).id === 'string'
  && typeof (i as Trade).pair === 'string' && typeof (i as Trade).pnl === 'number' && typeof (i as Trade).openedAt === 'string'
  && ((i as Trade).status === 'open' || (i as Trade).status === 'closed');

const store = createPersisted<JournalState>('yk.journal.v1', () => ({ v: 1, trades: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const t = (raw as { trades?: unknown }).trades;
  if (!Array.isArray(t)) return null;
  return { v: 1, trades: t.filter(ok).map((x) => ({ ...x, shots: Array.isArray(x.shots) ? x.shots : [], risk: Number.isFinite(x.risk) ? x.risk : 0, txId: x.txId ?? '', recordId: x.recordId ?? '' })) };
});

export const useJournal = store.use;
export const getJournal = store.get;

const nowIso = (): string => new Date().toISOString();
export const toLocalInput = (iso: string): string => {
  const d = iso ? new Date(iso) : new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
};
export const fromLocalInput = (v: string): string => { const d = new Date(v); return Number.isNaN(d.getTime()) ? '' : d.toISOString(); };

export function newTrade(pair: string, timeframe: string, currency: string): Trade {
  const t = nowIso();
  return { id: uid(), status: 'open', pair, direction: 'buy', timeframe, strategy: '', openedAt: t, closedAt: '', entry: '', exit: '', stopLoss: '', takeProfit: '', lots: '',
    risk: 0, pnl: 0, currency, accountId: '', recordId: '', txId: '', emotion: '', followedPlan: null, rating: 0, notes: '', lesson: '', shots: [], createdAt: t, updatedAt: t };
}

/** Saves a trade. When it is closed and a trading account is chosen, the result can also be entered in Finance (once). */
export function saveTrade(t: Trade, postToFinance: boolean): void {
  const old = store.get().trades.find((x) => x.id === t.id);
  let next: Trade = { ...t, updatedAt: nowIso(), createdAt: old?.createdAt ?? t.createdAt };
  if (isClosed(next) && next.pnl !== 0 && postToFinance && next.accountId && !old?.txId) {
    const acc = getFinance().accounts.find((a) => a.id === next.accountId && a.kind === 'trading');
    if (acc) {
      const before = getFinance().txs.length;
      addTx({ date: closedAtKey(next), accountId: acc.id, type: next.pnl > 0 ? 'profit' : 'loss', amount: Math.abs(next.pnl), toAccountId: '', category: 'Trading', note: 'Journal: ' + next.pair + ' ' + next.direction });
      const created = getFinance().txs;
      if (created.length === before + 1) next = { ...next, txId: created[created.length - 1].id, currency: acc.currency };
    }
  }
  store.set((s) => ({ ...s, trades: old ? s.trades.map((x) => (x.id === t.id ? next : x)) : [next, ...s.trades] }));
  const to = '/dashboard/trade-journal';
  if (isClosed(next)) notify({ kind: next.pnl > 0 ? 'win' : next.pnl < 0 ? 'loss' : 'saved', title: (old && old.status === 'closed' ? 'Trade updated: ' : 'Trade closed: ') + next.pair, body: fmtSigned(next.pnl, next.currency), to });
  else notify({ kind: old ? 'saved' : 'created', title: (old ? 'Trade updated: ' : 'Trade opened: ') + next.pair, body: next.direction === 'buy' ? 'Buy' : 'Sell', to });
}

export function deleteTrade(id: string, removeFinance: boolean): void {
  const t = store.get().trades.find((x) => x.id === id);
  if (!t) return;
  if (removeFinance && t.txId && getFinance().txs.some((x) => x.id === t.txId)) deleteTx(t.txId);
  t.shots.forEach((s) => { void deleteImage(s.id).catch(() => { /* already gone */ }); });
  store.set((s) => ({ ...s, trades: s.trades.filter((x) => x.id !== id) }));
  notify({ kind: 'deleted', title: 'Trade deleted: ' + t.pair });
}
export function patchTrade(id: string, patch: Partial<Trade>): void {
  store.set((s) => ({ ...s, trades: s.trades.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: nowIso() } : x)) }));
}
// yk-eof
