import type { User } from '@supabase/supabase-js';

// The session ends 2 hours after sign-in. Nothing else signs the user out.
export const SESSION_MS = 2 * 60 * 60 * 1000;

export function sessionEnd(user: User | null): number | null {
  const started = user?.last_sign_in_at ? Date.parse(user.last_sign_in_at) : NaN;
  return Number.isFinite(started) ? started + SESSION_MS : null;
}

export function fmtLeft(ms: number): string {
  const m = Math.max(Math.ceil(ms / 60000), 0);
  if (m >= 60) return Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
  return m + ' min';
}
// yk-eof
