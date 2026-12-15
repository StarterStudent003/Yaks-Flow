export type Direction = 'buy' | 'sell';
export type SetupStatus = 'draft' | 'completed' | 'confirmed';
export type DayStatus = 'not-started' | 'in-progress' | 'completed' | 'confirmed';
export type Bias = 'bullish' | 'bearish' | 'neutral' | '';
export type Structure = 'uptrend' | 'downtrend' | 'range' | '';

export interface Attachment { id: string; name: string; }

export interface Setup {
  id: string;
  pair: string;
  direction: Direction;
  timeframe: string;
  entry: string;
  stopLoss: string;
  takeProfit: string;
  riskPct: string;
  setupType: string;
  conditions: string[];
  checks: string[];
  review: string[];
  rationale: string;
  convRate: string;
  attachments: Attachment[];
  status: SetupStatus;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
}

export interface AnalysisItem { on: boolean; note: string; }

export interface Analysis {
  bias: Bias;
  structure: Structure;
  htf: string;
  ltf: string;
  news: string;
  swingHigh: string;
  swingLow: string;
  items: Record<string, AnalysisItem>;
}

export interface DayRecord {
  date: string;
  analysis: Analysis;
  setups: Setup[];
  updatedAt: string;
}

export interface Settings {
  balance: string;
  currency: string;
  defaultRisk: string;
  maxRisk: string;
  minRR: string;
}

export interface Version {
  id: string;
  setupId: string;
  date: string;
  savedAt: string;
  reason: string;
  data: Setup;
}

export interface ConfirmedRecord {
  id: string;
  setupId: string;
  date: string;
  confirmedAt: string;
  bias: Bias;
  setup: Setup;
  analysisStatus: 'pending';
}

export interface StoreState {
  v: 1;
  days: Record<string, DayRecord>;
  settings: Settings;
  versions: Version[];
  confirmed: ConfirmedRecord[];
  savedAt: string;
  saveError?: boolean;
}
// yk-eof
