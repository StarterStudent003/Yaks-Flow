
export interface Spec {
  /** Size of one pip in price terms. */
  pip: number;
  /** Units in one standard lot (100,000 for currencies, 100 ounces for gold). */
  contract: number;
  /** Most decimals a price normally has. */
  maxDec: number;
}

export const BASIC: string[] = ['XAUUSD', 'EURUSD', 'GBPUSD', 'GBPJPY'];

const MAJORS = [
  'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'USDCAD', 'NZDUSD',
  'EURGBP', 'EURJPY', 'EURCHF', 'EURAUD', 'EURCAD', 'EURNZD',
  'GBPJPY', 'GBPCHF', 'GBPAUD', 'GBPCAD', 'GBPNZD',
  'AUDJPY', 'AUDCHF', 'AUDCAD', 'AUDNZD',
  'NZDJPY', 'NZDCHF', 'NZDCAD', 'CADJPY', 'CADCHF', 'CHFJPY',
];
const EXTRA = ['USDZAR', 'USDMXN', 'USDSGD', 'USDNOK', 'USDSEK', 'USDHKD', 'EURSEK', 'EURNOK'];

/** Every pair the finder knows. Any other 6-letter currency pair can still be added by typing it. */
export const CATALOG: string[] = ['XAUUSD', ...MAJORS, ...EXTRA];

export function spec(pair: string): Spec {
  if (pair.startsWith('XAU')) return { pip: 0.1, contract: 100, maxDec: 3 };
  if (pair.slice(3, 6) === 'JPY') return { pip: 0.01, contract: 100000, maxDec: 3 };
  return { pip: 0.0001, contract: 100000, maxDec: 5 };
}

/** The symbol the TradingView chart needs. */
export function tvSymbol(pair: string): string {
  return pair.startsWith('XAU') ? 'OANDA:' + pair : 'FX:' + pair;
}

export function label(pair: string): string {
  return pair.slice(0, 3) + '/' + pair.slice(3);
}

export const isPairCode = (s: string): boolean => /^[A-Z]{6}$/.test(s);
// yk-eof
