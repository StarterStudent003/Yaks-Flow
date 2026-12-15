export type Level = 'pass' | 'warn' | 'fail';
export type Verdict = 'pass' | 'review' | 'fail';

export interface RuleState { on: boolean; block: boolean; value: string; }
export type RuleConfig = Record<string, RuleState>;

export interface CheckResult { id: string; label: string; level: Level; detail: string; }

export interface Report {
  id: string;
  recordId: string;
  setupId: string;
  date: string;
  pair: string;
  direction: 'buy' | 'sell';
  timeframe: string;
  createdAt: string;
  score: number;
  verdict: Verdict;
  checks: CheckResult[];
  rr: number | null;
  riskPips: number | null;
  riskAmount: number | null;
  lots: number | null;
  propLabel: string;
  manual: Record<string, boolean>;
  propId: string;
  note: string;
}

export type BrokerKind = 'mt5' | 'exness' | 'custom';
export type AccountType = 'live' | 'demo' | 'prop';
export interface Broker {
  id: string;
  name: string;
  kind: BrokerKind;
  terminalUrl: string;
  cashierUrl: string;
  account: string;
  type: AccountType;
  note: string;
}

export type Phase = 'challenge' | 'verification' | 'funded';
export interface PropAccount {
  id: string;
  firm: string;
  label: string;
  phase: Phase;
  currency: string;
  size: number;
  balance: number;
  dayStart: number;
  highWater: number;
  lastDate: string;
  targetPct: number;
  dailyPct: number;
  totalPct: number;
  trailing: boolean;
  minDays: number;
  daysTraded: number;
  deadline: string;
  createdAt: string;
}
// yk-eof
