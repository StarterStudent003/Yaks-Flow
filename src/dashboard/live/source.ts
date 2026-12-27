import { useSyncExternalStore } from 'react';

export type LiveKind = 'yt-video' | 'yt-channel' | 'file';
export interface LiveSource { id: string; kind: LiveKind; ref: string; name: string; url: string; added: number; }
export type Parsed = { ok: true; kind: LiveKind; ref: string; label: string } | { ok: false; why: string };

const VID = /^[A-Za-z0-9_-]{11}$/;
const CHAN = /^UC[A-Za-z0-9_-]{22}$/;

/** Understands YouTube links (video, live, youtu.be, channel) and direct .mp4 / .webm links. Never guesses. */
export function parseSource(raw: string): Parsed {
  const t = (raw ?? '').trim();
  if (t === '') return { ok: false, why: 'Paste a link first.' };
  if (VID.test(t)) return { ok: true, kind: 'yt-video', ref: t, label: 'YouTube video' };
  if (CHAN.test(t)) return { ok: true, kind: 'yt-channel', ref: t, label: 'YouTube channel (live)' };
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); } catch { return { ok: false, why: 'That does not look like a link.' }; }
  if (u.protocol !== 'https:') return { ok: false, why: 'Only secure (https) links can be played.' };
  const h = u.hostname.replace(/^(www|m)\./, '').toLowerCase();
  const parts = u.pathname.split('/').filter((x) => x !== '');
  if (h === 'youtu.be') {
    const id = parts[0] ?? '';
    return VID.test(id) ? { ok: true, kind: 'yt-video', ref: id, label: 'YouTube video' } : { ok: false, why: 'That YouTube link has no video in it.' };
  }
  if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
    const v = u.searchParams.get('v');
    if (v && VID.test(v)) return { ok: true, kind: 'yt-video', ref: v, label: 'YouTube video' };
    if ((parts[0] === 'live' || parts[0] === 'embed' || parts[0] === 'shorts') && VID.test(parts[1] ?? '')) return { ok: true, kind: 'yt-video', ref: parts[1], label: 'YouTube video' };
    if (parts[0] === 'channel' && CHAN.test(parts[1] ?? '')) return { ok: true, kind: 'yt-channel', ref: parts[1], label: 'YouTube channel (live)' };
    const ch = u.searchParams.get('channel');
    if (parts[0] === 'embed' && parts[1] === 'live_stream' && ch && CHAN.test(ch)) return { ok: true, kind: 'yt-channel', ref: ch, label: 'YouTube channel (live)' };
    if (parts[0]?.startsWith('@') || parts[0] === 'c' || parts[0] === 'user') {
      return { ok: false, why: 'A channel name (@name) cannot be played directly. Open the live stream on YouTube, tap Share, copy that link and paste it here.' };
    }
    return { ok: false, why: 'That YouTube link is not a video or a live stream. Open the stream, tap Share, copy the link.' };
  }
  if (/\.(mp4|webm)$/i.test(u.pathname)) return { ok: true, kind: 'file', ref: u.toString(), label: 'Video file' };
  return { ok: false, why: 'Only YouTube links and direct .mp4 or .webm video links can be played here.' };
}

export function embedUrl(s: Pick<LiveSource, 'kind' | 'ref'>): string {
  if (s.kind === 'yt-video') return 'https://www.youtube-nocookie.com/embed/' + s.ref + '?autoplay=1&playsinline=1&rel=0&modestbranding=1';
  if (s.kind === 'yt-channel') return 'https://www.youtube-nocookie.com/embed/live_stream?channel=' + s.ref + '&autoplay=1&playsinline=1&rel=0&modestbranding=1';
  return s.ref;
}
/** The website that hosts the small player page. The app itself runs from another address, which YouTube refuses to play inside (error 153). */
export const LIVE_HOST = 'https://yaks-trading-flow.web.app';
/** The address of the player page, which holds the YouTube player and tells the app how it is doing. Null for plain video files. */
export function playerUrl(s: Pick<LiveSource, 'kind' | 'ref'>, native: boolean): string | null {
  if (s.kind === 'file') return null;
  return (native ? LIVE_HOST : '') + '/live-player.html?' + (s.kind === 'yt-channel' ? 'channel=' : 'v=') + encodeURIComponent(s.ref);
}
export function watchUrl(s: Pick<LiveSource, 'kind' | 'ref'>): string {
  if (s.kind === 'yt-video') return 'https://www.youtube.com/watch?v=' + s.ref;
  if (s.kind === 'yt-channel') return 'https://www.youtube.com/channel/' + s.ref + '/live';
  return s.ref;
}

// ---- saved sources (on this device only)
const KEY = 'yk.live.v1';
let cache: LiveSource[] | null = null;
const subs = new Set<() => void>();
function load(): LiveSource[] {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    cache = Array.isArray(raw) ? (raw as LiveSource[]).filter((x) => x && typeof x.id === 'string' && typeof x.ref === 'string' && (x.kind === 'yt-video' || x.kind === 'yt-channel' || x.kind === 'file')) : [];
  } catch { cache = []; }
  return cache;
}
function save(next: LiveSource[]): void {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: still works until reload */ }
  subs.forEach((f) => f());
}
export function addSource(p: Extract<Parsed, { ok: true }>, name: string, url: string): LiveSource {
  const cur = load();
  const dup = cur.find((x) => x.kind === p.kind && x.ref === p.ref);
  if (dup) return dup;
  const s: LiveSource = { id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: p.kind, ref: p.ref, name: name.trim() !== '' ? name.trim().slice(0, 40) : p.label, url: url.slice(0, 300), added: Date.now() };
  save([s, ...cur].slice(0, 30));
  return s;
}
export function removeSource(id: string): void { save(load().filter((x) => x.id !== id)); }
export function useSources(): LiveSource[] {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, load, load);
}
// yk-eof
