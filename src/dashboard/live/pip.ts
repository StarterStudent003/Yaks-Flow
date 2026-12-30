import { useCallback, useEffect, useRef, useState } from 'react';
import type { PluginListenerHandle } from '@capacitor/core';
import { Native, hasNative } from '../smart/core/native';
import './pip.css';

interface PipApi {
  setPip(o: { enabled: boolean }): Promise<void>;
  enterPip(): Promise<{ entered: boolean }>;
  addListener(ev: 'pip', fn: (e: { active: boolean; dismissed?: boolean }) => void): Promise<PluginListenerHandle>;
}
const api = Native as unknown as PipApi;

/**
 * Floating TV for the Android app. While a video is playing the app is "armed": pressing Home or
 * switching to another app shrinks the video into a small window that stays on top of everything.
 * Only the player is shown in that window. Nothing here can trade or touch money.
 * In a browser (or an older APK without this feature) nothing happens.
 */
export function usePip(playing: boolean, onDismiss: () => void): { supported: boolean; inPip: boolean; enter: () => void } {
  const supported = hasNative();
  const [inPip, setInPip] = useState(false);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  useEffect(() => {
    if (!supported) return;
    let h: PluginListenerHandle | null = null, gone = false;
    api.addListener('pip', (e) => {
      setInPip(e.active);
      document.documentElement.classList.toggle('yk-pip', e.active);
      if (e.dismissed) dismiss.current();
    }).then((x) => { if (gone) void x.remove(); else h = x; }).catch(() => undefined);
    return () => { gone = true; if (h) void h.remove(); document.documentElement.classList.remove('yk-pip'); };
  }, [supported]);

  useEffect(() => {
    if (!supported) return;
    api.setPip({ enabled: playing }).catch(() => undefined);
    return () => { api.setPip({ enabled: false }).catch(() => undefined); };
  }, [supported, playing]);

  const enter = useCallback(() => { if (supported) api.enterPip().catch(() => undefined); }, [supported]);
  return { supported, inPip, enter };
}
// yk-eof
