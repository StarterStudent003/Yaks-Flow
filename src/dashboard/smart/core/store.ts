import { createPersisted } from '../../persist';

export type DeviceOverride = 'auto' | 'phone' | 'tablet' | 'laptop' | 'desktop' | 'ultrawide';
export type ShakeStrength = 'gentle' | 'normal' | 'firm';

export interface SmartSettings {
  deviceOverride: DeviceOverride;
  hideBalances: boolean;
  blur: number;
  flipPrivacy: boolean;
  flipSeconds: number;
  shakePrivacy: boolean;
  shakeStrength: ShakeStrength;
  idlePrivacy: boolean;
  idleMinutes: number;
  protectPreview: boolean;
  nativeAlerts: boolean;
  remPremarket: boolean;
  remPremarketTime: string;
  remWeekdaysOnly: boolean;
  remEvents: boolean;
  remEventLead: number;
  quietOn: boolean;
  quietFrom: string;
  quietTo: string;
  voiceOn: boolean;
  wakeOn: boolean;
  voiceLang: 'en-US' | 'en-GB' | 'en-NG';
  speakOn: boolean;
  speakScope: 'all' | 'important';
  speakNews: boolean;
  speakRate: 'slow' | 'normal' | 'fast';
}

export const DEFAULT_SMART: SmartSettings = {
  deviceOverride: 'auto',
  hideBalances: false,
  blur: 16,
  flipPrivacy: false,
  flipSeconds: 2,
  shakePrivacy: false,
  shakeStrength: 'normal',
  idlePrivacy: false,
  idleMinutes: 5,
  protectPreview: false,
  nativeAlerts: false,
  remPremarket: false,
  remPremarketTime: '07:30',
  remWeekdaysOnly: true,
  remEvents: false,
  remEventLead: 15,
  quietOn: false,
  quietFrom: '22:00',
  quietTo: '06:00',
  voiceOn: false,
  wakeOn: false,
  voiceLang: 'en-US',
  speakOn: true,
  speakScope: 'all',
  speakNews: true,
  speakRate: 'normal',
};

const pick = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const hhmm = (v: unknown, d: string): string => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d);
const num = (v: unknown, lo: number, hi: number, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d;

const store = createPersisted<SmartSettings>('yk.smart.v1', () => ({ ...DEFAULT_SMART }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const d = DEFAULT_SMART;
  return {
    deviceOverride: pick(r.deviceOverride, ['auto', 'phone', 'tablet', 'laptop', 'desktop', 'ultrawide'] as const, d.deviceOverride),
    hideBalances: bool(r.hideBalances, d.hideBalances),
    blur: num(r.blur, 8, 28, d.blur),
    flipPrivacy: bool(r.flipPrivacy, d.flipPrivacy),
    flipSeconds: num(r.flipSeconds, 1, 5, d.flipSeconds),
    shakePrivacy: bool(r.shakePrivacy, d.shakePrivacy),
    shakeStrength: pick(r.shakeStrength, ['gentle', 'normal', 'firm'] as const, d.shakeStrength),
    idlePrivacy: bool(r.idlePrivacy, d.idlePrivacy),
    idleMinutes: num(r.idleMinutes, 1, 30, d.idleMinutes),
    protectPreview: bool(r.protectPreview, d.protectPreview),
    nativeAlerts: bool(r.nativeAlerts, d.nativeAlerts),
    remPremarket: bool(r.remPremarket, d.remPremarket),
    remPremarketTime: hhmm(r.remPremarketTime, d.remPremarketTime),
    remWeekdaysOnly: bool(r.remWeekdaysOnly, d.remWeekdaysOnly),
    remEvents: bool(r.remEvents, d.remEvents),
    remEventLead: [5, 15, 30, 60].includes(r.remEventLead as number) ? (r.remEventLead as number) : d.remEventLead,
    quietOn: bool(r.quietOn, d.quietOn),
    quietFrom: hhmm(r.quietFrom, d.quietFrom),
    quietTo: hhmm(r.quietTo, d.quietTo),
    voiceOn: bool(r.voiceOn, d.voiceOn),
    wakeOn: bool(r.wakeOn, d.wakeOn),
    voiceLang: pick(r.voiceLang, ['en-US', 'en-GB', 'en-NG'] as const, d.voiceLang),
    speakOn: bool(r.speakOn, d.speakOn),
    speakScope: pick(r.speakScope, ['all', 'important'] as const, d.speakScope),
    speakNews: bool(r.speakNews, d.speakNews),
    speakRate: pick(r.speakRate, ['slow', 'normal', 'fast'] as const, d.speakRate),
  };
});

export const useSmart = store.use;
export const getSmart = store.get;
export function setSmart(patch: Partial<SmartSettings>): void { store.set((p) => ({ ...p, ...patch })); }
export function resetSmart(): void { store.set({ ...DEFAULT_SMART }); }
// yk-eof
