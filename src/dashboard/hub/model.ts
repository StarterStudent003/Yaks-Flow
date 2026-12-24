export type Cat = 'trading' | 'market' | 'calendar' | 'financial' | 'client' | 'security' | 'reminder' | 'system';
export type Pri = 'low' | 'normal' | 'high' | 'critical';

export const CATS: { id: Cat; label: string; hint: string }[] = [
  { id: 'trading', label: 'Trading alerts', hint: 'Setups, risk limits, wins and losses' },
  { id: 'market', label: 'Market alerts', hint: 'Important market notices' },
  { id: 'calendar', label: 'Economic calendar', hint: 'News and events from the calendar' },
  { id: 'financial', label: 'Financial', hint: 'Money in, money out, payments' },
  { id: 'client', label: 'Communication', hint: 'Forum messages and mentions' },
  { id: 'security', label: 'Security', hint: 'Sessions and sign-in notices' },
  { id: 'reminder', label: 'Reminders', hint: 'Reminders you scheduled' },
  { id: 'system', label: 'System', hint: 'General app notices' },
];
export const PRIS: { id: Pri; label: string }[] = [
  { id: 'low', label: 'Low' }, { id: 'normal', label: 'Normal' }, { id: 'high', label: 'High' }, { id: 'critical', label: 'Critical' },
];
export const PRI_RANK: Record<Pri, number> = { low: 0, normal: 1, high: 2, critical: 3 };
export const catLabel = (c: Cat): string => CATS.find((x) => x.id === c)?.label ?? c;

export interface Info { cat: Cat; pri: Pri }

/** What each kind of in-app action means as a notification. */
export const KIND_INFO: Record<string, Info> = {
  danger: { cat: 'trading', pri: 'critical' }, loss: { cat: 'trading', pri: 'high' }, win: { cat: 'trading', pri: 'normal' },
  confirmed: { cat: 'trading', pri: 'low' }, created: { cat: 'system', pri: 'low' }, saved: { cat: 'system', pri: 'low' },
  deleted: { cat: 'system', pri: 'low' }, tick: { cat: 'system', pri: 'low' }, info: { cat: 'system', pri: 'low' },
  connect: { cat: 'financial', pri: 'normal' }, moneyIn: { cat: 'financial', pri: 'normal' }, moneyOut: { cat: 'financial', pri: 'normal' },
  warning: { cat: 'system', pri: 'high' }, message: { cat: 'client', pri: 'normal' }, mention: { cat: 'client', pri: 'high' },
};

export function kindInfo(kind: string): Info { return KIND_INFO[kind] ?? { cat: 'system', pri: 'normal' }; }

/** Category and priority from an alert id (ids carry their origin). */
export function classify(id: string): Info {
  if (id.startsWith('act:')) return kindInfo(id.split(':')[1] ?? '');
  if (id.startsWith('risk:') || id.startsWith('prop:')) return { cat: 'trading', pri: 'critical' };
  if (id.startsWith('open:') || id.startsWith('validate:')) return { cat: 'trading', pri: 'normal' };
  if (id.startsWith('session:')) return { cat: 'security', pri: 'high' };
  return { cat: 'system', pri: 'normal' };
}
// yk-eof
