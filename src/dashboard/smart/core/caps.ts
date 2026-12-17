import { hasNative, isNative } from './native';

export type CapState = 'yes' | 'no' | 'app';
export interface Cap { id: string; label: string; state: CapState; note: string }

/** Real feature detection. "app" means the Android app provides it and a browser cannot. */
export function detectCaps(): Cap[] {
  const n = isNative();
  const plug = hasNative();
  const w = window as unknown as Record<string, unknown>;
  const nav = navigator as unknown as Record<string, unknown>;
  return [
    { id: 'motion', label: 'Motion sensor', state: plug || 'DeviceMotionEvent' in w ? 'yes' : 'no', note: plug ? 'Read natively by the app.' : n ? 'Needs the latest app version.' : 'Browser sensor. Data only arrives on phones and tablets.' },
    { id: 'secure', label: 'Screenshot and app-preview protection', state: plug ? 'yes' : 'app', note: plug ? 'Hides the app in recent apps and blocks screenshots.' : 'Only the Android app can do this.' },
    { id: 'proximity', label: 'Proximity sensor (pocket)', state: 'app', note: 'Browsers cannot read it. Arrives with the Android app update.' },
    { id: 'wake', label: 'Keep screen awake', state: 'wakeLock' in nav ? 'yes' : 'no', note: 'Screen Wake Lock.' },
    { id: 'notify', label: 'Notifications', state: 'Notification' in w ? 'yes' : 'no', note: n ? 'The app adds native notifications.' : 'Browser notifications, shown while the page is open.' },
    { id: 'speech', label: 'Speech recognition', state: 'SpeechRecognition' in w || 'webkitSpeechRecognition' in w ? 'yes' : 'no', note: n ? 'The app adds native voice input.' : 'Chrome only.' },
    { id: 'battery', label: 'Battery status', state: 'getBattery' in nav ? 'yes' : 'no', note: 'Not available in every browser.' },
    { id: 'vibrate', label: 'Vibration', state: 'vibrate' in nav ? 'yes' : 'no', note: 'Short feedback when privacy turns on.' },
    { id: 'fullscreen', label: 'Full screen', state: document.fullscreenEnabled ? 'yes' : 'no', note: '' },
    { id: 'clipboard', label: 'Clipboard images', state: 'clipboard' in nav ? 'yes' : 'no', note: '' },
    { id: 'screens', label: 'Multi-monitor (Screen Details)', state: 'getScreenDetails' in w ? 'yes' : 'no', note: 'Chromium on desktop only.' },
  ];
}
// yk-eof
