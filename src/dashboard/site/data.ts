import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { safeUrl } from './icons';
import type { SocialId } from './icons';

export interface Trader { name: string; role: string; bio: string; photo: string; links: Partial<Record<SocialId, string>> }
export interface SiteConfig {
  brand: string; tagline: string; heroImage: string; about: string; email: string;
  traders: Trader[]; socials: Partial<Record<SocialId, string>>;
}
export interface Post { id: string; title: string; body: string; kind: string; image: string; pinned: boolean; created_at: string }

export const DEFAULT_CONFIG: SiteConfig = {
  brand: 'Yalerimafx',
  tagline: 'Trade with discipline. Learn with people who trade.',
  heroImage: '',
  about: 'We are a group of independent forex traders who share market analysis, trade reviews and lessons with our community. Registered clients get a private dashboard with their setups, news alarms, journal and group chat.',
  email: '',
  traders: [
    { name: 'Yalerimafx', role: 'Trader', bio: 'Member of the trading group.', photo: '', links: {} },
    { name: 'Almizaweefx', role: 'Trader', bio: 'Member of the trading group.', photo: '', links: {} },
    { name: 'PrinceAdamfx', role: 'Trader', bio: 'Member of the trading group.', photo: '', links: {} },
    { name: 'Dr Muhammad Kasad3fx', role: 'Trader', bio: 'Member of the trading group.', photo: '', links: {} },
  ],
  socials: {},
};

const cut = (v: unknown, n: number): string => (typeof v === 'string' ? v.trim().slice(0, n) : '');
function links(v: unknown): Partial<Record<SocialId, string>> {
  const out: Partial<Record<SocialId, string>> = {};
  if (typeof v !== 'object' || v === null) return out;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) { const u = safeUrl(x); if (u) out[k as SocialId] = u; }
  return out;
}
/** Reads what the maintainers saved. Anything unexpected falls back to the defaults. */
export function cleanConfig(raw: unknown): SiteConfig {
  const d = DEFAULT_CONFIG;
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  const tr = Array.isArray(r.traders) ? r.traders.slice(0, 12).filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null).map((x) => ({
    name: cut(x.name, 60), role: cut(x.role, 60) || 'Trader', bio: cut(x.bio, 400), photo: safeUrl(x.photo), links: links(x.links),
  })).filter((t) => t.name !== '') : [];
  return {
    brand: cut(r.brand, 40) || d.brand, tagline: cut(r.tagline, 140) || d.tagline, heroImage: safeUrl(r.heroImage), about: cut(r.about, 900) || d.about,
    email: /^[^\s@]{1,64}@[^\s@]{1,200}$/.test(cut(r.email, 120)) ? cut(r.email, 120) : '', traders: tr.length ? tr : d.traders, socials: links(r.socials),
  };
}

const KEY = 'yk.site.cfg.v1';
function cached(): SiteConfig {
  try { const s = localStorage.getItem(KEY); if (s) return cleanConfig(JSON.parse(s)); } catch { /* none */ }
  return DEFAULT_CONFIG;
}
export function useSiteConfig(): SiteConfig {
  const [cfg, setCfg] = useState<SiteConfig>(cached);
  useEffect(() => {
    let on = true;
    void (async () => {
      try {
        const { data, error } = await supabase.from('site_config').select('value').eq('key', 'site').maybeSingle();
        if (error || !data || !on) return;
        const c = cleanConfig((data as { value: unknown }).value);
        setCfg(c);
        try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* full */ }
      } catch { /* offline: keep what we have */ }
    })();
    return () => { on = false; };
  }, []);
  return cfg;
}

export function usePosts(): { posts: Post[]; state: 'loading' | 'ok' | 'error' } {
  const [s, set] = useState<{ posts: Post[]; state: 'loading' | 'ok' | 'error' }>({ posts: [], state: 'loading' });
  useEffect(() => {
    let on = true;
    void (async () => {
      try {
        const { data, error } = await supabase.from('site_posts').select('id,title,body,kind,image,pinned,created_at').eq('published', true).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(12);
        if (!on) return;
        if (error) { set({ posts: [], state: 'error' }); return; }
        const posts = ((data ?? []) as Post[]).map((p) => ({ ...p, image: safeUrl(p.image) }));
        set({ posts, state: 'ok' });
      } catch { if (on) set({ posts: [], state: 'error' }); }
    })();
    return () => { on = false; };
  }, []);
  return s;
}
// yk-eof
