import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMarket } from '../../market/store';
import { setNativeHook } from '../../notify';
import type { SoundKind } from '../../notify';
import type { SmartSettings } from '../core/store';
import { applyPlan, notifPermission, onTap, showNow } from './native';
import { buildPlan, quietNow } from './plan';

const LIVE: SoundKind[] = ['danger', 'warning', 'message', 'mention', 'win'];

/** System notifications: alerts while the app is in the background, and reminders that arrive on time. */
export function useNativeNotifications(s: SmartSettings): void {
  const navigate = useNavigate();
  const market = useMarket();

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
        await applyPlan(buildPlan(s, market.events, Date.now())).catch(() => 0);
      })();
    }, 600);
    return () => { dead = true; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remPremarket, remPremarketTime, remWeekdaysOnly, remEvents, remEventLead, quietOn, quietFrom, quietTo, market.events]);

}
// yk-eof
