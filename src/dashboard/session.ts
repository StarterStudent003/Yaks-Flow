import type { User } from '@supabase/supabase-js';

// Two-factor sign-in is needed once per 24 hours. The session ends 24 hours after sign-in; nothing else signs the user out.
export const SESSION_MS = 24 * 60 * 60 * 1000;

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
