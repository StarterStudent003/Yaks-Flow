import { useSyncExternalStore } from 'react';
import type { LiveSource } from './source';

/**
 * Official news channels. Each one plays whatever that channel is broadcasting live on YouTube right now.
 * The app cannot see whether a channel is live at this moment. If it is not, YouTube says so on the player.
 */
export const PRESETS: { ref: string; name: string; note: string }[] = [
  { ref: 'UCIALMKvObZNtJ6AmdCLP7Lg', name: 'Bloomberg TV', note: 'Markets and business' },
  { ref: 'UCrp_UI8XtuYfpiqluWLD7Lw', name: 'CNBC Television', note: 'US markets' },
  { ref: 'UCEAZeUIeJs0IjQiqTCdVSIg', name: 'Yahoo Finance', note: 'Markets and economy' },
  { ref: 'UCoMdktPbSTixAyNGwb-UYkQ', name: 'Sky News', note: 'World news' },
  { ref: 'UCNye-wNBqNL5ZzHSJj3l8Bg', name: 'Al Jazeera English', note: 'World news' },
  { ref: 'UCknLrEdhRCp1aegoMqRaCZg', name: 'DW News', note: 'World news' },
  { ref: 'UCdTyuXgmJkG_O8_75eqej-w', name: 'France 24', note: 'World news' },
  { ref: 'UCeY0bbntWzzVIaj2z3QigXg', name: 'NBC News', note: 'US news' },
];

export const asSource = (p: { ref: string; name: string }): LiveSource => ({ id: 'p-' + p.ref, kind: 'yt-channel', ref: p.ref, name: p.name, url: '', added: 0 });

// the channel you start with the big "Watch live now" button (kept on this phone)
const KEY = 'yk.live.fav.v1';
const subs = new Set<() => void>();
let fav: string | null = null;
function read(): string {
  if (fav !== null) return fav;
  let v = '';
  try { v = localStorage.getItem(KEY) ?? ''; } catch { /* ignore */ }
  fav = PRESETS.some((p) => p.ref === v) ? v : PRESETS[0].ref;
  return fav;
}
export const getFavourite = (): string => read();
export function setFavourite(ref: string): void {
  fav = ref;
  try { localStorage.setItem(KEY, ref); } catch { /* ignore */ }
  subs.forEach((f) => f());
}
export function useFavourite(): string {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, read, read);
}
// yk-eof
