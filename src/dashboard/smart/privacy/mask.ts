import { getSmart } from '../core/store';

export const MASK = '••••';
/** True while "Hide balances" is on. Money display functions return MASK instead of an amount. */
export const masked = (): boolean => getSmart().hideBalances;
// yk-eof
