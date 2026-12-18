import { createPersisted } from '../persist';
import { supabase } from '../../lib/supabase';
import { uid } from '../setup/store';

export interface AppItem { id: string; name: string; url: string; package: string; }
interface AState { v: 1; apps: AppItem[]; icons: Record<string, string>; syncedAt: string; }

const isStr = (v: unknown): v is string => typeof v === 'string';
const rec = (i: unknown): i is Record<string, unknown> => typeof i === 'object' && i !== null;

export function safeHttps(s: string): string | null {
  try { const u = new URL(s.trim()); return u.protocol === 'https:' ? u.href : null; } catch { return null; }
}

const store = createPersisted<AState>('yk.apps.v1', () => ({ v: 1, apps: [], icons: {}, syncedAt: '' }), (raw) => {
  if (!rec(raw)) return null;
  const apps = (Array.isArray(raw.apps) ? raw.apps : []).filter((x): x is AppItem => rec(x) && isStr(x.id) && isStr(x.name) && isStr(x.url) && isStr(x.package))
    .map((x) => ({ id: x.id.slice(0, 40), name: x.name.slice(0, 60), url: x.url === '' || safeHttps(x.url) ? x.url : '', package: x.package.slice(0, 150) }));
  const icons: Record<string, string> = {};
  if (rec(raw.icons)) Object.entries(raw.icons).forEach(([k, v]) => { if (isStr(v) && v.startsWith('data:image/png;base64,') && v.length < 20000) icons[k] = v; });
  return { v: 1, apps, icons, syncedAt: isStr(raw.syncedAt) ? raw.syncedAt : '' };
});
export const useApps = store.use;
export const getApps = store.get;

/** Websites that are certain. Matching is by the app's name, so the user only taps. */
export const KNOWN: { key: string; name: string; url: string }[] = [
  { key: 'gtbank', name: 'GTBank', url: 'https://www.gtbank.com/' },
  { key: 'gtworld', name: 'GTBank', url: 'https://www.gtbank.com/' },
  { key: 'access', name: 'Access Bank', url: 'https://www.accessbankplc.com/' },
  { key: 'zenith', name: 'Zenith Bank', url: 'https://www.zenithbank.com/' },
  { key: 'firstbank', name: 'First Bank', url: 'https://www.firstbanknigeria.com/' },
  { key: 'uba', name: 'UBA', url: 'https://www.ubagroup.com/' },
  { key: 'kuda', name: 'Kuda', url: 'https://kuda.com/' },
  { key: 'moniepoint', name: 'Moniepoint', url: 'https://moniepoint.com/' },
  { key: 'wise', name: 'Wise', url: 'https://wise.com/' },
  { key: 'paypal', name: 'PayPal', url: 'https://www.paypal.com/' },
  { key: 'payoneer', name: 'Payoneer', url: 'https://www.payoneer.com/' },
  { key: 'tradingview', name: 'TradingView', url: 'https://www.tradingview.com/' },
  { key: 'binance', name: 'Binance', url: 'https://www.binance.com/' },
  { key: 'telegram', name: 'Telegram', url: 'https://web.telegram.org/' },
  { key: 'whatsapp', name: 'WhatsApp', url: 'https://web.whatsapp.com/' },
  { key: 'gmail', name: 'Gmail', url: 'https://mail.google.com/' },
  { key: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/' },
];
/** The website for an app name, or '' when it is not one of the known ones. */
export function guessUrl(name: string): string {
  const n = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const hit = KNOWN.find((k) => n === k.key || n.startsWith(k.key));
  return hit ? hit.url : '';
}

/* ---------- sync with Supabase (table user_apps, protected by the server rules) ---------- */
interface Row { id: string; name: string; url: string; package: string; }
export type SyncState = 'idle' | 'ok' | 'offline' | 'no-table' | 'denied';

const toRow = (uidv: string, a: AppItem) => ({ user_id: uidv, id: a.id, name: a.name, url: a.url, package: a.package });
async function userId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
function kind(e: { code?: string; message?: string }): SyncState {
  if (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message ?? '')) return 'no-table';
  if (e.code === '42501' || /permission|row-level|policy/i.test(e.message ?? '')) return 'denied';
  return 'offline';
}

/** Pulls the saved list, keeps anything only on this phone, and uploads it. */
export async function syncApps(): Promise<SyncState> {
  try {
    const u = await userId();
    if (!u) return 'denied';
    const { data, error } = await supabase.from('user_apps').select('id,name,url,package').limit(500);
    if (error) return kind(error);
    const remote = (data as Row[] | null) ?? [];
    const local = store.get().apps;
    const ids = new Set(remote.map((r) => r.id));
    const mine = local.filter((a) => !ids.has(a.id));
    if (mine.length > 0) {
      const up = await supabase.from('user_apps').upsert(mine.map((a) => toRow(u, a)));
      if (up.error) return kind(up.error);
    }
    const merged = [...remote.filter((r) => isStr(r.id) && isStr(r.name)).map((r) => ({ id: r.id, name: r.name, url: r.url ?? '', package: r.package ?? '' })), ...mine];
    store.set((s) => ({ ...s, apps: merged, syncedAt: new Date().toISOString() }));
    return 'ok';
  } catch { return 'offline'; }
}

export async function addApps(list: { name: string; url: string; package: string; icon?: string }[]): Promise<SyncState> {
  const have = store.get().apps;
  const fresh: AppItem[] = [];
  const icons: Record<string, string> = {};
  for (const x of list) {
    const name = x.name.trim().slice(0, 60);
    if (!name) continue;
    if (have.some((a) => (x.package && a.package === x.package) || (!x.package && a.name.toLowerCase() === name.toLowerCase()))) continue;
    fresh.push({ id: uid(), name, url: x.url === '' ? '' : safeHttps(x.url) ?? '', package: x.package.slice(0, 150) });
    if (x.package && x.icon) icons[x.package] = x.icon;
  }
  if (fresh.length === 0) return 'idle';
  store.set((s) => ({ ...s, apps: [...s.apps, ...fresh], icons: { ...s.icons, ...icons } }));
  return pushApps(fresh);
}
async function pushApps(list: AppItem[]): Promise<SyncState> {
  try {
    const u = await userId();
    if (!u) return 'denied';
    const { error } = await supabase.from('user_apps').upsert(list.map((a) => toRow(u, a)));
    return error ? kind(error) : 'ok';
  } catch { return 'offline'; }
}
export async function setAppUrl(id: string, url: string): Promise<SyncState> {
  const clean = url === '' ? '' : safeHttps(url);
  if (clean === null) return 'idle';
  store.set((s) => ({ ...s, apps: s.apps.map((a) => (a.id === id ? { ...a, url: clean } : a)) }));
  const a = store.get().apps.find((x) => x.id === id);
  return a ? pushApps([a]) : 'idle';
}
export async function removeApp(id: string): Promise<SyncState> {
  store.set((s) => ({ ...s, apps: s.apps.filter((a) => a.id !== id) }));
  try {
    const { error } = await supabase.from('user_apps').delete().eq('id', id);
    return error ? kind(error) : 'ok';
  } catch { return 'offline'; }
}
// yk-eof
