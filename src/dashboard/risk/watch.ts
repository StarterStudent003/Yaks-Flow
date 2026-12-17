import { balance as accBalance } from '../finance/calc';
import { getFinance } from '../finance/store';
import { pushAlert } from '../alerts';
import { num } from '../setup/calc';
import { getState } from '../setup/store';
import { addDays, todayKey } from '../setup/dates';
import { fmt } from '../finance/money';
import { closedAtKey, isClosed, openedAtKey } from '../journal/calc';
import { getJournal } from '../journal/store';
import type { Trade } from '../journal/types';
import { getRules } from './store';

export type Level = 'ok' | 'warn' | 'bad' | 'off';
export interface RiskItem { id: string; label: string; value: string; limit: string; pct: number | null; level: Level; note: string; }
export interface Base { balance: number; currency: string; source: string; }

/** The balance the limits are measured against, in minor units. */
export function riskBase(): Base | null {
  const r = getRules();
  const fin = getFinance();
  const s = getState().settings;
  const typed = num(s.balance);
  const chosen = fin.accounts.find((a) => a.id === r.accountId && a.kind === 'trading');
  // With no account chosen and no balance typed in Settings, the first trading account is used.
  const acc = chosen ?? (r.accountId === '' && (typed === null || typed <= 0) ? fin.accounts.find((a) => a.kind === 'trading') : undefined);
  if (acc) return { balance: accBalance(acc, fin.txs), currency: acc.currency, source: acc.name };
  if (typed !== null && typed > 0) return { balance: Math.round(typed * 100), currency: s.currency, source: 'Settings balance' };
  return null;
}

const lvl = (p: number): Level => (p >= 1 ? 'bad' : p >= 0.75 ? 'warn' : 'ok');
const mondayKey = (today: string): string => {
  const d = new Date(today + 'T12:00:00');
  const back = (d.getDay() + 6) % 7;
  return addDays(today, -back);
};

export function sumLoss(ts: Trade[], cur: string, from: string, to: string): number {
  const net = ts.filter((t) => isClosed(t) && t.currency === cur && closedAtKey(t) >= from && closedAtKey(t) <= to).reduce((s, t) => s + t.pnl, 0);
  return Math.max(0, -net);
}
export function trailingLosses(ts: Trade[]): number {
  const closed = ts.filter(isClosed).sort((a, b) => b.closedAt.localeCompare(a.closedAt) || b.createdAt.localeCompare(a.createdAt));
  let n = 0;
  for (const t of closed) { if (t.pnl < 0) n++; else break; }
  return n;
}

export function evaluate(): { base: Base | null; items: RiskItem[]; worst: Level } {
  const rules = getRules();
  const ts = getJournal().trades;
  const base = riskBase();
  const today = todayKey();
  const items: RiskItem[] = [];
  const maxRisk = num(getState().settings.maxRisk);

  const pctItem = (id: string, label: string, loss: number, pct: string, note: string) => {
    const p = num(pct);
    if (!base || p === null || p <= 0) { items.push({ id, label, value: base ? fmt(loss, base.currency) : '—', limit: p === null ? 'Not set' : p + '%', pct: null, level: 'off', note: base ? 'Set a limit above 0.' : 'Choose an account or set a balance.' }); return; }
    const limit = Math.round(base.balance * (p / 100));
    const ratio = limit > 0 ? loss / limit : 0;
    items.push({ id, label, value: fmt(loss, base.currency), limit: fmt(limit, base.currency) + ' (' + p + '%)', pct: ratio, level: lvl(ratio), note });
  };
  pctItem('daily', 'Loss today', base ? sumLoss(ts, base.currency, today, today) : 0, rules.dailyLossPct, 'Net result of trades closed today.');
  pctItem('weekly', 'Loss this week', base ? sumLoss(ts, base.currency, mondayKey(today), today) : 0, rules.weeklyLossPct, 'Net result since Monday.');

  const countItem = (id: string, label: string, n: number, limitStr: string, atLimitIsWarn: boolean, note: string) => {
    const l = num(limitStr);
    if (l === null || l <= 0) { items.push({ id, label, value: String(n), limit: 'Not set', pct: null, level: 'off', note: 'Set a limit above 0.' }); return; }
    const level: Level = n > l || (!atLimitIsWarn && n >= l) ? 'bad' : n === l ? 'warn' : n >= l * 0.75 ? 'warn' : 'ok';
    items.push({ id, label, value: String(n), limit: String(l), pct: n / l, level, note });
  };
  countItem('trades', 'Trades opened today', ts.filter((t) => openedAtKey(t) === today).length, rules.maxTradesDay, true, 'Counts every trade you opened today.');
  countItem('open', 'Open trades', ts.filter((t) => t.status === 'open').length, rules.maxOpen, true, 'Trades that are still running.');
  countItem('streak', 'Losses in a row', trailingLosses(ts), rules.maxConsecLosses, false, 'Stop and review when this limit is reached.');

  const open = ts.filter((t) => t.status === 'open' && t.risk > 0 && base && t.currency === base.currency);
  if (base && maxRisk !== null && maxRisk > 0) {
    const big = open.reduce((m, t) => Math.max(m, t.risk), 0);
    const ratio = big / Math.max(1, Math.round(base.balance * (maxRisk / 100)));
    items.push({ id: 'one', label: 'Largest open trade risk', value: fmt(big, base.currency), limit: maxRisk + '% per trade', pct: open.length ? ratio : 0, level: open.length ? lvl(ratio) : 'ok', note: 'Highest money at risk in one open trade.' });
  }
  const order: Level[] = ['off', 'ok', 'warn', 'bad'];
  const worst = items.reduce<Level>((w, i) => (order.indexOf(i.level) > order.indexOf(w) ? i.level : w), 'off');
  return { base, items, worst };
}

/** Records a warning in the bell, once per rule per level per day. */
export function checkRisk(): void {
  const { items } = evaluate();
  const day = todayKey();
  for (const i of items) {
    if (i.level !== 'warn' && i.level !== 'bad') continue;
    pushAlert({
      id: 'risk:' + i.id + ':' + day + ':' + i.level, tone: 'red', to: '/dashboard/risk-management',
      title: i.level === 'bad' ? 'Risk rule broken: ' + i.label : 'Close to a risk limit: ' + i.label,
      body: i.value + ' of ' + i.limit,
    });
  }
}
// yk-eof
