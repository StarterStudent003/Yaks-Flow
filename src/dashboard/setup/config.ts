import type { DayStatus, Settings } from './types';

export const PAIRS: string[] = [
  'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'USDCAD', 'NZDUSD',
  'EURGBP', 'EURJPY', 'EURCHF', 'EURAUD', 'EURCAD', 'EURNZD',
  'GBPJPY', 'GBPCHF', 'GBPAUD', 'GBPCAD', 'GBPNZD',
  'AUDJPY', 'AUDCHF', 'AUDCAD', 'AUDNZD',
  'NZDJPY', 'NZDCHF', 'NZDCAD', 'CADJPY', 'CADCHF', 'CHFJPY',
];

export const TIMEFRAMES: { label: string; tv: string }[] = [
  { label: 'S1', tv: '1S' }, { label: 'M1', tv: '1' }, { label: 'M5', tv: '5' }, { label: 'M15', tv: '15' }, { label: 'M30', tv: '30' },
  { label: 'H1', tv: '60' }, { label: 'H4', tv: '240' }, { label: 'D1', tv: 'D' }, { label: 'W1', tv: 'W' },
];

export const CURRENCIES: string[] = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];

export const SETUP_TYPES: string[] = [
  'Trend continuation', 'Reversal', 'Breakout', 'Retest', 'Liquidity sweep',
  'Supply / demand zone', 'Order block', 'Fair value gap', 'Range play', 'News',
];

export const CONDITIONS: string[] = [
  'Trending', 'Ranging', 'High volatility', 'Low volatility', 'News risk', 'Session overlap',
];

export const SETUP_CHECKS: { id: string; label: string }[] = [
  { id: 'htf', label: 'Higher-timeframe direction agrees' },
  { id: 'structure', label: 'Structure confirms (BOS or CHOCH)' },
  { id: 'liquidity', label: 'Liquidity taken or targeted' },
  { id: 'zone', label: 'Entry sits at a valid zone or level' },
  { id: 'candle', label: 'Candlestick confirmation present' },
  { id: 'session', label: 'Session suits the pair' },
  { id: 'news', label: 'No high-impact news conflict' },
];

export const REVIEW_ITEMS: { id: string; label: string }[] = [
  { id: 'levels', label: 'I reviewed entry, stop-loss and take-profit' },
  { id: 'rules', label: 'This setup follows my trading rules' },
  { id: 'risk', label: 'I accept the risk on this trade' },
  { id: 'manual', label: 'I understand confirming does not place a trade' },
];

export const ANALYSIS_ITEMS: { id: string; label: string }[] = [
  { id: 'bos', label: 'Break of structure (BOS)' },
  { id: 'choch', label: 'Change of character (CHOCH)' },
  { id: 'liquidity', label: 'Liquidity' },
  { id: 'zones', label: 'Supply and demand zones' },
  { id: 'sr', label: 'Support and resistance' },
  { id: 'fvg', label: 'Fair value gaps' },
  { id: 'ob', label: 'Order blocks' },
  { id: 'pd', label: 'Premium and discount' },
  { id: 'fib', label: 'Fibonacci levels' },
  { id: 'candle', label: 'Candlestick confirmation' },
  { id: 'session', label: 'Trading sessions' },
  { id: 'fundamental', label: 'Fundamental news' },
];

export const DEFAULT_SETTINGS: Settings = { balance: '', currency: 'USD', defaultRisk: '1', maxRisk: '2', minRR: '2' };

export const STATUS_LABEL: Record<DayStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  completed: 'Completed',
  confirmed: 'Confirmed',
};
// yk-eof
