import { supabase } from '../../lib/supabase';
import { safeUrl } from './icons';

export interface FeedPost {
  id: string; title: string; body: string; kind: string; image: string; pinned: boolean; created_at: string;
  author: string; author_role: string; repost_from: string; source_url: string; comments_open: boolean;
  like_count: number; comment_count: number; share_count: number;
}
export interface FeedComment { id: string; name: string; body: string; is_staff: boolean; created_at: string }

export const PAGE = 8;
const COLS = 'id,title,body,kind,image,pinned,created_at,author,author_role,repost_from,source_url,comments_open,like_count,comment_count,share_count';

const get = (k: string): string => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const put = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* storage blocked: the page still works */ } };

/** A random id kept on this device. It is how a like is remembered. It holds no name and no email. */
export function visitorId(): string {
  let v = get('yk.vid');
  if (!/^[0-9a-f-]{36}$/.test(v)) {
    v = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16));
    put('yk.vid', v);
  }
  return v;
}

function readSet(k: string): Set<string> { try { const a: unknown = JSON.parse(get(k) || '[]'); return new Set(Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string').slice(0, 400) : []); } catch { return new Set(); } }
export const saved = { read: (): Set<string> => readSet('yk.saved'), write: (s: Set<string>): void => put('yk.saved', JSON.stringify([...s].slice(-400))) };
export const likedLocal = { read: (): Set<string> => readSet('yk.liked'), write: (s: Set<string>): void => put('yk.liked', JSON.stringify([...s].slice(-400))) };
export const commenter = { read: (): string => get('yk.cname'), write: (v: string): void => put('yk.cname', v.slice(0, 40)) };

function clean(r: FeedPost): FeedPost {
  return { ...r, image: safeUrl(r.image), source_url: safeUrl(r.source_url), author: r.author ?? '', author_role: r.author_role === 'client' ? 'client' : r.author_role === 'admin' ? 'admin' : 'owner', repost_from: r.repost_from ?? '', comments_open: r.comments_open !== false,
    like_count: r.like_count ?? 0, comment_count: r.comment_count ?? 0, share_count: r.share_count ?? 0 };
}

/** One page of posts, newest first, pinned ones on the first page only. `before` is the date of the last post already shown. */
export async function loadPage(before: string | null, kind: string, search = ''): Promise<{ posts: FeedPost[]; more: boolean } | null> {
  try {
    let q = supabase.from('site_posts').select(COLS).eq('published', true);
    if (kind !== 'all') q = q.eq('kind', kind);
    const w = search.trim().replace(/[^\p{L}\p{N} ]/gu, ' ').trim().slice(0, 40);
    if (w.length >= 2) q = q.or('title.ilike.%' + w + '%,body.ilike.%' + w + '%');
    q = before ? q.lt('created_at', before).eq('pinned', false) : q;
    q = (before ? q : q.order('pinned', { ascending: false })).order('created_at', { ascending: false }).limit(PAGE + 1);
    const { data, error } = await q;
    if (error) {
      // The new columns are not in the database yet: fall back to the plain post list so the page still works.
      const old = await supabase.from('site_posts').select('id,title,body,kind,image,pinned,created_at').eq('published', true).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(30);
      if (old.error) return null;
      const rows = ((old.data ?? []) as Partial<FeedPost>[]).map((r) => clean(r as FeedPost));
      return { posts: before ? [] : rows, more: false };
    }
    const rows = ((data ?? []) as FeedPost[]).map(clean);
    return { posts: rows.slice(0, PAGE), more: rows.length > PAGE };
  } catch { return null; }
}

export async function loadSaved(ids: string[]): Promise<FeedPost[]> {
  const ok = ids.filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(-40);
  if (ok.length === 0) return [];
  try { const { data, error } = await supabase.from('site_posts').select(COLS).in('id', ok).eq('published', true).order('created_at', { ascending: false }); return error ? [] : ((data ?? []) as FeedPost[]).map(clean); } catch { return []; }
}

export async function loadOne(id: string): Promise<FeedPost | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  try { const { data } = await supabase.from('site_posts').select(COLS).eq('id', id).eq('published', true).maybeSingle(); return data ? clean(data as FeedPost) : null; } catch { return null; }
}

export async function myLikes(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  try {
    const { data, error } = await supabase.rpc('site_my_likes', { p_visitor: visitorId(), p_posts: ids });
    if (error) return likedLocal.read();
    return new Set(((data ?? []) as string[]).filter((x) => typeof x === 'string'));
  } catch { return likedLocal.read(); }
}

export async function setLike(id: string, on: boolean): Promise<number | null> {
  const { data, error } = await supabase.rpc('site_post_like', { p_post: id, p_visitor: visitorId(), p_on: on });
  return error || typeof data !== 'number' ? null : data;
}
export async function countShare(id: string): Promise<number | null> {
  const { data, error } = await supabase.rpc('site_post_share', { p_post: id, p_visitor: visitorId() });
  return error || typeof data !== 'number' ? null : data;
}
export async function loadComments(id: string): Promise<FeedComment[]> {
  try {
    const { data, error } = await supabase.from('site_comments').select('id,name,body,is_staff,created_at').eq('post_id', id).eq('status', 'approved').order('created_at', { ascending: false }).limit(40);
    return error ? [] : ((data ?? []) as FeedComment[]);
  } catch { return []; }
}
export async function addComment(id: string, name: string, body: string): Promise<{ status: 'approved' | 'pending' } | { error: string }> {
  const { data, error } = await supabase.rpc('site_comment_add', { p_post: id, p_visitor: visitorId(), p_name: name, p_body: body });
  if (error) return { error: error.message.replace(/^.*?:\s*/, '') };
  const s = (data as { status?: string } | null)?.status;
  return { status: s === 'approved' ? 'approved' : 'pending' };
}

/** "now", "5m", "3h", "2d", then the date. */
export function ago(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return 'now';
  if (s < 3600) return Math.max(1, Math.round(s / 60)) + 'm';
  if (s < 86400) return Math.round(s / 3600) + 'h';
  if (s < 7 * 86400) return Math.round(s / 86400) + 'd';
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' });
}
export const day = (iso: string): string => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
export const full = (iso: string): string => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' }) : ''; };
export const count = (n: number): string => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.0', '') + 'K' : String(n));
// yk-eof
