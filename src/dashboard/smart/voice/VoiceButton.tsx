import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic } from 'lucide-react';
import { signal } from '../../notify';
import { useAlerts } from '../../alerts';
import { getNewsCache } from '../../news/feed';
import { getApps } from '../../apps/store';
import { launch, openSite } from '../../apps/native';
import { setSmart, useSmart } from '../core/store';
import { engage } from '../privacy/engine';
import { masked } from '../privacy/mask';
import { parseCommand } from './commands';
import type { ReadWhat } from './commands';
import { listenOnce, stopListening, voiceSupported } from './listen';
import { alertsText, chatText, newsText, pageText } from './reader';
import { speak, stopSpeaking } from './speak';

/** A microphone button in the top bar. Shown only when voice commands are switched on and supported. */
export default function VoiceButton() {
  const s = useSmart();
  const navigate = useNavigate();
  const alerts = useAlerts();
  const [ok, setOk] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const alive = useRef<boolean>(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; void stopListening(); }; }, []);
  useEffect(() => { if (s.voiceOn) void voiceSupported().then((v) => { if (alive.current) setOk(v); }); }, [s.voiceOn]);
  if (!s.voiceOn || !ok) return null;

  const say = (text: string, flush = true) => { void speak(text, { lang: s.voiceLang, rate: s.speakRate, flush }); };
  const reply = (text: string) => { if (s.speakOn) say(text); };

  const read = (what: ReadWhat) => {
    if (what === 'stop') { void stopSpeaking(); return; }
    if (masked() && what !== 'news') { say('The screen is private, so I will not read it out.'); return; }
    if (what === 'news') { say(newsText(getNewsCache().events.map((e) => ({ title: e.title, currency: e.currency, at: e.at, impact: e.impact, forecast: e.forecast, previous: e.previous })), Date.now())); return; }
    if (what === 'notifications') { say(alertsText(alerts.list.map((a) => ({ title: a.title, body: a.body, read: a.read })))); return; }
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

  const tap = async () => {
    if (busy) { await stopListening(); return; }
    void stopSpeaking();
    setBusy(true);
    signal('tick', 'Listening…', 'Say: open chart, read the news, open finance');
    const r = await listenOnce(s.voiceLang);
    if (alive.current) setBusy(false);
    if (!r.ok) { signal('warning', r.message, '', 'red'); return; }
    const a = parseCommand(r.text, getApps().apps.map((x) => x.name));
    if (!a) { signal('info', 'Not understood: "' + r.text + '"', 'Try: open chart, open gold chart, read the news, read this page, open Kuda.'); return; }
    const heard = 'Heard: "' + r.text + '"';
    if (a.type === 'refuse') { signal('warning', a.why, heard, 'red'); reply(a.why); return; }
    if (a.type === 'read') { read(a.what); return; }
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
  };

  return (
    <button type="button" className={'yk-iconbtn' + (busy ? ' sm-listening' : '')} aria-pressed={busy} aria-label={busy ? 'Stop listening' : 'Voice command'} title="Voice command" onClick={() => void tap()}>
      <Mic size={20} aria-hidden="true" />
    </button>
  );
}
// yk-eof
