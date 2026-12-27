import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { masked } from '../privacy/mask';

export type Rate = 'slow' | 'normal' | 'fast';
const RATE: Record<Rate, number> = { slow: 0.85, normal: 1, fast: 1.2 };

let busy = 0;
let last = '';
let lastAt = 0;

/** What gets read out. When balances are hidden the details stay private and only a short line is spoken. */
export function spokenText(title: string, body: string): string {
  if (masked()) return 'New notification.';
  const t = title.trim().replace(/\s+/g, ' ');
  const b = body.trim().replace(/\s+/g, ' ').slice(0, 160);
  return (b && !t.includes(b) ? t + '. ' + b : t).slice(0, 260);
}

/** Reads text aloud with the phone's own voice (Android text-to-speech in the app, the browser voice on the web). */
/** True while the phone is reading something aloud. Hands-free listening waits, so it does not hear the phone itself. */
export function isSpeaking(): boolean {
  try { return busy > 0 || window.speechSynthesis?.speaking === true; } catch { return busy > 0; }
}

export async function speak(text: string, o: { lang?: string; rate?: Rate; flush?: boolean } = {}): Promise<boolean> {
  const t = text.trim();
  if (!t) return false;
  const now = Date.now();
  if (t === last && now - lastAt < 2500) return false;
  last = t; lastAt = now;
  const lang = o.lang ?? 'en-US';
  const rate = RATE[o.rate ?? 'normal'];
  busy += 1;
  try {
    await TextToSpeech.speak({ text: t, lang, rate, pitch: 1, volume: 1, queueStrategy: o.flush ? 0 : 1 });
    return true;
  } catch {
    try {
      const w = window as unknown as { speechSynthesis?: SpeechSynthesis };
      if (!w.speechSynthesis) return false;
      if (o.flush) w.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t);
      u.lang = lang; u.rate = rate; u.volume = 1;
      w.speechSynthesis.speak(u);
      return true;
    } catch { return false; }
  } finally { busy = Math.max(0, busy - 1); }
}

export async function stopSpeaking(): Promise<void> {
  try { await TextToSpeech.stop(); } catch { /* nothing playing */ }
  try { window.speechSynthesis?.cancel(); } catch { /* not supported */ }
}
// yk-eof
