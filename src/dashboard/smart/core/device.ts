import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import type { DeviceOverride } from './store';

export type DeviceKind = 'phone' | 'tablet' | 'laptop' | 'desktop' | 'ultrawide' | 'unknown';

export interface DeviceInfo {
  detected: DeviceKind;
  kind: DeviceKind;
  width: number;
  height: number;
  screenW: number;
  screenH: number;
  dpr: number;
  touch: boolean;
  finePointer: boolean;
  portrait: boolean;
  native: boolean;
  platform: string;
  browser: string;
}

export const KIND_LABEL: Record<DeviceKind, string> = {
  phone: 'Android phone', tablet: 'Tablet', laptop: 'Laptop', desktop: 'Desktop', ultrawide: 'Ultrawide display', unknown: 'Unknown device',
};

/** Pure: works out the device class from real window and input facts, never from the user-agent. */
export function classify(w: number, h: number, touch: boolean, finePointer: boolean): DeviceKind {
  if (!(w > 0) || !(h > 0)) return 'unknown';
  const shortSide = Math.min(w, h);
  const longSide = Math.max(w, h);
  if (touch && !finePointer) return shortSide < 600 ? 'phone' : longSide < 1500 ? 'tablet' : 'desktop';
  if (w >= 1700 && w / h >= 2.2) return 'ultrawide';
  if (w < 1500) return 'laptop';
  return 'desktop';
}

export function browserName(ua: string): string {
  if (/; wv\)|Version\/[\d.]+ Chrome/.test(ua)) return 'Android WebView';
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\//.test(ua)) return 'Opera';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'Unknown browser';
}

function read(override: DeviceOverride): DeviceInfo {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const touch = (navigator.maxTouchPoints || 0) > 0;
  const fine = window.matchMedia('(any-pointer: fine)').matches && window.matchMedia('(any-hover: hover)').matches;
  const detected = classify(w, h, touch, fine);
  return {
    detected,
    kind: override === 'auto' ? detected : override,
    width: w, height: h,
    screenW: window.screen?.width ?? 0, screenH: window.screen?.height ?? 0,
    dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
    touch, finePointer: fine, portrait: h >= w,
    native: Capacitor.isNativePlatform(),
    platform: Capacitor.getPlatform(),
    browser: browserName(navigator.userAgent || ''),
  };
}

export function useDevice(override: DeviceOverride): DeviceInfo {
  const [info, setInfo] = useState<DeviceInfo>(() => read(override));
  useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setInfo(read(override))); };
    on();
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on); };
  }, [override]);
  return info;
}
// yk-eof
