import { createPersisted } from '../persist';
import { uid } from '../setup/store';
import { notify } from '../notify';
import type { SoundKind } from '../notify';
import { fmt } from './money';
import type { Account, Bank, Budget, Tx } from './types';

interface FState { v: 1; accounts: Account[]; txs: Tx[]; banks: Bank[]; budgets: Budget[]; }

const KINDS = ['trading', 'personal', 'business'];
const TYPES = ['deposit', 'withdrawal', 'profit', 'loss', 'fee', 'income', 'expense', 'transfer'];
const has = (i: unknown, k: string, t: string): boolean => typeof i === 'object' && i !== null && typeof (i as Record<string, unknown>)[k] === t;

const store = createPersisted<FState>('yk.finance.v1', () => ({ v: 1, accounts: [], txs: [], banks: [], budgets: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const arr = <T,>(x: unknown, ok: (i: unknown) => boolean): T[] => (Array.isArray(x) ? (x.filter(ok) as T[]) : []);
  return {
    v: 1,
    accounts: arr<Account>(r.accounts, (i) => has(i, 'id', 'string') && has(i, 'opening', 'number') && KINDS.includes((i as Account).kind)),
    txs: arr<Tx>(r.txs, (i) => has(i, 'id', 'string') && has(i, 'amount', 'number') && TYPES.includes((i as Tx).type)),
    banks: arr<Bank>(r.banks, (i) => has(i, 'id', 'string') && has(i, 'url', 'string')),
    budgets: arr<Budget>(r.budgets, (i) => has(i, 'id', 'string') && has(i, 'limit', 'number')),
  };
});

export const useFinance = store.use;
export const getFinance = store.get;
const now = (): string => new Date().toISOString();

export function safeUrl(s: string): string | null {
  try { const u = new URL(s.trim()); return u.protocol === 'https:' ? u.href : null; } catch { return null; }
}

export function addAccount(a: Omit<Account, 'id' | 'createdAt'>): void {
  store.set((s) => ({ ...s, accounts: [...s.accounts, { ...a, id: uid(), createdAt: now() }] }));
  notify({ kind: 'created', title: 'Account added: ' + a.name, body: a.currency, to: '/dashboard/finance' });
}
export function renameAccount(id: string, name: string): void {
  store.set((s) => ({ ...s, accounts: s.accounts.map((a) => (a.id === id ? { ...a, name } : a)) }));
}
/** Deleting an account also removes its transactions, and transfers that touch it. */
export function deleteAccount(id: string): void {
  const gone = store.get().accounts.find((a) => a.id === id);
  if (gone) notify({ kind: 'deleted', title: 'Account deleted: ' + gone.name, body: 'Its entries were removed too.' });
  store.set((s) => ({ ...s, accounts: s.accounts.filter((a) => a.id !== id), txs: s.txs.filter((t) => t.accountId !== id && t.toAccountId !== id) }));
}
export function addTx(t: Omit<Tx, 'id' | 'createdAt'>): void {
  store.set((s) => ({ ...s, txs: [...s.txs, { ...t, id: uid(), createdAt: now() }] }));
  const acc = store.get().accounts.find((a) => a.id === t.accountId);
  const cur = acc ? acc.currency : '';
  const money = fmt(t.amount, cur);
  const map: Record<string, [SoundKind, string]> = {
    deposit: ['moneyIn', 'Deposit'], income: ['moneyIn', 'Income'], withdrawal: ['moneyOut', 'Withdrawal'], expense: ['moneyOut', 'Expense'],
    fee: ['moneyOut', 'Fee'], profit: ['win', 'Trading profit'], loss: ['loss', 'Trading loss'], transfer: ['connect', 'Transfer'],
  };
  const [kind, name] = map[t.type] ?? ['created', 'Entry'];
  notify({ kind, title: name + ': ' + money, body: acc ? acc.name : '', to: '/dashboard/finance?tab=transactions' });
}
export function deleteTx(id: string): void { notify({ kind: 'deleted', title: 'Entry deleted' }); store.set((s) => ({ ...s, txs: s.txs.filter((t) => t.id !== id) })); }

export function addBank(b: Omit<Bank, 'id'>): void { notify({ kind: 'connect', title: 'Bank added: ' + b.name, to: '/dashboard/finance?tab=banks' }); store.set((s) => ({ ...s, banks: [...s.banks, { ...b, id: uid() }] })); }
export function deleteBank(id: string): void { notify({ kind: 'deleted', title: 'Bank removed' }); store.set((s) => ({ ...s, banks: s.banks.filter((b) => b.id !== id) })); }

export function setBudget(category: string, currency: string, limit: number): void {
  notify({ kind: 'saved', title: limit > 0 ? 'Budget set: ' + category : 'Budget cleared: ' + category, body: limit > 0 ? currency : '' });
  store.set((s) => {
    const rest = s.budgets.filter((b) => !(b.category === category && b.currency === currency));
    return { ...s, budgets: limit > 0 ? [...rest, { id: uid(), category, currency, limit }] : rest };
  });
}
export function deleteBudget(id: string): void { notify({ kind: 'deleted', title: 'Budget removed' }); store.set((s) => ({ ...s, budgets: s.budgets.filter((b) => b.id !== id) })); }
// yk-eof
