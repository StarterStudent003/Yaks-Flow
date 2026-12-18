import { inQuiet, minutesOfDay } from '../smart/notifications/plan';
import type { PlanItem } from '../smart/notifications/plan';
import { IMPACT_LABEL, fmtOffset } from './classify';
import type { NewsEvent } from './feed';
import { PATTERNS } from './store';
import type { NewsSettings } from './store';

/** Should this news ring? A tap on the bell beats the rules; the master switch beats everything. */
export function wantsAlarm(e: NewsEvent, st: NewsSettings, mine: Set<string>): boolean {
  if (!st.alarms || e.impact === 'holiday') return false;
  const ov = st.overrides[e.id];
  if (ov !== undefined) return ov;
  if (!st[e.impact]) return false;
  if (st.mine && mine.size > 0 && e.currency !== 'ALL' && !mine.has(e.currency)) return false;
  return true;
}

const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 40000; };

export interface QuietRule { on: boolean; from: string; to: string }

/** Every alarm that should exist right now: the next 4 days, nearest first, never more than 350. */
export function buildNewsPlan(events: NewsEvent[], st: NewsSettings, mine: Set<string>, quiet: QuietRule, now: number): PlanItem[] {
  const out: PlanItem[] = [];
  const offs = PATTERNS[st.pattern].offsets;
  const used = new Set<number>();
  for (const e of events) {
    if (e.at < now || e.at > now + 4 * 86400000 || !wantsAlarm(e, st, mine)) continue;
    const loud = e.impact === 'high';
    offs.forEach((off, i) => {
      const fire = e.at - off * 60000;
      if (fire <= now + 3000) return;
      if (st.quiet && quiet.on && inQuiet(minutesOfDay(new Date(fire)), quiet.from, quiet.to)) return;
      let id = 1000000 + hash(e.id) * 20 + i;
      while (used.has(id)) id += 20;
      used.add(id);
      const facts = [e.forecast && 'Forecast ' + e.forecast, e.previous && 'Previous ' + e.previous].filter(Boolean).join(' · ');
      out.push({
        id, at: fire, channel: loud ? 'yk-news-alarm' : 'yk-news-soft', to: '/dashboard/news',
        title: (off === 0 ? 'NEWS NOW: ' : 'NEWS IN ' + fmtOffset(off) + ': ') + (e.currency === 'ALL' ? '' : e.currency + ' ') + e.title,
        body: IMPACT_LABEL[e.impact] + (facts ? ' · ' + facts : ''),
      });
    });
  }
  out.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  return out.slice(0, 350);
}
// yk-eof
