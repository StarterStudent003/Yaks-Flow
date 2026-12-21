import { supabase } from '../../lib/supabase';
import { BY_KEY } from './registry';
import { cleanAll, refreshConfig } from './config';
import type { Val, Values } from './config';

export const errMsg = (e: unknown): string => {
  if (e instanceof Error) return e.message;
  if (typeof e === 'object' && e !== null && 'message' in e) return String((e as { message: unknown }).message);
  return 'Something went wrong.';
};

/** Every setting row, as the maintainer sees it (public and private). */
export async function loadServerValues(): Promise<Values> {
  const { data, error } = await supabase.from('app_settings').select('key,value').limit(500);
  if (error) throw error;
  const raw: Record<string, unknown> = {};
  for (const r of (data ?? []) as { key: string; value: unknown }[]) raw[r.key] = r.value;
  return cleanAll(raw);
}

/** Values equal to the default remove their row. Everything else is saved. */
export async function saveChanges(changes: Record<string, Val>): Promise<void> {
  const up: { key: string; value: Val; is_public: boolean }[] = [];
  const del: string[] = [];
  for (const [k, v] of Object.entries(changes)) {
    const it = BY_KEY[k];
    if (!it) continue;
    if (v === it.d) del.push(k); else up.push({ key: k, value: v, is_public: true });
  }
  if (up.length) {
    const { error } = await supabase.from('app_settings').upsert(up, { onConflict: 'key' });
    if (error) throw error;
  }
  if (del.length) {
    const { error } = await supabase.from('app_settings').delete().in('key', del);
    if (error) throw error;
  }
  await refreshConfig();
}

export async function resetEverything(): Promise<void> {
  const { error } = await supabase.rpc('m_reset_all_settings');
  if (error) throw error;
  await refreshConfig();
}

export const toLocalInput = (iso: string): string => {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const d = new Date(t - new Date(t).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
};
export const fromLocalInput = (local: string): string => {
  if (!local) return '';
  const t = new Date(local).getTime();
  return Number.isFinite(t) ? new Date(t).toISOString() : '';
};
export const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—';
};
// yk-eof
