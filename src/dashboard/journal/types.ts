import type { Attachment } from '../setup/types';

export type TradeStatus = 'open' | 'closed';

export interface Trade {
  id: string;
  status: TradeStatus;
  pair: string;
  direction: 'buy' | 'sell';
  timeframe: string;
  strategy: string;
  /** Local date and time the trade was opened (ISO). */
  openedAt: string;
  closedAt: string;
  entry: string;
  exit: string;
  stopLoss: string;
  takeProfit: string;
  lots: string;
  /** Money risked in minor units (cents). 0 means not recorded. */
  risk: number;
  /** Net result in minor units (cents), after fees. Negative for a loss. */
  pnl: number;
  currency: string;
  accountId: string;
  /** Confirmed setup this trade came from (links the trade to its Analysis Perfecta report). */
  recordId: string;
  txId: string;
  emotion: string;
  followedPlan: boolean | null;
  rating: number;
  notes: string;
  lesson: string;
  shots: Attachment[];
  createdAt: string;
  updatedAt: string;
}

export interface JournalState { v: 1; trades: Trade[]; }
// yk-eof
