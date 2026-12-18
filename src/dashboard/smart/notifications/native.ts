import { LocalNotifications } from '@capacitor/local-notifications';
import type { PluginListenerHandle } from '@capacitor/core';
import { Native, hasNative, isNative } from '../core/native';
import type { PlanItem } from './plan';

export type PermState = 'granted' | 'denied' | 'prompt' | 'unsupported';

const webOk = (): boolean => typeof Notification !== 'undefined';
const mapState = (v: string): PermState => (v === 'granted' ? 'granted' : v === 'denied' ? 'denied' : 'prompt');

export async function notifPermission(): Promise<PermState> {
  try {
    if (isNative()) return mapState((await LocalNotifications.checkPermissions()).display);
    return webOk() ? mapState(Notification.permission === 'default' ? 'prompt' : Notification.permission) : 'unsupported';
  } catch { return 'unsupported'; }
}

/** Asks the system for permission. Only ever called from a tap. */
export async function requestNotifPermission(): Promise<PermState> {
  try {
    if (isNative()) return mapState((await LocalNotifications.requestPermissions()).display);
    if (!webOk()) return 'unsupported';
    return mapState(await Notification.requestPermission());
  } catch { return 'unsupported'; }
}

let channelsDone = false;
export async function ensureChannels(): Promise<void> {
  if (!isNative() || channelsDone) return;
  try {
    await LocalNotifications.createChannel({ id: 'yk-alerts', name: 'Alerts', description: 'Limit alerts, warnings and forum messages', importance: 4, visibility: 0, vibration: true });
    await LocalNotifications.createChannel({ id: 'yk-reminders', name: 'Reminders', description: 'Pre-market routine and market events', importance: 3, visibility: 0, vibration: true });
    channelsDone = true;
  } catch { /* channels are created again next time */ }
}

const SMALL = 'ic_stat_yaks';
/** Alarms and reminders the app owns: everything below 200000 and from 1000000 up. */
const ours = (id: number): boolean => id < 200000 || id >= 1000000;

/** The loud channel for high-impact news (alarm sound, long vibration) and a softer one. */
export async function ensureNewsChannels(): Promise<void> {
  if (!isNative()) return;
  try {
    if (hasNative()) { await Native.createNewsChannels(); return; }
    await LocalNotifications.createChannel({ id: 'yk-news-alarm', name: 'News alarms (high impact)', description: 'High-impact news', importance: 5, visibility: 1, vibration: true });
    await LocalNotifications.createChannel({ id: 'yk-news-soft', name: 'News reminders', description: 'Medium and low impact news', importance: 4, visibility: 1, vibration: true });
  } catch { /* created again next time */ }
}

/** A loud test: rings like a real high-impact alarm after `sec` seconds. */
export async function testNewsAlarm(sec: number): Promise<boolean> {
  if ((await notifPermission()) !== 'granted') return false;
  if (isNative()) {
    await ensureNewsChannels();
    await LocalNotifications.schedule({ notifications: [{ id: 299998, title: 'NEWS NOW: USD CPI m/m (test)', body: 'HIGH IMPACT · This is how a real news alarm sounds.', channelId: 'yk-news-alarm', smallIcon: SMALL, iconColor: '#C8192E', schedule: { at: new Date(Date.now() + sec * 1000), allowWhileIdle: true }, extra: { to: '/dashboard/news' } }] });
    return true;
  }
  try { navigator.vibrate?.([800, 300, 800, 300, 1200]); } catch { /* not supported */ }
  window.setTimeout(() => { try { new Notification('NEWS NOW: USD CPI m/m (test)', { body: 'HIGH IMPACT · This is how a news alert looks in a browser.', icon: '/yaks-logo-sm.png' }); navigator.vibrate?.([800, 300, 800, 300, 1200]); } catch { /* ignore */ } }, sec * 1000);
  return true;
}
let seq = 0;

/** Shows a notification now (used while the app is in the background). */
export async function showNow(title: string, body: string, to?: string): Promise<void> {
  if ((await notifPermission()) !== 'granted') return;
  if (isNative()) {
    await ensureChannels();
    seq = (seq + 1) % 90000;
    await LocalNotifications.schedule({ notifications: [{ id: 200000 + seq, title, body, channelId: 'yk-alerts', smallIcon: SMALL, iconColor: '#C8192E', schedule: { at: new Date(Date.now() + 400), allowWhileIdle: true }, extra: { to: to ?? '' } }] });
    return;
  }
  try { const n = new Notification(title, { body, icon: '/yaks-logo-sm.png' }); n.onclick = () => { window.focus(); if (to) window.location.assign(to); }; } catch { /* some browsers need a service worker */ }
}

/** Test: arrives after `sec` seconds, so the person can leave the app first. */
export async function testIn(sec: number): Promise<boolean> {
  if ((await notifPermission()) !== 'granted') return false;
  if (isNative()) {
    await ensureChannels();
    await LocalNotifications.schedule({ notifications: [{ id: 299999, title: 'Yaks Trading Flow', body: 'Notifications are working on this device.', channelId: 'yk-alerts', smallIcon: SMALL, iconColor: '#C8192E', schedule: { at: new Date(Date.now() + sec * 1000), allowWhileIdle: true }, extra: { to: '/dashboard/settings' } }] });
    return true;
  }
  window.setTimeout(() => { try { new Notification('Yaks Trading Flow', { body: 'Notifications are working in this browser.', icon: '/yaks-logo-sm.png' }); } catch { /* ignore */ } }, sec * 1000);
  return true;
}

/** Replaces every reminder the app owns with the planned ones. Returns how many are waiting. */
export async function applyPlan(plan: PlanItem[]): Promise<number> {
  if (!isNative()) return 0;
  if ((await notifPermission()) !== 'granted') return 0;
  await ensureChannels();
  await ensureNewsChannels();
  const pend = await LocalNotifications.getPending();
  const mine = pend.notifications.filter((n) => ours(n.id));
  if (mine.length > 0) await LocalNotifications.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
  if (plan.length > 0) {
    await LocalNotifications.schedule({
      notifications: plan.map((p) => ({
        id: p.id, title: p.title, body: p.body, channelId: p.channel, smallIcon: SMALL, iconColor: '#C8192E', extra: { to: p.to },
        schedule: p.at !== undefined ? { at: new Date(p.at), allowWhileIdle: true } : { on: p.on, allowWhileIdle: true },
      })),
    });
  }
  return (await LocalNotifications.getPending()).notifications.filter((n) => ours(n.id)).length;
}

export async function pendingCount(): Promise<number> {
  if (!isNative()) return 0;
  try { return (await LocalNotifications.getPending()).notifications.filter((n) => ours(n.id)).length; } catch { return 0; }
}

export async function onTap(fn: (to: string) => void): Promise<PluginListenerHandle | null> {
  if (!isNative()) return null;
  try {
    return await LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
      const to = (e.notification.extra as { to?: string } | undefined)?.to;
      if (typeof to === 'string' && to.startsWith('/dashboard')) fn(to);
    });
  } catch { return null; }
}

/** Fires when a scheduled notification arrives while the app is open. */
export async function onReceive(fn: (title: string, body: string, channel: string) => void): Promise<PluginListenerHandle | null> {
  if (!isNative()) return null;
  try {
    return await LocalNotifications.addListener('localNotificationReceived', (n) => {
      fn(String(n.title ?? ''), String(n.body ?? ''), String((n as { channelId?: string }).channelId ?? ''));
    });
  } catch { return null; }
}
// yk-eof
