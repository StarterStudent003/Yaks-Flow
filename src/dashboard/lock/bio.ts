import { Capacitor } from '@capacitor/core';

type Lib = typeof import('@capgo/capacitor-native-biometric');
let lib: Lib | null | undefined;
async function load(): Promise<Lib | null> {
  if (lib !== undefined) return lib;
  try { lib = await import('@capgo/capacitor-native-biometric'); } catch { lib = null; }
  return lib;
}

export type BioState = 'ready' | 'none-enrolled' | 'unavailable' | 'web';
export interface BioInfo { state: BioState; label: string; text: string }

// BiometricAuthError codes of the plugin
const NOT_ENROLLED = 3;
const LOCKOUT = [2, 4];
const CANCEL = [11, 15, 16, 17];

const label = (t: number): string => (t === 3 ? 'Fingerprint' : t === 1 ? 'Touch ID' : t === 4 ? 'Face unlock' : t === 6 ? 'Fingerprint or face' : 'Biometrics');

/** Asks the phone whether a fingerprint (or face) can be used. Only a real answer from the phone counts. */
export async function bioInfo(): Promise<BioInfo> {
  if (!Capacitor.isNativePlatform()) return { state: 'web', label: 'Fingerprint', text: 'Fingerprint unlock works in the Android app only.' };
  const m = await load();
  if (!m) return { state: 'unavailable', label: 'Fingerprint', text: 'This version of the app has no fingerprint support. Install the newest APK.' };
  try {
    const r = await m.NativeBiometric.isAvailable({ useFallback: false });
    if (r.isAvailable) return { state: 'ready', label: label(Number(r.biometryType)), text: 'Ready on this phone.' };
    if (Number(r.errorCode) === NOT_ENROLLED) return { state: 'none-enrolled', label: 'Fingerprint', text: 'No fingerprint is saved on this phone. Add one in Android Settings, Security, Fingerprint, then come back.' };
    return { state: 'unavailable', label: 'Fingerprint', text: 'This phone has no usable fingerprint sensor right now.' };
  } catch {
    return { state: 'unavailable', label: 'Fingerprint', text: 'The phone did not answer. Try again.' };
  }
}

export type BioResult = { ok: true } | { ok: false; kind: 'cancel' | 'lockout' | 'failed' | 'unavailable'; message: string };

/** Shows the Android fingerprint sheet. Succeeds only when Android itself says the finger matched. */
export async function bioVerify(reason: string): Promise<BioResult> {
  if (!Capacitor.isNativePlatform()) return { ok: false, kind: 'unavailable', message: 'Fingerprint works in the Android app only.' };
  const m = await load();
  if (!m) return { ok: false, kind: 'unavailable', message: 'Fingerprint support is missing in this version.' };
  try {
    await m.NativeBiometric.verifyIdentity({ reason, title: 'Yaks Trading Flow', subtitle: 'Touch the fingerprint sensor', description: reason, negativeButtonText: 'Use passcode', useFallback: false, maxAttempts: 3 });
    return { ok: true };
  } catch (e) {
    const raw = (e as { code?: unknown } | null)?.code;
    const code = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : -1;
    if (CANCEL.includes(code)) return { ok: false, kind: 'cancel', message: '' };
    if (LOCKOUT.includes(code)) return { ok: false, kind: 'lockout', message: 'Too many fingerprint tries. Use your passcode.' };
    if (code === NOT_ENROLLED) return { ok: false, kind: 'unavailable', message: 'No fingerprint is saved on this phone.' };
    return { ok: false, kind: 'failed', message: 'Fingerprint not recognised.' };
  }
}
// yk-eof
