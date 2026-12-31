import { createPersisted } from '../persist';
import { pushAlert } from '../alerts';
import { notify } from '../notify';
import { todayKey } from '../setup/dates';
import { uid } from '../setup/store';
import { defaultRules, mergeRules } from './engine';
import type { Broker, PropAccount, Report, RuleConfig, RuleState } from './types';
import { propStatus } from './prop';

interface PState { v: 1; rules: RuleConfig; reports: Report[]; brokers: Broker[]; props: PropAccount[]; }

export function safeUrl(s: string): string | null {
  try {
    const u = new URL(s.trim());
    return u.protocol === 'https:' ? u.href : null;
  } catch { return null; }
}

function defaultBrokers(): Broker[] {
  return [
    { id: 'b-mt5', name: 'MetaTrader 5 Web', kind: 'mt5', terminalUrl: 'https://web.metatrader.app/', cashierUrl: '', account: '', type: 'demo', note: 'MetaQuotes web terminal. Choose your broker server when you sign in.' },
    { id: 'b-exness', name: 'Exness', kind: 'exness', terminalUrl: 'https://my.exness.com/', cashierUrl: 'https://my.exness.com/', account: '', type: 'live', note: 'Exness Personal Area. Open your terminal and the deposit page from there.' },
  ];
}

