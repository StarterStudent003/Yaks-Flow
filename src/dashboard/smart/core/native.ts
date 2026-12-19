import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

export interface MotionSample { x: number; y: number; z: number }

interface YaksNativePlugin {
  setSecure(o: { enabled: boolean }): Promise<void>;
  startMotion(o: { hz: number }): Promise<{ available: boolean }>;
  stopMotion(): Promise<void>;
  createNewsChannels(): Promise<void>;
  createWakeChannels(): Promise<void>;
  listApps(): Promise<{ apps: { package: string; label: string; icon: string }[] }>;
  launchApp(o: { package: string }): Promise<{ opened: boolean }>;
  addListener(ev: 'motion', fn: (s: MotionSample) => void): Promise<PluginListenerHandle>;
}

/** The Yaks Android plugin (src in android/app/src/main/java). Absent in a browser and in an older APK. */
export const Native = registerPlugin<YaksNativePlugin>('YaksNative');
export const isNative = (): boolean => Capacitor.isNativePlatform();
export const hasNative = (): boolean => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('YaksNative');
// yk-eof
