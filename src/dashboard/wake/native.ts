import { LocalNotifications } from '@capacitor/local-notifications';
import { Native, hasNative, isNative } from '../smart/core/native';
import { notifPermission, showNow } from '../smart/notifications/native';
import { BASE_ID, LAST_ID, buildWake, isWakeId } from './plan';
import type { WakeItem, WakeSettings } from './plan';

const SMALL = 'ic_stat_yaks';
const COLOR: Record<string, string> = { 'yk-wake-1': '#7544A8', 'yk-wake-2': '#00A3B8', 'yk-wake-3': '#C8192E', 'yk-wake-soft': '#8A8FA0' };
const BUDGET = 440;

let channelsDone = false;
export async function ensureWakeChannels(): Promise<void> {
  if (!isNative() || channelsDone) return;
  try {
    if (hasNative()) { await Native.createWakeChannels(); channelsDone = true; return; }
  } catch { /* an older app: fall back below */ }
  try {
    await LocalNotifications.createChannel({ id: 'yk-wake-soft', name: 'Wake up: early reminders', description: 'Gentle reminders hours before a trading session', importance: 4, visibility: 1, vibration: true });
    for (const n of [1, 2, 3]) await LocalNotifications.createChannel({ id: 'yk-wake-' + n, name: 'Wake up: session ' + n, description: 'Countdown, analysis and entry alarms', importance: 5, visibility: 1, vibration: true });
    channelsDone = true;
  } catch { /* tried again next time */ }
}

export type ExactState = 'ok' | 'needs' | 'na';
export async function exactAlarmState(): Promise<ExactState> {
  if (!isNative()) return 'na';
  try { return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted' ? 'ok' : 'needs'; } catch { return 'na'; }
}
export async function openExactAlarmSettings(): Promise<ExactState> {
  try { return (await LocalNotifications.changeExactNotificationSetting()).exact_alarm === 'granted' ? 'ok' : 'needs'; } catch { return 'na'; }
}

export async function wakePending(): Promise<number> {
  if (!isNative()) return 0;
  try { return (await LocalNotifications.getPending()).notifications.filter((n) => isWakeId(n.id)).length; } catch { return 0; }
}

const lcl = (it: WakeItem) => ({
  id: it.id, title: it.title, body: it.body, channelId: it.channel, smallIcon: SMALL, iconColor: COLOR[it.channel] ?? '#C8192E', extra: { to: it.to },
  schedule: it.at !== undefined ? { at: new Date(it.at), allowWhileIdle: true } : { on: it.on, allowWhileIdle: true },
});

/** Replaces every wake-up alarm with the current plan. Returns how many are waiting and which kind was used. */
export async function applyWake(w: WakeSettings): Promise<{ count: number; mode: 'weekly' | 'dated' | 'none' }> {
  if (!isNative() || (await notifPermission()) !== 'granted') return { count: 0, mode: 'none' };
  await ensureWakeChannels();
  const pend = (await LocalNotifications.getPending()).notifications;
  const mine = pend.filter((n) => isWakeId(n.id));
  if (mine.length > 0) await LocalNotifications.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
  const others = pend.length - mine.length;
  const devOff = -new Date().getTimezoneOffset();
  let mode: 'weekly' | 'dated' = 'weekly';
  let items = buildWake(w, Date.now(), 'weekly', devOff);
  if (others + items.length > BUDGET) { mode = 'dated'; items = buildWake(w, Date.now(), 'dated', devOff, 2); }
  if (items.length > 0) await LocalNotifications.schedule({ notifications: items.map(lcl) });
  return { count: await wakePending(), mode };
}

/** A test that rings like the real thing after `sec` seconds, so you can leave the app and listen. */
export async function testWake(sessionIdx: number, sec: number): Promise<boolean> {
  if ((await notifPermission()) !== 'granted') return false;
  const ch = 'yk-wake-' + (sessionIdx + 1);
  if (isNative()) {
    await ensureWakeChannels();
    await LocalNotifications.schedule({ notifications: [{ id: LAST_ID - sessionIdx, title: 'Wake up for trading (test)', body: 'This is how this session\'s alarm sounds.', channelId: ch, smallIcon: SMALL, iconColor: COLOR[ch], schedule: { at: new Date(Date.now() + sec * 1000), allowWhileIdle: true }, extra: { to: '/dashboard/wake-up' } }] });
    return true;
  }
  try { navigator.vibrate?.([700, 300, 700]); } catch { /* not supported */ }
  window.setTimeout(() => { void showNow('Wake up for trading (test)', 'This is how a wake-up alert looks in a browser.', '/dashboard/wake-up'); try { navigator.vibrate?.([700, 300, 700]); } catch { /* not supported */ } }, sec * 1000);
  return true;
}
export { BASE_ID };
// yk-eof