const store = createPersisted<PState>('yk.perfecta.v1', () => ({ v: 1, rules: defaultRules(), reports: [], brokers: defaultBrokers(), props: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const arr = <T,>(x: unknown, ok: (i: unknown) => boolean): T[] => (Array.isArray(x) ? (x.filter(ok) as T[]) : []);
  const isObj = (i: unknown, k: string): boolean => typeof i === 'object' && i !== null && typeof (i as Record<string, unknown>)[k] === 'string';
  return {
    v: 1,
    rules: mergeRules(r.rules),
    reports: arr<Report>(r.reports, (i) => isObj(i, 'id') && isObj(i, 'recordId')),
    brokers: Array.isArray(r.brokers) ? arr<Broker>(r.brokers, (i) => isObj(i, 'id') && isObj(i, 'name')) : defaultBrokers(),
    props: arr<PropAccount>(r.props, (i) => isObj(i, 'id') && isObj(i, 'firm')),
  };
});

export const usePerfecta = store.use;
export const getPerfecta = store.get;

/* Analysis Perfecta tells the alert bell which confirmed setups it has already reviewed. */
const REVIEWED_KEY = 'yk.perfecta.reviewed.v1';
function mirrorReviewed(): void {
  try { localStorage.setItem(REVIEWED_KEY, JSON.stringify(store.get().reports.map((r) => r.recordId))); } catch { /* ignore */ }
  window.dispatchEvent(new Event('yk-reviewed'));
}
mirrorReviewed();

/* rules */
export function setRule(id: string, patch: Partial<RuleState>): void {
  notify({ kind: 'tick', title: 'Rule updated', log: false });
  store.set((s) => ({ ...s, rules: { ...s.rules, [id]: { ...s.rules[id], ...patch } } }));
}
export function resetRules(): void { store.set((s) => ({ ...s, rules: defaultRules() })); notify({ kind: 'saved', title: 'Rules reset', body: 'Back to the starting rules.' }); }

/* reports */
export function saveReport(r: Omit<Report, 'id' | 'createdAt'>, quiet = false): string {
  const old = store.get().reports.find((x) => x.recordId === r.recordId);
  const id = old?.id ?? uid();
  const full: Report = { ...r, id, createdAt: new Date().toISOString() };
  store.set((s) => ({ ...s, reports: [full, ...s.reports.filter((x) => x.recordId !== r.recordId)] }));
  mirrorReviewed();
  if (!quiet) notify({ kind: 'saved', title: 'Report saved', body: 'Setup review kept in Reports.', to: '/dashboard/analysis-perfecta?tab=reports' });
  return id;
}
export function deleteReport(id: string): void {
  store.set((s) => ({ ...s, reports: s.reports.filter((x) => x.id !== id) }));
  mirrorReviewed();
  notify({ kind: 'deleted', title: 'Report deleted' });
}

/* brokers */
export function saveBroker(b: Broker): void {
  const isNew = !store.get().brokers.some((x) => x.id === b.id);
  notify({ kind: 'connect', title: (isNew ? 'Broker added: ' : 'Broker updated: ') + (b.name || 'Broker'), to: '/dashboard/analysis-perfecta?tab=brokers' });
  store.set((s) => ({ ...s, brokers: s.brokers.some((x) => x.id === b.id) ? s.brokers.map((x) => (x.id === b.id ? b : x)) : [...s.brokers, b] }));
}
export function deleteBroker(id: string): void { notify({ kind: 'deleted', title: 'Broker removed' }); store.set((s) => ({ ...s, brokers: s.brokers.filter((x) => x.id !== id) })); }

/* prop accounts */
function checkAlert(a: PropAccount): void {
  const today = todayKey();
  const st = propStatus(a, today);
  const name = a.firm + (a.label ? ' ' + a.label : '');
  if (st.state === 'breached') pushAlert({ id: 'prop:' + a.id + ':' + today + ':breached', tone: 'red', to: '/dashboard/analysis-perfecta?tab=prop', title: name + ' has passed a loss limit', body: 'Check your firm’s rules now.' });
  else if (st.state === 'danger') pushAlert({ id: 'prop:' + a.id + ':' + today + ':danger', tone: 'red', to: '/dashboard/analysis-perfecta?tab=prop', title: name + ' is close to a loss limit', body: 'Less than a quarter of a limit is left.' });
  else if (st.state === 'target') pushAlert({ id: 'prop:' + a.id + ':target', tone: 'aqua', to: '/dashboard/analysis-perfecta?tab=prop', title: name + ' reached its profit target', body: 'Minimum trading days are met too.' });
}
export function saveProp(a: PropAccount): void {
  const isNew = !store.get().props.some((x) => x.id === a.id);
  const st = propStatus(a, todayKey());
  if (st.state === 'ok') notify({ kind: 'saved', title: (isNew ? 'Prop account added: ' : 'Prop account saved: ') + (a.firm || 'Account'), body: 'On track.', to: '/dashboard/analysis-perfecta?tab=prop' });
  store.set((s) => ({ ...s, props: s.props.some((x) => x.id === a.id) ? s.props.map((x) => (x.id === a.id ? a : x)) : [...s.props, a] }));
  checkAlert(a);
}
export function deleteProp(id: string): void { notify({ kind: 'deleted', title: 'Prop account removed' }); store.set((s) => ({ ...s, props: s.props.filter((x) => x.id !== id) })); }
/** Records a new balance. The first update on a new day starts that day from the previous balance. */
export function updatePropBalance(id: string, balance: number, tradedToday: boolean): void {
  const cur = store.get().props.find((x) => x.id === id);
  if (!cur) return;
  const today = todayKey();
  const next: PropAccount = {
    ...cur, balance,
    dayStart: cur.lastDate === today ? cur.dayStart : cur.balance,
    highWater: Math.max(cur.highWater, balance),
    lastDate: today,
    daysTraded: tradedToday ? cur.daysTraded + 1 : cur.daysTraded,
  };
  saveProp(next);
}
export function newProp(): PropAccount {
  return { id: uid(), firm: '', label: '', phase: 'challenge', currency: 'USD', size: 0, balance: 0, dayStart: 0, highWater: 0, lastDate: '', targetPct: 8, dailyPct: 5, totalPct: 10, trailing: false, minDays: 0, daysTraded: 0, deadline: '', createdAt: new Date().toISOString() };
}
export function newBroker(): Broker {
  return { id: uid(), name: '', kind: 'custom', terminalUrl: '', cashierUrl: '', account: '', type: 'live', note: '' };
}
// yk-eof
