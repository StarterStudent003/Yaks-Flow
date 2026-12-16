export type Kind = 'trading' | 'personal' | 'business';
export type TxType = 'deposit' | 'withdrawal' | 'profit' | 'loss' | 'fee' | 'income' | 'expense' | 'transfer';

export interface Account {
  id: string;
  name: string;
  kind: Kind;
  currency: string;
  /** Opening balance in minor units (cents). */
  opening: number;
  createdAt: string;
}

export interface Tx {
  id: string;
  date: string;
  accountId: string;
  type: TxType;
  /** Always positive, in minor units (cents). */
  amount: number;
  toAccountId: string;
  category: string;
  note: string;
  createdAt: string;
}

export interface Bank { id: string; name: string; url: string; account: string; note: string; }
export interface Budget { id: string; category: string; currency: string; limit: number; }
// yk-eof
