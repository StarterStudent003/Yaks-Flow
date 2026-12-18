import { useEffect, useMemo, useState } from 'react';
import { usePairs } from '../setup/pairs';
import { currenciesOfPairs, fmtCountdown } from './classify';
import { refreshNews, useNewsCache } from './feed';
import type { NewsEvent } from './feed';
import { useNewsSettings } from './store';

export interface NewsSummary { has: boolean; next: NewsEvent | null; countdown: string; todayHigh: number; fetchedAt: number }

const sameDay = (a: number, b: number): boolean => new Date(a).toDateString() === new Date(b).toDateString();

/** For the Overview: the next high-impact news (for your currencies when that rule is on) and today's count. */
export function useNewsSummary(): NewsSummary {
  const cache = useNewsCache();
  const st = useNewsSettings();
  const pairs = usePairs();
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => { void refreshNews(false); const t = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(t); }, []);
  return useMemo(() => {
    const mine = currenciesOfPairs(pairs);
    const ok = (e: NewsEvent): boolean => e.impact === 'high' && (!st.mine || mine.size === 0 || e.currency === 'ALL' || mine.has(e.currency));
    const next = cache.events.find((e) => e.at >= now - 60000 && ok(e)) ?? null;
    const todayHigh = cache.events.filter((e) => sameDay(e.at, now) && ok(e)).length;
    return { has: cache.events.length > 0, next, countdown: next ? (next.at <= now ? 'Now' : 'in ' + fmtCountdown(next.at - now)) : '', todayHigh, fetchedAt: cache.fetchedAt };
  }, [cache, st.mine, pairs, now]);
}
// yk-eof
