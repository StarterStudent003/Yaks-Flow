import { Capacitor } from '@capacitor/core';
import { Native, hasNative } from '../smart/core/native';

export interface DeviceApp { package: string; label: string; icon: string }
const here = hasNative;

/** The phone's launcher apps. Empty when this is not the Android app or the app is too old. */
export async function deviceApps(): Promise<DeviceApp[] | null> {
  if (!here()) return null;
  try { return (await Native.listApps()).apps; } catch { return null; }
}
export async function launch(pkg: string): Promise<boolean> {
  if (!here() || !pkg) return false;
  try { return (await Native.launchApp({ package: pkg })).opened; } catch { return false; }
}
export const canListApps = here;

/** Opens a website. In the Android app it uses the phone's secure browser tab; in a browser, a new tab. */
export async function openSite(url: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url });
      return;
    } catch { /* fall through */ }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
// yk-eof
