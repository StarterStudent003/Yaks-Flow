/** Everything the maintainers can change about the website, apart from brand, traders, socials and posts. */
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { keep } from './consent';
import { LEGAL_KINDS, legalDoc } from './legal';
import type { LegalDoc, LegalKind } from './legal';

export const PARTS = [['today', 'Greeting and market sessions'], ['live', 'Live prices'], ['team', 'Sliding team'], ['facts', 'Counters and three steps'], ['cards', 'Word of the day, tips and lot size'], ['faq', 'Common questions'], ['explore', 'Page links'], ['whatsapp', 'Floating WhatsApp button']] as const;
export const PAGES = [['traders', 'Traders'], ['markets', 'Markets'], ['learn', 'Learn'], ['tools', 'Tools'], ['news', 'Live TV'], ['updates', 'Updates'], ['contact', 'Contact']] as const;
export const FONTS = ['Playfair Display', 'Cinzel', 'Georgia', 'Manrope'] as const;

export interface Sections { parts: Record<string, boolean>; pages: Record<string, boolean>; why: string[]; photos: string[]; waNumber: string; waHide: number; waText: string; heroSecs: number; teamLine: string; cta: string; footLine: string; tips: string; faq: string; rules: string }
export interface Look { accent: string; scale: number; font: string; motion: boolean; css: string }
export interface Cookies { on: boolean; title: string; text: string; accept: string; reject: string; version: number; record: boolean }
export interface Legal extends LegalDoc { updated: string }
export interface Managed { sections: Sections; look: Look; cookies: Cookies; legal: Partial<Record<LegalKind, Legal>> }

export const DEFAULT_SECTIONS: Sections = {
  parts: {}, pages: {},
  why: ['Learning the market the right way.', 'Trading with discipline and managed risk.', 'Growing together as one team.'],
  photos: ['', '', ''], waNumber: '2347074383791', waHide: 15, waText: 'Hello, I found you on your website.', heroSecs: 6, teamLine: 'We are a team', cta: 'Ready to learn with us?', footLine: 'We are a team of forex traders.', tips: '', faq: '', rules: '',
};
export const DEFAULT_LOOK: Look = { accent: '#C9A24B', scale: 1, font: 'Playfair Display', motion: true, css: '' };
export const DEFAULT_COOKIES: Cookies = {
  on: true, title: 'Cookies and storage', accept: 'Accept', reject: 'Reject', version: 1, record: true,
  text: 'We can save your choices on this device, such as saved coins, lesson progress and your trading notes. We also record whether you accept or reject, with a random number that does not name you. If you reject, the website still works but does not remember those choices.',
};

