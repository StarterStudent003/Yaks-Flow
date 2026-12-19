import { supabase } from '../../lib/supabase';
import { clean } from './indicators';
import type { Candles } from './indicators';
import type { RawData } from './analyse';

export type FeedFail = 'not-deployed' | 'not-allowed' | 'no-data' | 'offline' | 'blocked';
export class FeedError extends Error {
  constructor(public code: FeedFail, public detail = '') { super(code); }
}

async function one(tf: string): Promise<Candles & { source: string }> {
  const { data, error } = await supabase.functions.invoke('gold-candles', { body: { tf } });
  if (error) {
    let status = 0;
    let said = '';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.status === 'number') { status = ctx.status; const j = (await ctx.clone().json()) as { error?: string; msg?: string; message?: string }; said = j.error ?? j.msg ?? j.message ?? ''; }
    } catch { /* no readable body */ }
    const detail = 'Status ' + (status || 'none') + (said ? ', ' + said : '') + (status === 0 ? ', ' + String((error as Error).message ?? '').slice(0, 80) : '');
    if (status === 404) throw new FeedError('not-deployed', detail);
    if (status === 401) throw new FeedError('blocked', detail);
    if (status === 403) throw new FeedError('not-allowed', detail);
    if (status === 502) throw new FeedError('no-data', detail);
    throw new FeedError(status === 0 ? 'blocked' : 'offline', detail);
  }
  const d = data as Partial<Candles & { source: string }> | null;
  if (!d || !Array.isArray(d.t) || !Array.isArray(d.o) || !Array.isArray(d.h) || !Array.isArray(d.l) || !Array.isArray(d.c)) throw new FeedError('no-data');
  const c = clean({ t: d.t as number[], o: d.o as number[], h: d.h as number[], l: d.l as number[], c: d.c as number[] });
  if (c.t.length < 20) throw new FeedError('no-data');
  return { ...c, source: typeof d.source === 'string' ? d.source : '' };
}

/** Downloads the five real series. They are fetched one after another to stay inside free limits. */
export async function loadGold(progress: (s: string) => void): Promise<{ raw: RawData; source: string }> {
  const order = ['1h', '30m', '15m', '5m', '1m'] as const;
  const got: Record<string, Candles> = {};
  let source = '';
  for (const tf of order) {
    progress('Getting the ' + tf + ' chart...');
    const r = await one(tf);
    got[tf] = r; source = r.source;
  }
  return { raw: { m1: got['1m'], m5: got['5m'], m15: got['15m'], m30: got['30m'], h1: got['1h'] }, source };
}
// yk-eof
