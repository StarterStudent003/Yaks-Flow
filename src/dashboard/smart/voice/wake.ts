import { useSyncExternalStore } from 'react';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { isNative } from '../core/native';
import { buzz } from '../../haptic';
import { listenOnce, stopListening } from './listen';
import { isSpeaking } from './speak';

export type WakeState = 'off' | 'listening' | 'awake' | 'working' | 'paused' | 'error';
export interface WakeView { state: WakeState; note: string }

let view: WakeView = { state: 'off', note: '' };
const subs = new Set<() => void>();
const setView = (state: WakeState, note = ''): void => { if (view.state !== state || view.note !== note) { view = { state, note }; subs.forEach((f) => f()); } };
export const useWake = (): WakeView => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => view, () => view);

/** "Hey Yaks" as phones tend to hear it. A wake word must have the greeting in front, so ordinary talk does not trigger it. */
const WAKE = /(?:^|\s)(?:hey|hay|hi|ok|okay|hello|a)\s+(?:yaks|yacks|yak|yax|yacs|jacks|jax|yucks|yaaks)(?:\s+(.*))?$/i;
export function extractWake(said: string): { woke: boolean; rest: string } {
  const t = said.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const m = WAKE.exec(t);
  return m ? { woke: true, rest: (m[1] ?? '').trim() } : { woke: false, rest: '' };
}

const sleep = (ms: number): Promise<void> => new Promise((r) => { window.setTimeout(r, ms); });

// Anything else that needs the microphone (the tap button, voice notes) asks the loop to step aside.
let holds = 0;
export function holdWake(): () => void {
  holds += 1;
  void stopListening();
  let done = false;
  return () => { if (!done) { done = true; holds = Math.max(0, holds - 1); } };
}

type WebRec = { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
const webCtor = (): (new () => WebRec) | null => {
  const w = window as unknown as { SpeechRecognition?: new () => WebRec; webkitSpeechRecognition?: new () => WebRec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

type Heard = { text: string; err: string };

/** One short listening round. Ends by itself when you stop talking. */
async function round(lang: string): Promise<Heard> {
  if (isNative()) {
    let last = '';
    const subsOff: { remove: () => Promise<void> }[] = [];
    let stopped: () => void = () => undefined;
    const ended = new Promise<void>((r) => { stopped = r; });
    try {
      subsOff.push(await SpeechRecognition.addListener('partialResults', (d) => { const m = d.matches?.[0]; if (m) last = m; }));
      subsOff.push(await SpeechRecognition.addListener('listeningState', (d) => { if (d.status === 'stopped') stopped(); }));
      await SpeechRecognition.start({ language: lang, maxResults: 3, partialResults: true, popup: false });
      await Promise.race([ended, sleep(12000)]);
      try { await SpeechRecognition.stop(); } catch { /* already stopped */ }
      return { text: last, err: '' };
    } catch (e) {
      return { text: '', err: e instanceof Error ? e.message : 'failed' };
    } finally {
      for (const h of subsOff) { try { await h.remove(); } catch { /* gone */ } }
    }
  }
  const C = webCtor();
  if (!C) return { text: '', err: 'unsupported' };
  return new Promise<Heard>((resolve) => {
    const r = new C();
    let last = ''; let err = ''; let done = false;
    const fin = (): void => { if (!done) { done = true; resolve({ text: last, err }); } };
    r.lang = lang; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    r.onresult = (e) => { const x = e.results[e.results.length - 1]?.[0]?.transcript; if (x) last = x.trim(); };
    r.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') err = e.error; };
    r.onend = fin;
    try { r.start(); } catch { err = 'start'; fin(); }
    window.setTimeout(() => { try { r.stop(); } catch { /* stopped */ } fin(); }, 12000);
  });
}

export interface WakeOptions { lang: string; onCommand: (text: string) => void; onProblem: (why: string) => void }

/**
 * Listens for "Hey Yaks" while the app is open on screen. Returns a function that stops it.
 * Nothing is recorded or kept: the phone's own recogniser turns speech into text, and only text after the wake phrase is used.
 */
export function startWake(o: WakeOptions): () => void {
  let alive = true;
  let errors = 0;
  setView('listening');

  const onVis = (): void => { if (document.visibilityState === 'hidden') void stopListening(); };
  document.addEventListener('visibilitychange', onVis);

  void (async () => {
    while (alive) {
      if (document.visibilityState !== 'visible' || holds > 0 || isSpeaking()) {
        if (view.state === 'listening') setView('paused', document.visibilityState !== 'visible' ? 'Waiting for the app to be on screen' : '');
        await sleep(600);
        continue;
      }
      setView('listening');
      const h = await round(o.lang);
      if (!alive) break;
      if (h.err) {
        errors += 1;
        if (/not-allowed|denied|permission|service-not-allowed/i.test(h.err)) { setView('error', 'Microphone is blocked'); o.onProblem('The microphone is blocked, so "Hey Yaks" stopped. Allow it in Android Settings, Apps, Yaks Trading Flow, Permissions.'); return; }
        if (errors >= 6) { setView('error', 'Voice service not answering'); o.onProblem('The phone\'s voice service is not answering, so "Hey Yaks" stopped. Switch it off and on in Settings, Smart.'); return; }
        await sleep(Math.min(4000, 400 * errors));
        continue;
      }
      errors = 0;
      const w = extractWake(h.text);
      if (!w.woke) { await sleep(120); continue; }
      buzz('wake');
      if (w.rest !== '') { setView('working'); o.onCommand(w.rest); await sleep(500); continue; }
      // only the wake phrase: listen once more for the command
      setView('awake', 'Yes? Say a command');
      const c = await listenOnce(o.lang);
      if (!alive) break;
      if (c.ok) { setView('working'); o.onCommand(c.text); }
      else setView('listening');
      await sleep(400);
    }
  })();

  return () => {
    alive = false;
    document.removeEventListener('visibilitychange', onVis);
    void stopListening();
    setView('off');
  };
}
// yk-eof