const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown, n: number, d = ''): string => (typeof v === 'string' && v.trim() ? v.slice(0, n) : d);
const flags = (v: unknown): Record<string, boolean> => Object.fromEntries(Object.entries(obj(v)).map(([k, x]) => [k, x !== false]));
const web = (v: unknown): string => (typeof v === 'string' && /^https:\/\//.test(v) ? v.slice(0, 600) : '');

export function cleanSections(raw: unknown): Sections {
  const r = obj(raw); const d = DEFAULT_SECTIONS;
  const why = Array.isArray(r.why) ? r.why : []; const photos = Array.isArray(r.photos) ? r.photos : [];
  return {
    parts: flags(r.parts), pages: flags(r.pages),
    why: d.why.map((x, i) => str(why[i], 120, x)), photos: d.photos.map((_, i) => web(photos[i])),
    waNumber: waDigits(r.waNumber) || d.waNumber, waHide: Number(r.waHide) >= 0 && Number(r.waHide) <= 120 ? Math.round(Number(r.waHide)) : d.waHide,
    waText: typeof r.waText === 'string' ? r.waText.trim().slice(0, 200) : d.waText, heroSecs: Number(r.heroSecs) >= 3 && Number(r.heroSecs) <= 20 ? Math.round(Number(r.heroSecs)) : d.heroSecs,
    teamLine: str(r.teamLine, 60, d.teamLine), cta: str(r.cta, 80, d.cta), footLine: str(r.footLine, 160, d.footLine),
    tips: str(r.tips, 1500), faq: str(r.faq, 6000), rules: str(r.rules, 3000),
  };
}
/** Digits only. A Nigerian number written 07074383791 becomes 2347074383791. Returns '' when it cannot be a phone number. */
export function waDigits(v: unknown): string {
  let d = typeof v === 'string' ? v.replace(/\D/g, '') : '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = '234' + d.slice(1);
  return d.length >= 10 && d.length <= 15 ? d : '';
}
/** The address the WhatsApp buttons open. */
export function waLink(s: Sections): string { return 'https://wa.me/' + (s.waNumber || DEFAULT_SECTIONS.waNumber) + (s.waText ? '?text=' + encodeURIComponent(s.waText) : ''); }
/** Removes anything that could load another stylesheet or close the style element. */
export const safeCss = (s: string): string => s.replace(/@import[^;]*;?/gi, '').replace(/<\//g, '');
export function cleanLook(raw: unknown): Look {
  const r = obj(raw); const n = Number(r.scale);
  return {
    accent: typeof r.accent === 'string' && /^#[0-9a-f]{6}$/i.test(r.accent) ? r.accent : DEFAULT_LOOK.accent,
    scale: n >= 0.9 && n <= 1.25 ? n : 1,
    font: (FONTS as readonly string[]).indexOf(String(r.font)) >= 0 ? String(r.font) : DEFAULT_LOOK.font,
    motion: r.motion !== false, css: safeCss(str(r.css, 8000)),
  };
}
export function cleanCookies(raw: unknown): Cookies {
  const r = obj(raw); const d = DEFAULT_COOKIES; const v = Math.floor(Number(r.version));
  return { on: r.on !== false, record: r.record !== false, title: str(r.title, 80, d.title), text: str(r.text, 600, d.text), accept: str(r.accept, 30, d.accept), reject: str(r.reject, 30, d.reject), version: v >= 1 && v <= 100000 ? v : 1 };
}
export function cleanLegal(raw: unknown): Legal | null {
  const r = obj(raw);
  const sections = (Array.isArray(r.sections) ? r.sections : []).slice(0, 30).map((x) => { const s = obj(x); return { h: str(s.h, 120), p: (Array.isArray(s.p) ? s.p : []).map((t) => str(t, 3000)).filter(Boolean) }; }).filter((s) => s.h);
  const title = str(r.title, 80);
  return title && sections.length ? { title, intro: str(r.intro, 600), sections, updated: str(r.updated, 40) } : null;
}
/** Lines written as "question | answer". */
export const pairs = (s: string): [string, string][] => s.split('\n').map((l) => l.split('|')).filter((p) => p.length > 1 && p[0].trim() && p.slice(1).join('|').trim()).map((p) => [p[0].trim(), p.slice(1).join('|').trim()]);
export const lines = (s: string): string[] => s.split('\n').map((l) => l.trim()).filter(Boolean);

export const KEYS = ['sections', 'look', 'cookies', ...LEGAL_KINDS.map((k) => 'legal.' + k)];
export function toManaged(rows: { key: string; value: unknown }[]): Managed {
  const get = (k: string): unknown => rows.find((x) => x.key === k)?.value;
  const legal: Partial<Record<LegalKind, Legal>> = {};
  LEGAL_KINDS.forEach((k) => { const d = cleanLegal(get('legal.' + k)); if (d) legal[k] = d; });
  return { sections: cleanSections(get('sections')), look: cleanLook(get('look')), cookies: cleanCookies(get('cookies')), legal };
}

const CACHE = 'yk.site.manage.v1';
let memory: Managed | null = null;
function cached(): Managed {
  if (memory) return memory;
  try { const s = localStorage.getItem(CACHE); if (s) return toManaged(JSON.parse(s) as { key: string; value: unknown }[]); } catch { /* none */ }
  return toManaged([]);
}
/** ready turns true once the saved settings have been checked, so the banner never asks with old wording. */
export function useManaged(): Managed & { ready: boolean } {
  const [m, set] = useState<Managed>(cached);
  const [ready, setReady] = useState(memory !== null);
  useEffect(() => {
    let on = true;
    void (async () => {
      try {
        const { data, error } = await supabase.from('site_config').select('key,value').in('key', KEYS);
        if (!error && data) {
          memory = toManaged(data as { key: string; value: unknown }[]);
          keep(CACHE, JSON.stringify(data));
          if (on) set(memory);
        }
      } catch { /* offline: keep what we have */ }
      if (on) setReady(true);
    })();
    return () => { on = false; };
  }, []);
  return { ...m, ready };
}
export const legalFor = (m: Managed, kind: LegalKind, brand: string, email: string): LegalDoc & { updated?: string } => m.legal[kind] ?? legalDoc(kind, brand, email);
// yk-eof
