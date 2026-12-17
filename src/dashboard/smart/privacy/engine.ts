import { useSyncExternalStore } from 'react';

export type Layer = 'manual' | 'flip' | 'shake' | 'idle';
export interface PrivacyState { manual: boolean; flip: boolean; shake: boolean; idle: boolean; active: boolean; last: string }

const make = (s: Omit<PrivacyState, 'active'>): PrivacyState => ({ ...s, active: s.manual || s.flip || s.shake || s.idle });
let state: PrivacyState = make({ manual: false, flip: false, shake: false, idle: false, last: '' });
const subs = new Set<() => void>();
const set = (patch: Partial<Omit<PrivacyState, 'active'>>): void => {
  const next = make({ ...state, ...patch });
  if (next.manual === state.manual && next.flip === state.flip && next.shake === state.shake && next.idle === state.idle) return;
  state = next;
  subs.forEach((f) => f());
};
const subscribe = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };

export const getPrivacy = (): PrivacyState => state;
export const usePrivacy = (): PrivacyState => useSyncExternalStore(subscribe, getPrivacy, getPrivacy);

const stamp = (what: string): string => what + ' at ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
export function engage(layer: Layer): void {
  if (state[layer]) return;
  set({ [layer]: true, last: stamp(layer === 'manual' ? 'Turned on by you' : layer === 'flip' ? 'Phone turned face-down' : layer === 'shake' ? 'Shake detected' : 'Idle timeout') });
}
export function release(layer: Layer): void { if (state[layer]) set({ [layer]: false }); }
/** The reveal button: clears every layer. This is a convenience, not a login. */
export function revealAll(): void { set({ manual: false, flip: false, shake: false, idle: false }); }
// yk-eof
