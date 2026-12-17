import { MASK, masked } from '../smart/privacy/mask';
/** Parses "1,234.50" into 123450 minor units. Returns null for anything that is not a positive amount. */
export function parseMoney(v: string): number | null {
  const t = v.trim().replace(/,/g, '');
  if (!/^[0-9]*\.?[0-9]{0,2}$/.test(t) || t === '' || t === '.') return null;
  const n = Math.round(Number(t) * 100);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Same, but zero is allowed (for opening balances). */
export function parseMoneyOrZero(v: string): number | null {
  if (v.trim() === '' || v.trim() === '0') return 0;
  return parseMoney(v);
}

export function fmt(minor: number, currency: string): string {
  if (masked()) return MASK;
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100).toLocaleString('en-US');
  const frac = String(abs % 100).padStart(2, '0');
  return sign + whole + '.' + frac + ' ' + currency;
}

export function plain(minor: number): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  return sign + Math.floor(abs / 100) + '.' + String(abs % 100).padStart(2, '0');
}
// yk-eof
