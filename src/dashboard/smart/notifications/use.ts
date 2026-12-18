import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMarket } from '../../market/store';
import { useNewsCache } from '../../news/feed';
import { buildNewsPlan } from '../../news/plan';
import { currenciesOfPairs } from '../../news/classify';
import { useNewsSettings } from '../../news/store';
import { usePairs } from '../../setup/pairs';
import { setNativeHook } from '../../notify';
import type { SoundKind } from '../../notify';
import type { SmartSettings } from '../core/store';
import { isNative } from '../core/native';
import { applyPlan, notifPermission, onTap, showNow } from './native';
import { buildPlan, quietNow } from './plan';

const timers: number[] = [];
const LIVE: SoundKind[] = ['danger', 'warning', 'message', 'mention', 'win'];

/** System notifications: alerts while the app is in the background, and reminders that arrive on time. */
export function useNativeNotifications(s: SmartSettings): void {
  const navigate = useNavigate();
  const market = useMarket();
  const news = useNewsSettings();
  const cache = useNewsCache();
  const pairs = usePairs();

  useEffect(() => {
    let h: { remove: () => Promise<void> } | null = null;
    let gone = false;
    void onTap((to) => navigate(to)).then((x) => { if (gone) void x?.remove(); else h = x; });
    return () => { gone = true; void h?.remove(); };
  }, [navigate]);

  const { nativeAlerts, quietOn, quietFrom, quietTo } = s;
  useEffect(() => {
    if (!nativeAlerts) { setNativeHook(null); return; }
    setNativeHook((kind, title, body, to) => {
      if (!document.hidden || !LIVE.includes(kind)) return;
      if (quietOn && quietNow({ ...s, quietOn, quietFrom, quietTo })) return;
      void showNow(title, body, to);
    });
    return () => setNativeHook(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nativeAlerts, quietOn, quietFrom, quietTo]);

  const { remPremarket, remPremarketTime, remWeekdaysOnly, remEvents, remEventLead } = s;
  useEffect(() => {
    let dead = false;
    const t = window.setTimeout(() => {
      void (async () => {
        if (dead || (await notifPermission()) !== 'granted') return;
        const now = Date.now();
        const plan = [...buildPlan(s, market.events, now), ...buildNewsPlan(cache.events, news, currenciesOfPairs(pairs), { on: s.quietOn, from: s.quietFrom, to: s.quietTo }, now)];
        await applyPlan(plan).catch(() => 0);
        if (!isNative()) {
          timers.forEach((id) => window.clearTimeout(id));
          timers.length = 0;
          for (const p of plan.filter((x) => x.at !== undefined && x.at - now < 6 * 3600000).slice(0, 40)) {
            timers.push(window.setTimeout(() => { void showNow(p.title, p.body, p.to); if (p.channel === 'yk-news-alarm') { try { navigator.vibrate?.([800, 300, 800, 300, 1200]); } catch { /* not supported */ } } }, (p.at ?? now) - now));
          }
        }
      })();
    }, 600);
    return () => { dead = true; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remPremarket, remPremarketTime, remWeekdaysOnly, remEvents, remEventLead, quietOn, quietFrom, quietTo, market.events, news, cache.fetchedAt, pairs]);

}
// yk-eof
