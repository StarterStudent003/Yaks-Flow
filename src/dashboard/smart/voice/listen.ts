import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { isNative } from '../core/native';

export type ListenResult =
  | { ok: true; text: string }
  | { ok: false; reason: 'unsupported' | 'denied' | 'nospeech' | 'error'; message: string };

export type MicState = 'granted' | 'denied' | 'prompt' | 'unsupported';
type WebRec = { lang: string; interimResults: boolean; maxAlternatives: number; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
const webCtor = (): (new () => WebRec) | null => {
  const w = window as unknown as { SpeechRecognition?: new () => WebRec; webkitSpeechRecognition?: new () => WebRec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export async function voiceSupported(): Promise<boolean> {
  try {
    if (isNative()) return (await SpeechRecognition.available()).available;
    return webCtor() !== null;
  } catch { return false; }
}

export async function micState(): Promise<MicState> {
  try {
    if (isNative()) {
      const p = (await SpeechRecognition.checkPermissions()).speechRecognition;
      return p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'prompt';
    }
    const q = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
    return q ? (q.state === 'granted' ? 'granted' : q.state === 'denied' ? 'denied' : 'prompt') : 'prompt';
  } catch { return 'prompt'; }
}

/** Asks for the microphone. Only called from a tap. */
export async function requestMic(): Promise<MicState> {
  try {
    if (isNative()) {
      const p = (await SpeechRecognition.requestPermissions()).speechRecognition;
      return p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'prompt';
    }
    const st = await navigator.mediaDevices.getUserMedia({ audio: true });
    st.getTracks().forEach((t) => t.stop());
    return 'granted';
  } catch { return 'denied'; }
}

/** Listens once and returns what was said. */
export async function listenOnce(lang: string): Promise<ListenResult> {
  if (isNative()) {
    try {
      if (!(await SpeechRecognition.available()).available) return { ok: false, reason: 'unsupported', message: 'This phone has no speech recognition service.' };
      let p = (await SpeechRecognition.checkPermissions()).speechRecognition;
      if (p !== 'granted') p = (await SpeechRecognition.requestPermissions()).speechRecognition;
      if (p !== 'granted') return { ok: false, reason: 'denied', message: 'Microphone permission was not given.' };
      const r = await SpeechRecognition.start({ language: lang, maxResults: 1, partialResults: false, popup: false });
      const text = r.matches?.[0]?.trim() ?? '';
      return text ? { ok: true, text } : { ok: false, reason: 'nospeech', message: 'I did not hear anything.' };
    } catch (e) {
      return { ok: false, reason: 'error', message: e instanceof Error && e.message ? e.message : 'Voice recognition failed.' };
    }
  }
  const C = webCtor();
  if (!C) return { ok: false, reason: 'unsupported', message: 'This browser has no speech recognition. Use Chrome, or the Android app.' };
  return new Promise<ListenResult>((resolve) => {
    const r = new C();
    let done = false;
    const end = (v: ListenResult): void => { if (!done) { done = true; resolve(v); } };
    r.lang = lang; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript?.trim() ?? ''; end(t ? { ok: true, text: t } : { ok: false, reason: 'nospeech', message: 'I did not hear anything.' }); };
    r.onerror = (e) => end({ ok: false, reason: e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error === 'no-speech' ? 'nospeech' : 'error', message: e.error === 'no-speech' ? 'I did not hear anything.' : e.error === 'not-allowed' ? 'Microphone permission was not given.' : 'Voice recognition failed.' });
    r.onend = () => end({ ok: false, reason: 'nospeech', message: 'I did not hear anything.' });
    try { r.start(); } catch { end({ ok: false, reason: 'error', message: 'Voice recognition could not start.' }); }
    window.setTimeout(() => { try { r.stop(); } catch { /* already stopped */ } }, 9000);
  });
}

export async function stopListening(): Promise<void> {
  try { if (isNative()) await SpeechRecognition.stop(); } catch { /* not running */ }
}
// yk-eof
