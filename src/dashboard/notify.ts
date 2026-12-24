import { getPrefs } from './prefs';
import type { Tone } from './nav';

/** Every kind of action has its own sound. */
export type SoundKind =
  | 'created' | 'saved' | 'confirmed' | 'deleted' | 'moneyIn' | 'moneyOut'
  | 'win' | 'loss' | 'connect' | 'info' | 'warning' | 'danger' | 'tick' | 'message' | 'mention';

export const SOUNDS: { kind: SoundKind; label: string; hint: string; tone: Tone }[] = [
  { kind: 'created', label: 'Something added', hint: 'A new setup, account or entry', tone: 'purple' },
  { kind: 'saved', label: 'Saved', hint: 'A report, balance or budget', tone: 'purple' },
  { kind: 'confirmed', label: 'Confirmed', hint: 'A setup confirmed', tone: 'aqua' },
  { kind: 'deleted', label: 'Removed', hint: 'Something deleted', tone: 'silver' },
  { kind: 'moneyIn', label: 'Money in', hint: 'Deposit or income', tone: 'aqua' },
  { kind: 'moneyOut', label: 'Money out', hint: 'Withdrawal, expense or fee', tone: 'silver' },
  { kind: 'win', label: 'Trading profit', hint: 'A profit entry', tone: 'aqua' },
  { kind: 'loss', label: 'Trading loss', hint: 'A loss entry', tone: 'red' },
  { kind: 'connect', label: 'Connected', hint: 'A broker or bank added', tone: 'purple' },
  { kind: 'info', label: 'Information', hint: 'A general notice', tone: 'aqua' },
  { kind: 'warning', label: 'Warning', hint: 'Needs your attention', tone: 'red' },
  { kind: 'danger', label: 'Limit alert', hint: 'A prop firm loss limit', tone: 'red' },
  { kind: 'tick', label: 'Small change', hint: 'A rule or setting changed', tone: 'silver' },
  { kind: 'message', label: 'Forum message', hint: 'A new message in the forum', tone: 'aqua' },
  { kind: 'mention', label: 'Forum mention', hint: 'Someone mentioned you', tone: 'purple' },
];

/** notes: [frequency Hz, start s, length s]; notes are played with the chosen voice (wave). */
const N = { E4: 329.63, A3: 220, G4: 392, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, E6: 1318.5, A4: 440, F4: 349.23, D4: 293.66, G3: 196 };
const PATTERNS: Record<SoundKind, [number, number, number][]> = {
  created: [[N.C5, 0, 0.12], [N.E5, 0.11, 0.2]],
  saved: [[N.G5, 0, 0.18]],
  confirmed: [[N.C5, 0, 0.11], [N.E5, 0.1, 0.11], [N.G5, 0.2, 0.11], [N.C6, 0.3, 0.3]],
  deleted: [[N.E4, 0, 0.12], [N.A3, 0.11, 0.2]],
  moneyIn: [[N.B5, 0, 0.09], [N.E6, 0.09, 0.32]],
  moneyOut: [[N.E5, 0, 0.12], [N.B4, 0.12, 0.22]],
  win: [[N.G4, 0, 0.1], [N.C5, 0.09, 0.1], [N.E5, 0.18, 0.1], [N.G5, 0.27, 0.34]],
  loss: [[N.D4, 0, 0.18], [N.G3, 0.17, 0.34]],
  connect: [[N.D5, 0, 0.12], [N.A5, 0.12, 0.26]],
  info: [[N.A5, 0, 0.22]],
  warning: [[N.A4, 0, 0.14], [N.A4, 0.22, 0.14]],
  danger: [[N.B4, 0, 0.14], [N.F4, 0.18, 0.14], [N.B4, 0.36, 0.14], [N.F4, 0.54, 0.22]],
  tick: [[N.C6, 0, 0.04]],
  message: [[N.E5, 0, 0.07], [N.A5, 0.08, 0.14]],
  mention: [[N.G5, 0, 0.09], [N.C6, 0.1, 0.09], [N.E6, 0.2, 0.2]],
};

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => { /* needs a tap first */ });
    return ctx;
  } catch { return null; }
}

/** Plays the sound for an action. `force` plays it even when sounds are off (the Settings test buttons). */
export function playSound(kind: SoundKind, force = false): void {
  const p = getPrefs();
  if (!force && !p.sound) return;
  const c = audio();
  if (!c) return;
  const wave: OscillatorType = p.soundTheme === 'soft' ? 'sine' : p.soundTheme === 'crisp' ? 'square' : 'triangle';
  const peak = (p.soundTheme === 'crisp' ? 0.12 : 0.28) * Math.max(0, Math.min(100, p.volume)) / 100;
  const t0 = c.currentTime + 0.02;
  for (const [f, at, len] of PATTERNS[kind]) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = wave;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len + 0.08);
    o.connect(g).connect(c.destination);
    o.start(t0 + at);
    o.stop(t0 + at + len + 0.12);
  }
}

export interface Toast { id: number; title: string; body: string; tone: Tone; to?: string; }
type ToastFn = (t: Toast) => void;
const listeners = new Set<ToastFn>();
export function onToast(fn: ToastFn): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }

let seq = 0;
/** Sound and on-screen toast only (nothing is saved in the bell). */
type NativeHook = (kind: SoundKind, title: string, body: string, to?: string) => void;
let nativeHook: NativeHook | null = null;
/** The Smart Experience system-notification bridge registers itself here. */
export function setNativeHook(fn: NativeHook | null): void { nativeHook = fn; }

export function signal(kind: SoundKind, title: string, body = '', tone?: Tone, to?: string): void {
  playSound(kind);
  nativeHook?.(kind, title, body, to);
  const t: Toast = { id: ++seq, title, body, tone: tone ?? SOUNDS.find((s) => s.kind === kind)?.tone ?? 'purple', to };
  listeners.forEach((fn) => fn(t));
}

type Sink = (a: { id: string; title: string; body: string; tone: Tone; to?: string }) => void;
let sink: Sink | null = null;
/** alerts.ts registers itself here, so stores can notify without importing it (no import cycle). */
export function setSink(fn: Sink): void { sink = fn; }
type Gate = (kind: SoundKind) => boolean;
let gate: Gate | null = null;
/** The notification preferences register themselves here so a switched-off category stays silent. */
export function setGate(fn: Gate | null): void { gate = fn; }

export interface Note { kind: SoundKind; title: string; body?: string; tone?: Tone; to?: string; log?: boolean; }

/** The one call every action uses: its sound, a toast, and (unless log is false) an entry in the bell. */
export function notify(n: Note): void {
  if (!(gate === null || gate(n.kind))) return;
  const tone = n.tone ?? SOUNDS.find((s) => s.kind === n.kind)?.tone ?? 'purple';
  signal(n.kind, n.title, n.body ?? '', tone, n.to);
  if (n.log !== false && getPrefs().alertActions && sink) {
    sink({ id: 'act:' + n.kind + ':' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: n.title, body: n.body ?? '', tone, to: n.to });
  }
}
// yk-eof
