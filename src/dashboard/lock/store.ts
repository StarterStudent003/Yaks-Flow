import { useSyncExternalStore } from 'react';
import { createPersisted } from '../persist';
import { ITER, derive, newSalt, same, weak } from './crypto';

export type After = 'now' | '1m' | '5m' | '15m';
export const AFTER_LABEL: Record<After, string> = { now: 'Right away', '1m': 'After 1 minute', '5m': 'After 5 minutes', '15m': 'After 15 minutes' };
/** "Right away" waits 3 seconds so a system pop-up (permission, share sheet) does not lock you out. */
export const AWAY_MS: Record<After, number> = { now: 3000, '1m': 60000, '5m': 300000, '15m': 900000 };

interface LockData { v: 1; on: boolean; uid: string; len: 4 | 6; salt: string; hash: string; iter: number; after: After; fails: number; until: number; bio: boolean }
const FRESH = (): LockData => ({ v: 1, on: false, uid: '', len: 6, salt: '', hash: '', iter: ITER, after: 'now', fails: 0, until: 0, bio: false });
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

export const lock = createPersisted<LockData>('yk.lock.v1', FRESH, (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const after = (['now', '1m', '5m', '15m'] as const).find((a) => a === r.after) ?? 'now';
  const on = r.on === true && typeof r.hash === 'string' && r.hash.length > 20 && typeof r.salt === 'string' && typeof r.uid === 'string' && r.uid.length > 0;
  if (!on) return FRESH();
  return { v: 1, on: true, uid: r.uid as string, len: r.len === 4 ? 4 : 6, salt: r.salt as string, hash: r.hash as string, iter: Math.min(Math.max(num(r.iter), 50000), 1000000) || ITER, after, fails: num(r.fails), until: num(r.until), bio: r.bio === true };
});
export const useLockData = lock.use;

// Whether the screen is locked right now. Starts locked whenever a passcode exists, so a cold start always asks.
let locked = lock.get().on;
let hiddenAt = 0;
const subs = new Set<() => void>();
const setLocked = (v: boolean): void => { if (locked !== v) { locked = v; subs.forEach((f) => f()); } };
export const useLocked = (): boolean => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => locked, () => locked);

export function lockNow(): void { if (lock.get().on) setLocked(true); }
export function noteHidden(): void { hiddenAt = Date.now(); }
export function noteVisible(): void {
  const d = lock.get();
  if (!d.on || hiddenAt === 0) return;
  const away = Date.now() - hiddenAt;
  hiddenAt = 0;
  if (away >= AWAY_MS[d.after]) setLocked(true);
}
export function wipeLock(): void { lock.set(FRESH()); setLocked(false); }

/** Wrong tries cost more and more time. Ten wrong tries remove the passcode and sign out, so the full sign-in (with two-step) is needed. */
function waitFor(fails: number): number { return fails >= 7 ? 600000 : fails >= 5 ? 120000 : fails >= 3 ? 30000 : 0; }
export const MAX_FAILS = 10;

export type Check = { ok: true } | { ok: false; wait: number; left: number; wiped: boolean };

async function matches(code: string, d: LockData): Promise<boolean> {
  try { return same(await derive(code, d.uid, d.salt, d.iter), d.hash); } catch { return false; }
}

/** Checks a passcode. The failed try is written down BEFORE checking, so closing the app mid-check cannot skip the count. */
export async function check(code: string): Promise<Check> {
  const d = lock.get();
  if (!d.on) return { ok: true };
  const now = Date.now();
  if (now < d.until) return { ok: false, wait: d.until - now, left: MAX_FAILS - d.fails, wiped: false };
  const fails = d.fails + 1;
  lock.set((x) => ({ ...x, fails }));
  if (await matches(code, d)) { lock.set((x) => ({ ...x, fails: 0, until: 0 })); setLocked(false); return { ok: true }; }
  if (fails >= MAX_FAILS) return { ok: false, wait: 0, left: 0, wiped: true };
  const wait = waitFor(fails);
  lock.set((x) => ({ ...x, until: wait ? Date.now() + wait : 0 }));
  return { ok: false, wait, left: MAX_FAILS - fails, wiped: false };
}

export type Result = { ok: true } | { ok: false; error: string };

export async function setPasscode(uid: string, code: string, again: string, len: 4 | 6, after: After): Promise<Result> {
  if (!uid) return { ok: false, error: 'Sign in again first.' };
  if (!new RegExp('^\\d{' + len + '}$').test(code)) return { ok: false, error: 'Use exactly ' + len + ' digits.' };
  if (code !== again) return { ok: false, error: 'The two codes do not match.' };
  if (weak(code)) return { ok: false, error: 'That code is too easy to guess. Avoid repeats like 1111 and runs like 1234.' };
  try {
    const salt = newSalt();
    const hash = await derive(code, uid, salt, ITER);
    lock.set({ v: 1, on: true, uid, len, salt, hash, iter: ITER, after, fails: 0, until: 0, bio: lock.get().on && lock.get().uid === uid ? lock.get().bio : false });
    setLocked(false);
    return { ok: true };
  } catch { return { ok: false, error: 'This device could not make the passcode. Try again.' }; }
}

/** Changing or removing the passcode needs the current one. */
export async function requireCurrent(code: string): Promise<Result> {
  const r = await check(code);
  if (r.ok) return { ok: true };
  return { ok: false, error: r.wiped ? 'Too many wrong tries. The passcode was removed. Sign in again.' : r.wait > 0 ? 'Too many wrong tries. Wait ' + Math.ceil(r.wait / 1000) + ' seconds.' : 'That is not your current passcode. ' + r.left + ' tries left.' };
}
/** Fingerprint only opens the screen lock on a session that is already signed in. It never replaces the sign-in or the two-step code. */
export function setBio(on: boolean): void { lock.set((x) => (x.on ? { ...x, bio: on } : x)); }
/** Called only after Android confirmed the fingerprint. The passcode try counter is left alone. */
export function unlockByBio(): void { if (lock.get().on && lock.get().bio) setLocked(false); }
export function setAfter(after: After): void { lock.set((x) => (x.on ? { ...x, after } : x)); }
// yk-eof
