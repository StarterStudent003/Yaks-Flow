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
import { notifPermission, onReceive, onTap, showNow } from './native';
import { speak, spokenText } from '../voice/speak';
import { buildPlan, quietNow } from './plan';
import { buildReminderPlan, useReminders } from '../../hub/reminders';
import { applyTracked } from '../../hub/health';

const timers: number[] = [];
const LIVE: SoundKind[] = ['danger', 'warning', 'message', 'mention', 'win'];

/** System notifications: alerts while the app is in the background, and reminders that arrive on time. */
export function useNativeNotifications(s: SmartSettings): void {
  const navigate = useNavigate();
  const market = useMarket();
  const news = useNewsSettings();
  const cache = useNewsCache();
  const pairs = usePairs();
  const remList = useReminders();

  useEffect(() => {
    let h: { remove: () => Promise<void> } | null = null;
    let gone = false;
    void onTap((to) => navigate(to)).then((x) => { if (gone) void x?.remove(); else h = x; });
    return () => { gone = true; void h?.remove(); };
  }, [navigate]);

  const { nativeAlerts, quietOn, quietFrom, quietTo, speakOn, speakScope, speakNews, speakRate, voiceLang } = s;
  // Everything that happens in the app is read aloud (unless it is quiet time), and shown as a system notification when the app is in the background.
  useEffect(() => {
    if (!nativeAlerts && !speakOn) { setNativeHook(null); return; }
    setNativeHook((kind, title, body, to) => {
      const quiet = quietOn && quietNow({ ...s, quietOn, quietFrom, quietTo });
      if (speakOn && !quiet && !document.hidden && (speakScope === 'all' || LIVE.includes(kind))) {
        void speak(spokenText(title, body), { lang: voiceLang, rate: speakRate });
      }
      if (!nativeAlerts || !document.hidden || !LIVE.includes(kind)) return;
      if (quiet) return;
      void showNow(title, body, to);
    });
    return () => setNativeHook(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nativeAlerts, speakOn, speakScope, speakRate, voiceLang, quietOn, quietFrom, quietTo]);

  // Reminders and news alarms that arrive while the app is open are read aloud too, and the phone vibrates for news.
  useEffect(() => {
    let h: { remove: () => Promise<void> } | null = null;
    let gone = false;
    void onReceive((title, body, channel) => {
      if (channel.startsWith('yk-wake')) return;
      const isNews = channel === 'yk-news-alarm' || channel === 'yk-news-soft';
      if (isNews) { try { navigator.vibrate?.([800, 300, 800, 300, 1200]); } catch { /* not supported */ } }
      if (!speakOn || (isNews && !speakNews)) return;
      void speak(spokenText(title, body), { lang: voiceLang, rate: speakRate, flush: isNews });
    }).then((x) => { if (gone) void x?.remove(); else h = x; });
    return () => { gone = true; void h?.remove(); };
  }, [speakOn, speakNews, speakRate, voiceLang]);

  const { remPremarket, remPremarketTime, remWeekdaysOnly, remEvents, remEventLead } = s;
  useEffect(() => {
    let dead = false;
    const t = window.setTimeout(() => {
      void (async () => {
        if (dead || (await notifPermission()) !== 'granted') return;
        const now = Date.now();
        const plan = [...buildPlan(s, market.events, now), ...buildReminderPlan(remList, now), ...buildNewsPlan(cache.events, news, currenciesOfPairs(pairs), { on: s.quietOn, from: s.quietFrom, to: s.quietTo }, now)];
        await applyTracked(plan);
        if (!isNative()) {
          timers.forEach((id) => window.clearTimeout(id));
          timers.length = 0;
          for (const p of plan.filter((x) => x.at !== undefined && x.at - now < 6 * 3600000).slice(0, 40)) {
            timers.push(window.setTimeout(() => { void showNow(p.title, p.body, p.to); if (s.speakOn && (p.channel !== 'yk-news-alarm' || s.speakNews)) void speak(spokenText(p.title, p.body), { lang: s.voiceLang, rate: s.speakRate, flush: p.channel === 'yk-news-alarm' }); if (p.channel === 'yk-news-alarm') { try { navigator.vibrate?.([800, 300, 800, 300, 1200]); } catch { /* not supported */ } } }, (p.at ?? now) - now));
          }
        }
      })();
    }, 600);
    return () => { dead = true; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remPremarket, remPremarketTime, remWeekdaysOnly, remEvents, remEventLead, quietOn, quietFrom, quietTo, market.events, news, cache.fetchedAt, pairs, remList]);

}
// yk-eof
