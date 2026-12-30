import { supabase } from '../../lib/supabase';

export type Place = 'website' | 'client' | 'admin';
export type Format = 'banner' | 'card' | 'popup' | 'hero';
export interface Ad { id: string; title: string; body: string; image: string; cta_label: string; cta_url: string; format: Format; places: string[]; weight: number; sponsor: string }
export interface AdRow extends Ad { active: boolean; starts_at: string | null; ends_at: string | null; views: number; clicks: number; created_at: string }

export const PLACES: [Place, string][] = [['website', 'The website'], ['client', 'Client dashboard'], ['admin', 'Administrator dashboard']];
export const FORMATS: [Format, string, string][] = [
  ['banner', 'Banner', 'A slim strip. Good for one line and a button.'],
  ['card', 'Card', 'A picture card inside the page content.'],
  ['hero', 'Hero', 'A large wide picture with big text. The most powerful.'],
  ['popup', 'Pop-up', 'A window that opens once per visit after a few seconds.'],
];
const COLS = 'id,title,body,image,cta_label,cta_url,format,places,weight,sponsor';
const mem: Record<string, { at: number; ads: Ad[] }> = {};

/** Only https links and links inside this site are ever opened. */
export function safeHref(u: string): string {
  const s = u.trim();
  if (/^https:\/\/[^\s]+$/i.test(s)) return s;
  if (/^\/[a-z0-9/_#?=&.-]*$/i.test(s)) return s;
  return '';
}

/** The live ads for one place. Ads that are paused, not started or finished are hidden by the database itself. */
export async function loadAds(place: Place): Promise<Ad[]> {
  const hit = mem[place];
  if (hit && Date.now() - hit.at < 60000) return hit.ads;
  try {
    const { data, error } = await supabase.from('site_ads').select(COLS).contains('places', [place]).limit(40);
    if (error) return [];
    const ads = ((data ?? []) as Ad[]).filter((a) => a && typeof a.id === 'string');
    mem[place] = { at: Date.now(), ads };
    return ads;
  } catch { return []; }
}

/** Picks one ad, favouring the ones with a higher weight. */
export function pick(list: Ad[], skip: string[] = []): Ad | null {
  const pool = list.filter((a) => !skip.includes(a.id));
  const sum = pool.reduce((n, a) => n + Math.max(1, a.weight), 0);
  if (pool.length === 0) return null;
  let r = Math.random() * sum;
  for (const a of pool) { r -= Math.max(1, a.weight); if (r <= 0) return a; }
  return pool[pool.length - 1];
}

function vid(): string {
  try {
    let v = sessionStorage.getItem('yk.ad.vid');
    if (!v || v.length < 8) { v = (crypto.randomUUID?.() ?? String(Math.random()).slice(2) + Date.now()).replace(/[^a-z0-9-]/gi, '').slice(0, 40); sessionStorage.setItem('yk.ad.vid', v); }
    return v;
  } catch { return 'anon-' + Math.random().toString(36).slice(2, 12); }
}
/** Counts a view or a click. A failure is ignored: an ad must never break a page. */
export function track(id: string, kind: 'view' | 'click'): void {
  try { void supabase.rpc('ad_track', { p_id: id, p_kind: kind, p_visitor: vid() }).then(() => undefined, () => undefined); } catch { /* ignore */ }
}
export const dismissed = {
  has: (id: string): boolean => { try { return sessionStorage.getItem('yk.ad.x.' + id) === '1'; } catch { return false; } },
  add: (id: string): void => { try { sessionStorage.setItem('yk.ad.x.' + id, '1'); } catch { /* ignore */ } },
};
// yk-eof
