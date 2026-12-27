import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pill, Seg, Switch } from '../kit';
import { usePrefs } from '../prefs';
import { DEFAULT_SMART, resetSmart, setSmart, useSmart } from './core/store';
import type { DeviceOverride, ShakeStrength } from './core/store';
import { KIND_LABEL, useDevice } from './core/device';
import { detectCaps } from './core/caps';
import { hasNative, isNative } from './core/native';
import { engage } from './privacy/engine';
import { notifPermission, pendingCount, requestNotifPermission, testIn } from './notifications/native';
import type { PermState } from './notifications/native';
import { micState, requestMic, voiceSupported } from './voice/listen';
import { speak, stopSpeaking } from './voice/speak';
import type { MicState } from './voice/listen';
import { ensureMotionPermission, useSensorStatus } from './runtime';
import type { SensorStatus } from './runtime';

const SENSOR_TEXT: Record<SensorStatus, { tone: 'ok' | 'warn' | 'bad' | 'info'; text: string }> = {
  off: { tone: 'info', text: 'Off' },
  starting: { tone: 'info', text: 'Starting' },
  running: { tone: 'ok', text: 'Receiving motion data' },
  'no-data': { tone: 'warn', text: 'No motion data arriving on this device' },
  denied: { tone: 'bad', text: 'Permission denied' },
  unsupported: { tone: 'bad', text: 'No motion sensor' },
  'needs-update': { tone: 'warn', text: 'Needs the latest Android app version' },
};

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="yk-kv"><span>{k}</span><strong>{children}</strong></div>;
}

const permTone = (p: PermState | MicState): 'ok' | 'warn' | 'bad' => (p === 'granted' ? 'ok' : p === 'prompt' ? 'warn' : 'bad');
const permText = (p: PermState | MicState): string => (p === 'granted' ? 'Allowed' : p === 'denied' ? 'Blocked' : p === 'prompt' ? 'Not asked yet' : 'Not supported here');

