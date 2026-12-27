import { useSyncExternalStore } from 'react';
import type { LiveSource } from './source';

export type PlayerMode = 'mini' | 'big';
interface State { current: LiveSource | null; mode: PlayerMode; nonce: number; }
let state: State = { current: null, mode: 'big', nonce: 0 };
const subs = new Set<() => void>();
const set = (n: State): void => { state = n; subs.forEach((f) => f()); };

/** The player lives above every page, so the video keeps playing while you move around the app. */
export const player = {
  play(s: LiveSource): void { set({ current: s, mode: state.current ? state.mode : 'big', nonce: state.nonce + 1 }); },
  mode(m: PlayerMode): void { set({ ...state, mode: m }); },
  reload(): void { set({ ...state, nonce: state.nonce + 1 }); },
  close(): void { set({ ...state, current: null }); },
};
export function usePlayer(): State {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);
}
// yk-eof
