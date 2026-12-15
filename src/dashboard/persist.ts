import { useSyncExternalStore } from 'react';

export interface Persisted<T> {
  get: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  use: () => T;
}

/**
 * A small on-device store. It saves to localStorage on every change, keeps a copy of
 * data it cannot read (never destroys it), and follows changes made in other tabs.
 */
export function createPersisted<T>(key: string, fallback: () => T, parse: (raw: unknown) => T | null): Persisted<T> {
  const read = (): T => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
      if (!raw) return fallback();
      const p = parse(JSON.parse(raw));
      if (p === null) throw new Error('shape');
      return p;
    } catch {
      try { if (raw) localStorage.setItem(key + '.unreadable', raw); } catch { /* ignore */ }
      return fallback();
    }
  };

  let state: T = read();
  const listeners = new Set<() => void>();
  const subscribe = (fn: () => void): (() => void) => {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  };
  const get = (): T => state;
  const set = (next: T | ((prev: T) => T)): void => {
    state = typeof next === 'function' ? (next as (prev: T) => T)(state) : next;
    try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* storage full or blocked */ }
    listeners.forEach((l) => l());
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key === key) { state = read(); listeners.forEach((l) => l()); }
    });
  }
  return { get, set, use: () => useSyncExternalStore(subscribe, get, get) };
}
// yk-eof
