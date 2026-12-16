import type { Account, Budget, Tx, TxType } from './types';

export const IN_TYPES: TxType[] = ['deposit', 'profit', 'income'];
export const OUT_TYPES: TxType[] = ['withdrawal', 'loss', 'fee', 'expense'];

export const TYPES_FOR: Record<Account['kind'], TxType[]> = {
  trading: ['deposit', 'withdrawal', 'profit', 'loss', 'fee', 'transfer'],
  personal: ['income', 'expense', 'transfer'],
  business: ['income', 'expense', 'transfer'],
};

export const TYPE_LABEL: Record<TxType, string> = {
  deposit: 'Deposit', withdrawal: 'Withdrawal', profit: 'Trading profit', loss: 'Trading loss', fee: 'Fee',
  income: 'Income', expense: 'Expense', transfer: 'Transfer',
};

/** How a transaction changes one account's balance, in minor units. */
export function effect(t: Tx, accountId: string): number {
  if (t.type === 'transfer') {
    if (t.accountId === accountId) return -t.amount;
    if (t.toAccountId === accountId) return t.amount;
    return 0;
  }
  if (t.accountId !== accountId) return 0;
  return IN_TYPES.includes(t.type) ? t.amount : -t.amount;
}

export function balance(a: Account, txs: Tx[]): number {
  return txs.reduce((s, t) => s + effect(t, a.id), a.opening);
}

export function totalsByCurrency(accounts: Account[], txs: Tx[]): Record<string, number> {
  const out: Record<string, number> = {};
  accounts.forEach((a) => { out[a.currency] = (out[a.currency] ?? 0) + balance(a, txs); });
  return out;
}

export interface TradingStats {
  deposited: number; withdrawn: number; profit: number; loss: number; fees: number; net: number;
  capital: number; returnPct: number | null; series: { date: string; value: number }[];
}

export function tradingStats(a: Account, txs: Tx[]): TradingStats {
  const mine = txs.filter((t) => t.accountId === a.id || t.toAccountId === a.id).sort((x, y) => (x.date === y.date ? x.createdAt.localeCompare(y.createdAt) : x.date.localeCompare(y.date)));
  let deposited = a.opening; let withdrawn = 0; let profit = 0; let loss = 0; let fees = 0;
  let run = a.opening;
  const series: { date: string; value: number }[] = [];
  mine.forEach((t) => {
    const e = effect(t, a.id);
    run += e;
    if (t.type === 'deposit' || (t.type === 'transfer' && e > 0)) deposited += t.amount;
    else if (t.type === 'withdrawal' || (t.type === 'transfer' && e < 0)) withdrawn += t.amount;
    else if (t.type === 'profit') profit += t.amount;
    else if (t.type === 'loss') loss += t.amount;
    else if (t.type === 'fee') fees += t.amount;
    series.push({ date: t.date, value: run });
  });
  const net = profit - loss - fees;
  return { deposited, withdrawn, profit, loss, fees, net, capital: run, returnPct: deposited > 0 ? Math.round((net / deposited) * 10000) / 100 : null, series };
}

export const ym = (d: string): string => d.slice(0, 7);

export interface MonthSummary { income: number; expense: number; net: number; byCategory: Record<string, number>; }

/** Income and spending for one month over the chosen accounts. Transfers are not income or spending. */
export function monthSummary(txs: Tx[], accountIds: string[], month: string): MonthSummary {
  let income = 0; let expense = 0; const byCategory: Record<string, number> = {};
  txs.forEach((t) => {
    if (ym(t.date) !== month || !accountIds.includes(t.accountId)) return;
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') { expense += t.amount; byCategory[t.category || 'Other'] = (byCategory[t.category || 'Other'] ?? 0) + t.amount; }
  });
  return { income, expense, net: income - expense, byCategory };
}

export function budgetUsed(b: Budget, accounts: Account[], txs: Tx[], month: string): number {
  const ids = accounts.filter((a) => a.kind !== 'trading' && a.currency === b.currency).map((a) => a.id);
  return monthSummary(txs, ids, month).byCategory[b.category] ?? 0;
}

/** CSV cell that cannot be run as a spreadsheet formula. */
export function csvCell(v: string): string {
  let s = v;
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
// yk-eof