export default function SmartSettings() {
  const s = useSmart();
  const prefs = usePrefs();
  const dev = useDevice(s.deviceOverride);
  const sensor = useSensorStatus();
  const caps = useMemo(() => detectCaps(), []);
  const [msg, setMsg] = useState<string>('');
  const [confirm, setConfirm] = useState<boolean>(false);
  const native = isNative();
  const plug = hasNative();
  const [np, setNp] = useState<PermState>('prompt');
  const [mp, setMp] = useState<MicState>('prompt');
  const [vOk, setVOk] = useState<boolean>(true);
  const [waiting, setWaiting] = useState<number>(0);
  const [note, setNote] = useState<string>('');
  const refresh = useCallback(async () => { setNp(await notifPermission()); setMp(await micState()); setVOk(await voiceSupported()); setWaiting(await pendingCount()); }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { const t = window.setTimeout(() => { void pendingCount().then(setWaiting); }, 1800); return () => window.clearTimeout(t); },
    [s.remPremarket, s.remPremarketTime, s.remWeekdaysOnly, s.remEvents, s.remEventLead, s.quietOn, s.quietFrom, s.quietTo, np]);

  const allowNotifs = async () => {
    setNote('');
    const r = await requestNotifPermission();
    setNp(r);
    if (r === 'granted') setSmart({ nativeAlerts: true });
    else if (r === 'denied') setNote(native ? 'Notifications are blocked. Open Android Settings, Apps, Yaks Trading Flow, Notifications and allow them.' : 'Notifications are blocked for this site in the browser settings.');
  };
  const sendTest = async () => {
    setNote('');
    const sent = await testIn(5);
    setNote(sent ? 'A test notification will arrive in 5 seconds. Leave the app to see it.' : 'Allow notifications first.');
  };
  const voiceToggle = async (on: boolean) => {
    setNote('');
    if (on) {
      if (!(await voiceSupported())) { setNote('This device has no speech recognition service.'); return; }
      const m = await requestMic();
      setMp(m);
      if (m !== 'granted') { setNote('The microphone was not allowed, so voice commands stay off.'); return; }
    }
    setSmart({ voiceOn: on });
  };

  const wakeToggle = async (on: boolean) => {
    setNote('');
    if (on) {
      const m = await requestMic();
      setMp(m);
      if (m !== 'granted') { setNote('The microphone was not allowed, so Hey Yaks stays off.'); return; }
    }
    setSmart({ wakeOn: on });
  };

  const motionToggle = async (key: 'flipPrivacy' | 'shakePrivacy', on: boolean) => {
    setMsg('');
    if (on) {
      const p = await ensureMotionPermission();
      if (p === 'denied') { setMsg('The device did not allow motion sensor access, so this stays off. You can allow it in the browser or system settings and try again.'); return; }
    }
    setSmart({ [key]: on });
  };

  const st = SENSOR_TEXT[sensor];
  const modes = [prefs.theme === 'system' ? 'Theme follows the device' : prefs.theme === 'dark' ? 'Dark theme' : 'Light theme', prefs.amoled ? 'AMOLED black' : null, prefs.liquid ? 'Liquid glass' : null, prefs.density === 'compact' ? 'Compact density' : 'Comfortable density', prefs.motion === 'reduced' ? 'Reduced motion' : 'Full motion'].filter(Boolean).join(', ');

  return (
    <>
      <p className="sm-note">Everything here uses real device features. If this device or browser cannot do something, it says so and stays off. Settings are saved on this device only.</p>

      <h3 className="sm-h">This device</h3>
      <Row k="Detected as">{KIND_LABEL[dev.detected]}</Row>
      <Row k="Using">{KIND_LABEL[dev.kind]}{s.deviceOverride !== 'auto' ? ' (set by you)' : ''}</Row>
      <Row k="Window">{dev.width} × {dev.height} px, {dev.portrait ? 'portrait' : 'landscape'}</Row>
      <Row k="Screen">{dev.screenW} × {dev.screenH} px at {dev.dpr}x</Row>
      <Row k="Input">{dev.touch ? 'Touch' : 'No touch'}{dev.finePointer ? ', mouse or trackpad' : ''}</Row>
      <Row k="Running in">{native ? 'Yaks Android app' : 'Web browser'} ({dev.browser})</Row>
      <p className="sm-note">The type is worked out from the window size and the input devices, not from the browser name. A laptop and a desktop can only be told apart by window size, so this is an estimate. Change it if it is wrong.</p>
      <div style={{ marginTop: 8 }}>
        <Seg<DeviceOverride> label="Device profile" value={s.deviceOverride} onChange={(v) => setSmart({ deviceOverride: v })}
          options={[{ value: 'auto', label: 'Auto' }, { value: 'phone', label: 'Phone' }, { value: 'tablet', label: 'Tablet' }, { value: 'laptop', label: 'Laptop' }, { value: 'desktop', label: 'Desktop' }, { value: 'ultrawide', label: 'Ultrawide' }]} />
      </div>

      <h3 className="sm-h">What this device can do</h3>
      <ul className="sm-caps">
        {caps.map((c) => (
          <li key={c.id}>
            <span><strong>{c.label}</strong>{c.note && <small>{c.note}</small>}</span>
            <Pill tone={c.state === 'yes' ? 'ok' : c.state === 'app' ? 'info' : 'warn'}>{c.state === 'yes' ? 'Available' : c.state === 'app' ? 'Android app only' : 'Not available'}</Pill>
          </li>
        ))}
      </ul>

      <h3 className="sm-h">Privacy</h3>
      <p className="sm-note">Privacy mode covers the screen so balances, profit and loss, and messages cannot be read over your shoulder. It is not a login and not a replacement for your phone's screen lock.</p>
      <div className="yk-actions" style={{ marginTop: 10 }}>
        <button type="button" className="yk-btn" onClick={() => engage('manual')}>Hide the screen now</button>
      </div>
      <Switch checked={s.hideBalances} onChange={(v) => setSmart({ hideBalances: v })} label="Hide balances and amounts"
        hint="Shows •••• instead of money amounts in Finance, Journal, Risk, Reports and the Overview." />
      <label className="yk-field" style={{ marginTop: 8 }}>
        <span className="yk-flabel">Blur strength: {s.blur}px</span>
        <input className="sm-range" type="range" min={8} max={28} step={1} value={s.blur} aria-label="Blur strength" onChange={(e) => setSmart({ blur: Number(e.target.value) })} />
      </label>

      <Switch checked={s.flipPrivacy} onChange={(v) => { void motionToggle('flipPrivacy', v); }} label="Flip to privacy"
        hint="Lay the phone face-down on a flat surface and the screen hides. Turn it face-up and it returns." />
      {s.flipPrivacy && (
        <div className="sm-sub">
          <span className="yk-flabel">Hold face-down for</span>
          <Seg<string> label="Hold time" value={String(s.flipSeconds)} onChange={(v) => setSmart({ flipSeconds: Number(v) })}
            options={[{ value: '1', label: '1 s' }, { value: '2', label: '2 s' }, { value: '3', label: '3 s' }, { value: '5', label: '5 s' }]} />
        </div>
      )}
      <Switch checked={s.shakePrivacy} onChange={(v) => { void motionToggle('shakePrivacy', v); }} label="Shake to privacy"
        hint="A deliberate shake hides the screen. A shake never deletes or sends anything." />
      {s.shakePrivacy && (
        <div className="sm-sub">
          <span className="yk-flabel">Shake strength</span>
          <Seg<ShakeStrength> label="Shake strength" value={s.shakeStrength} onChange={(v) => setSmart({ shakeStrength: v })}
            options={[{ value: 'gentle', label: 'Gentle' }, { value: 'normal', label: 'Normal' }, { value: 'firm', label: 'Firm' }]} />
        </div>
      )}
      {(s.flipPrivacy || s.shakePrivacy) && (
        <div style={{ marginTop: 6 }}>
          <Pill tone={st.tone}>Motion sensor: {st.text}</Pill>
          <p className="sm-note">If the sensor does not work on this device, use the eye button at the top of every page. The screen always has a Show button as well.</p>
        </div>
      )}
      {msg && <div className="sm-msg" role="alert">{msg}</div>}

      <Switch checked={s.idlePrivacy} onChange={(v) => setSmart({ idlePrivacy: v })} label="Hide after inactivity" hint="Covers the screen when nobody touches it for a while." />
      {s.idlePrivacy && (
        <div className="sm-sub">
          <span className="yk-flabel">Hide after</span>
          <Seg<string> label="Inactivity time" value={String(s.idleMinutes)} onChange={(v) => setSmart({ idleMinutes: Number(v) })}
            options={[{ value: '1', label: '1 min' }, { value: '2', label: '2 min' }, { value: '5', label: '5 min' }, { value: '10', label: '10 min' }, { value: '30', label: '30 min' }]} />
        </div>
      )}
      <Switch checked={s.protectPreview} onChange={(v) => setSmart({ protectPreview: v })} label="Protect screenshots and recent apps"
        hint={plug ? 'Blocks screenshots and hides the app in the recent-apps list. Screen recordings are blocked too.' : native ? 'Needs the latest Android app version.' : 'Only the Android app can do this.'} />
      {s.protectPreview && !plug && <p className="sm-note">This setting is saved but has no effect until you run the latest Android app.</p>}

      <h3 className="sm-h">Display modes</h3>
      <Row k="Now using">{modes}</Row>
      <p className="sm-note">Theme, AMOLED, liquid glass, density and motion are under Appearance.</p>

      <h3 className="sm-h">Notifications</h3>
      <p className="sm-note">{native ? 'System notifications on your phone.' : 'Browser notifications. Install the Android app for system notifications.'} You are always asked first, and you can turn each kind off here.</p>
      <div className="sm-row">
        <Pill tone={permTone(np)}>{permText(np)}</Pill>
        {np !== 'granted' && np !== 'unsupported' && <button type="button" className="yk-btn" onClick={() => { void allowNotifs(); }}>Allow notifications</button>}
        {np === 'granted' && <button type="button" className="yk-btn" onClick={() => { void sendTest(); }}>Send a test in 5 seconds</button>}
      </div>
      <Switch checked={s.nativeAlerts} onChange={(v) => setSmart({ nativeAlerts: v })} label="Alerts when the app is in the background"
        hint="Limit alerts, warnings, forum messages and mentions. Alerts that happen while the app is fully closed need push, which is the next update." />
      <Switch checked={s.remPremarket} onChange={(v) => setSmart({ remPremarket: v })} label="Pre-market routine reminder" hint="A reminder at the same time each day, even when the app is closed." />
      {s.remPremarket && (
        <div className="sm-sub">
          <label className="yk-field"><span className="yk-flabel">Reminder time</span>
            <input className="yk-in sm-time" type="time" value={s.remPremarketTime} onChange={(e) => { if (e.target.value) setSmart({ remPremarketTime: e.target.value }); }} /></label>
          <Switch checked={s.remWeekdaysOnly} onChange={(v) => setSmart({ remWeekdaysOnly: v })} label="Weekdays only" />
        </div>
      )}
      <Switch checked={s.remEvents} onChange={(v) => setSmart({ remEvents: v })} label="Remind me before my market events" hint="Uses the events you add in Market Intelligence, for the next 14 days." />
      {s.remEvents && (
        <div className="sm-sub">
          <span className="yk-flabel">Remind me</span>
          <Seg<string> label="Event reminder lead" value={String(s.remEventLead)} onChange={(v) => setSmart({ remEventLead: Number(v) })}
            options={[{ value: '5', label: '5 min before' }, { value: '15', label: '15 min' }, { value: '30', label: '30 min' }, { value: '60', label: '1 hour' }]} />
        </div>
      )}
      <Switch checked={s.quietOn} onChange={(v) => setSmart({ quietOn: v })} label="Quiet hours" hint="No system notifications and no reminders in this window. Alerts still appear in the bell." />
      {s.quietOn && (
        <div className="sm-sub">
          <div className="sm-row">
            <label className="yk-field"><span className="yk-flabel">From</span><input className="yk-in sm-time" type="time" value={s.quietFrom} onChange={(e) => { if (e.target.value) setSmart({ quietFrom: e.target.value }); }} /></label>
            <label className="yk-field"><span className="yk-flabel">Until</span><input className="yk-in sm-time" type="time" value={s.quietTo} onChange={(e) => { if (e.target.value) setSmart({ quietTo: e.target.value }); }} /></label>
          </div>
        </div>
      )}
      {native && <p className="sm-note">{waiting} reminder{waiting === 1 ? '' : 's'} scheduled on this phone.</p>}

      <h3 className="sm-h">Read aloud</h3>
      <p className="sm-note">New notifications are spoken out loud while the app is open, and news alarms are read each time they ring. When the app is closed, the phone still rings and vibrates, but Android cannot speak the text for us.</p>
      <Switch checked={s.speakOn} onChange={(v) => { setSmart({ speakOn: v }); if (!v) void stopSpeaking(); }} label="Read notifications aloud"
        hint="Uses the voice already on your phone. Nothing is sent anywhere." />
      {s.speakOn && (
        <div className="sm-sub">
          <span className="yk-flabel">What to read</span>
          <Seg<'all' | 'important'> label="What to read" value={s.speakScope} onChange={(v) => setSmart({ speakScope: v })}
            options={[{ value: 'all', label: 'Everything' }, { value: 'important', label: 'Important only' }]} />
          <Switch checked={s.speakNews} onChange={(v) => setSmart({ speakNews: v })} label="Read big news alarms" hint="High-impact news is read loudly and repeats with each reminder." />
          <span className="yk-flabel">Speed</span>
          <Seg<'slow' | 'normal' | 'fast'> label="Speaking speed" value={s.speakRate} onChange={(v) => setSmart({ speakRate: v })}
            options={[{ value: 'slow', label: 'Slow' }, { value: 'normal', label: 'Normal' }, { value: 'fast', label: 'Fast' }]} />
          <div className="sm-row">
            <button type="button" className="yk-btn" onClick={() => { void speak('High impact news. U S C P I, in five minutes. Get ready.', { lang: s.voiceLang, rate: s.speakRate, flush: true }); }}>Test the voice</button>
            <button type="button" className="yk-btn" onClick={() => { void stopSpeaking(); }}>Stop</button>
          </div>
          <p className="sm-note">If you hear nothing, raise the media volume. Android reads aloud on the media volume, not the ringer.</p>
        </div>
      )}

      <h3 className="sm-h">Voice</h3>
      <p className="sm-note">The microphone is used for voice commands here and for voice notes in the forum. It listens only when you tap, unless you switch on Hey Yaks below.</p>
      <div className="sm-row">
        <Pill tone={permTone(mp)}>Microphone: {permText(mp)}</Pill>
        {mp !== 'granted' && <button type="button" className="yk-btn" onClick={() => { void requestMic().then((m) => { setMp(m); if (m === 'denied') setNote(native ? 'The microphone is blocked. Open Android Settings, Apps, Yaks Trading Flow, Permissions and allow it.' : 'The microphone is blocked for this site in the browser settings.'); }); }}>Allow microphone</button>}
      </div>
      <Switch checked={s.voiceOn} onChange={(v) => { void voiceToggle(v); }} label="Voice commands"
        hint={vOk ? 'Adds a microphone button at the top. Tap it and say a command.' : 'Speech recognition is not available on this device.'} />
      {s.voiceOn && (
        <div className="sm-sub">
          <span className="yk-flabel">Language</span>
          <Seg<'en-US' | 'en-GB' | 'en-NG'> label="Voice language" value={s.voiceLang} onChange={(v) => setSmart({ voiceLang: v })}
            options={[{ value: 'en-US', label: 'English (US)' }, { value: 'en-GB', label: 'English (UK)' }, { value: 'en-NG', label: 'English (Nigeria)' }]} />
          <Switch checked={s.wakeOn} onChange={(v) => { void wakeToggle(v); }} label="Hey Yaks (hands-free)"
            hint="Say Hey Yaks, then a command, without touching the screen. Works while the app is open on screen. Nothing is recorded or saved." />
          {s.wakeOn && (
            <p className="sm-note">An ear icon at the top shows it is listening. Tap it to pause. Say: "Hey Yaks, play Bloomberg", "Hey Yaks, open Finance", "Hey Yaks, read the news", "Hey Yaks, close the video", "Hey Yaks, lock the app". While it listens, Android may make its small listening sound, and it uses some battery. It stops when the app is off screen or locked.</p>
          )}
          <ul className="sm-ex">
            <li>"Open Daily Setup", "Open Analysis Perfecta", "Open my journal"</li>
            <li>"Show my trading accounts", "Open Finance", "Show today's economic calendar"</li>
            <li>"Play Bloomberg", "Play CNBC", "Watch live news", "Close the video"</li>
            <li>"Hide my balances", "Hide the screen", "Lock the app", "Go back"</li>
          </ul>
          <p className="sm-note">Voice only opens pages, plays the live news, reads aloud, hides things and locks the app. It cannot reveal balances, save, send, move, buy, sell or delete anything.</p>
        </div>
      )}
      {note && <div className="sm-msg" role="status">{note}</div>}

      <h3 className="sm-h">More on the way</h3>
      <p className="sm-note">Keep screen awake, pocket protection, one-handed mode, gestures, push notifications for a closed app and the large-screen workspace arrive in the next Smart Experience updates. They will appear here when they work.</p>

      <h3 className="sm-h">Reset</h3>
      {!confirm ? (
        <div className="yk-actions"><button type="button" className="yk-btn" onClick={() => setConfirm(true)}>Reset Smart Experience settings</button></div>
      ) : (
        <div className="yk-actions">
          <button type="button" className="yk-btn" onClick={() => { resetSmart(); setConfirm(false); setMsg(''); }}>Yes, reset to defaults</button>
          <button type="button" className="yk-btn" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      )}
      <p className="sm-note">Defaults: everything off, blur {DEFAULT_SMART.blur}px, device profile Auto.</p>
    </>
  );
}
// yk-eof
