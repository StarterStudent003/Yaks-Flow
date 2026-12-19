import { useEffect } from 'react';
import { isNative } from '../smart/core/native';
import { useSmart } from '../smart/core/store';
import { notifPermission, onReceive, showNow } from '../smart/notifications/native';
import { speak, spokenText } from '../smart/voice/speak';
import { applyWake } from './native';
import { buildWake } from './plan';
import { useWake } from './store';

const timers: number[] = [];
const PATTERN = [800, 300, 800, 300, 1200];

/** Keeps the wake-up alarms in step with the settings. On the phone they are real system alarms; in a browser they only ring while the page is open. */
export function useWakeScheduler(): void {
  const w = useWake();
  const smart = useSmart();
  const { voiceLang, speakRate } = smart;
  const key = JSON.stringify(w);

  useEffect(() => {
    let dead = false;
    const run = () => {
      void (async () => {
        if (dead || (await notifPermission()) !== 'granted') return;
        if (isNative()) { await applyWake(w).catch(() => ({ count: 0, mode: 'none' as const })); return; }
        timers.forEach((id) => window.clearTimeout(id));
        timers.length = 0;
        const now = Date.now();
        for (const it of buildWake(w, now, 'dated', -new Date().getTimezoneOffset(), 1).filter((x) => (x.at ?? 0) - now < 6 * 3600000).slice(0, 30)) {
          timers.push(window.setTimeout(() => {
            void showNow(it.title, it.body, it.to);
            try { navigator.vibrate?.(PATTERN); } catch { /* not supported */ }
            if (w.speak) void speak(spokenText(it.title, it.body), { lang: voiceLang, rate: speakRate, flush: true });
          }, (it.at ?? now) - now));
        }
      })();
    };
    const t = window.setTimeout(run, 700);
    const vis = () => { if (!document.hidden) run(); };
    document.addEventListener('visibilitychange', vis);
    return () => { dead = true; window.clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // A wake-up alarm that arrives while the app is open: vibrate and read it aloud.
  useEffect(() => {
    let h: { remove: () => Promise<void> } | null = null;
    let gone = false;
    void onReceive((title, body, channel) => {
      if (!channel.startsWith('yk-wake')) return;
      try { navigator.vibrate?.(PATTERN); } catch { /* not supported */ }
      if (w.speak) void speak(spokenText(title, body), { lang: voiceLang, rate: speakRate, flush: true });
    }).then((x) => { if (gone) void x?.remove(); else h = x; });
    return () => { gone = true; void h?.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.speak, voiceLang, speakRate]);
}
// yk-eof
