import { supabase } from '../../lib/supabase';

export type Choice = 'accepted' | 'rejected';
export interface Consent { choice: Choice; v: number; id: string }
const KEY = 'yk.consent.v1';

export function readConsent(): Consent | null {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Consent | null;
    return c && (c.choice === 'accepted' || c.choice === 'rejected') && typeof c.v === 'number' && typeof c.id === 'string' ? c : null;
  } catch { return null; }
}

/** Optional storage: written only after the visitor has accepted. */
export function keep(key: string, value: string): void {
  try { if (readConsent()?.choice === 'accepted') localStorage.setItem(key, value); } catch { /* full or blocked */ }
}

function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
}

export function decide(choice: Choice, version: number, record: boolean): void {
  const id = readConsent()?.id ?? newId();
  try {
    if (choice === 'rejected') Object.keys(localStorage).filter((k) => k.indexOf('yk.site.') === 0).forEach((k) => localStorage.removeItem(k));
    localStorage.setItem(KEY, JSON.stringify({ choice, v: version, id }));
  } catch { /* blocked */ }
  if (record) void (async () => { try { await supabase.rpc('site_consent_set', { p_visitor: id, p_choice: choice, p_version: version }); } catch { /* offline or table not set up */ } })();
}
// yk-eof
