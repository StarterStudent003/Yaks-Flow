import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { signal } from '../../notify';
import { useAlerts } from '../../alerts';
import { getNewsCache } from '../../news/feed';
import { getApps } from '../../apps/store';
import { launch, openSite } from '../../apps/native';
import { PRESETS, asSource } from '../../live/presets';
import { player } from '../../live/playerStore';
import { lockNow } from '../../lock/store';
import { setSmart, useSmart } from '../core/store';
import { engage } from '../privacy/engine';
import { masked } from '../privacy/mask';
import { parseCommand } from './commands';
import type { ReadWhat } from './commands';
import { alertsText, chatText, newsText, pageText } from './reader';
import { speak, stopSpeaking } from './speak';

/**
 * Runs one spoken command. The same safe rules apply whether it came from the microphone button or from "Hey Yaks".
 * It can open pages, play or close the live news video, read things aloud, hide things and lock the app.
 * It never buys, sells, sends, deletes or shows balances.
 */
export function useVoiceRunner(): (said: string) => Promise<void> {
  const s = useSmart();
  const navigate = useNavigate();
  const alerts = useAlerts();
  const live = useRef({ s, alerts });
  live.current = { s, alerts };

  return useCallback(async (said: string): Promise<void> => {
    const { s: cfg, alerts: al } = live.current;
    const say = (text: string, flush = true): void => { void speak(text, { lang: cfg.voiceLang, rate: cfg.speakRate, flush }); };
    const reply = (text: string): void => { if (cfg.speakOn) say(text); };

    const read = (what: ReadWhat): void => {
      if (what === 'stop') { void stopSpeaking(); return; }
      if (masked() && what !== 'news') { say('The screen is private, so I will not read it out.'); return; }
      if (what === 'news') { say(newsText(getNewsCache().events.map((e) => ({ title: e.title, currency: e.currency, at: e.at, impact: e.impact, forecast: e.forecast, previous: e.previous })), Date.now())); return; }
      if (what === 'notifications') { say(alertsText(al.list.map((a) => ({ title: a.title, body: a.body, read: a.read })))); return; }
      if (what === 'forum') {
        if (!window.location.pathname.includes('/forum')) { navigate('/dashboard/forum'); say('Opening the forum. Open a chat, then ask me to read the messages.'); return; }
        const rows = Array.from(document.querySelectorAll('.fm-row')).map((r) => ({
          who: r.classList.contains('is-mine') ? 'You' : (r.querySelector('.fm-name')?.firstChild?.textContent ?? 'Someone').trim() || 'Someone',
          text: r.querySelector('.fm-text')?.textContent ?? '',
        }));
        say(chatText(rows)); return;
      }
      const root = document.querySelector('main') ?? document.body;
      const text = pageText((root as HTMLElement).innerText ?? '');
      say(text === '' ? 'There is nothing to read on this screen.' : text);
    };

    const a = parseCommand(said, getApps().apps.map((x) => x.name));
    if (!a) { signal('info', 'Not understood: "' + said + '"', 'Try: open chart, play Bloomberg, read the news, open Finance.'); return; }
    const heard = 'Heard: "' + said + '"';
    if (a.type === 'refuse') { signal('warning', a.why, heard, 'red'); reply(a.why); return; }
    if (a.type === 'read') { read(a.what); return; }
    if (a.type === 'live') {
      const p = PRESETS.find((x) => x.ref === a.ref);
      if (!p) return;
      signal('info', 'Playing ' + p.name, heard); reply('Playing ' + p.name);
      player.play(asSource(p));
      return;
    }
    if (a.type === 'liveClose') { player.close(); signal('info', 'Live video closed', heard); return; }
    if (a.type === 'back') { signal('info', 'Going back', heard); navigate(-1); return; }
    if (a.type === 'lock') { signal('info', 'Locking the app', heard); lockNow(); return; }
    if (a.type === 'chart') { signal('info', 'Opening the chart', heard); reply('Opening the chart' + (a.pair ? ' for ' + a.pair : '')); navigate('/dashboard/daily-setup?chart=1' + (a.pair ? '&pair=' + a.pair : '')); return; }
    if (a.type === 'app') {
      const app = getApps().apps.find((x) => x.name === a.name);
      if (!app) return;
      signal('info', 'Opening ' + app.name, heard); reply('Opening ' + app.name);
      if (app.package && (await launch(app.package))) return;
      if (app.url) { await openSite(app.url); return; }
      signal('warning', app.name + ' has no website saved and is not on this device.', '', 'red');
      return;
    }
    if (a.type === 'go') { signal('info', a.label, heard); reply('Opening ' + a.label); navigate(a.to); return; }
    if (a.type === 'hideBalances') { setSmart({ hideBalances: true }); signal('info', 'Balances hidden', heard); reply('Balances hidden'); return; }
    engage('manual');
  }, [navigate]);
}
// yk-eof
