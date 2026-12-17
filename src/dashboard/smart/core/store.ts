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
};

const pick = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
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
  };
});

export const useSmart = store.use;
export const getSmart = store.get;
export function setSmart(patch: Partial<SmartSettings>): void { store.set((p) => ({ ...p, ...patch })); }
export function resetSmart(): void { store.set({ ...DEFAULT_SMART }); }
// yk-eof
