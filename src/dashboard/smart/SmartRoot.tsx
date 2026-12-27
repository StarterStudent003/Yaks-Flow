import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useSmart } from './core/store';
import { useDevice } from './core/device';
import { engage, release, revealAll, usePrivacy } from './privacy/engine';
import { useIdlePrivacy, useMotionPrivacy, useSecureScreen } from './runtime';
import { useNativeNotifications } from './notifications/use';
import { useWakeScheduler } from '../wake/use';
import { useHubCapture } from '../hub/feed';
import { useHeadlinesSync } from '../headlines/sync';
import VoiceButton from './voice/VoiceButton';
import WakeButton from './voice/WakeButton';
import { refreshNews } from '../news/feed';
import { useNewsSettings } from '../news/store';
import './smart.css';

const LOGO = '/yaks-logo-sm.png';

/** The balances switch: the layout re-keys the page when this changes so every amount redraws. */
export const useHideBalances = (): boolean => useSmart().hideBalances;

export function PrivacyButton() {
  const p = usePrivacy();
  return (
    <>
    <WakeButton />
    <VoiceButton />
    <button type="button" className="yk-iconbtn" aria-pressed={p.active} aria-label={p.active ? 'Show the screen' : 'Hide the screen now'}
      title={p.active ? 'Show the screen' : 'Privacy: hide the screen'} onClick={() => { if (p.active) revealAll(); else engage('manual'); }}>
      {p.active ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
    </button>
    </>
  );
}

function Overlay({ blur }: { blur: number }) {
  const p = usePrivacy();
  useEffect(() => {
    const root = document.getElementById('root');
    root?.setAttribute('inert', '');
    return () => { root?.removeAttribute('inert'); };
  }, []);
  const why = p.flip ? 'Phone is face-down. Turn it face-up to continue.' : p.shake ? 'Hidden by a shake.' : p.idle ? 'Hidden after a quiet spell.' : 'Hidden by you.';
  return createPortal(
    <div className="sm-veil" style={{ ['--sm-blur' as string]: blur + 'px' }} role="dialog" aria-modal="true" aria-label="Privacy mode">
      <div className="sm-card">
        <img src={LOGO} alt="" width={56} height={53} decoding="async" />
        <h2><Lock size={18} aria-hidden="true" /> Privacy mode</h2>
        <p>{why}</p>
        <button type="button" className="sm-reveal" autoFocus onClick={() => revealAll()}>Show the screen</button>
        <small>This hides the screen. It is not a login and not a phone lock.</small>
      </div>
    </div>,
    document.body,
  );
}

/** Mounted once inside the dashboard. Runs the privacy features and draws the privacy screen. */
export function SmartRoot() {
  const s = useSmart();
  const p = usePrivacy();
  useMotionPrivacy(s);
  useIdlePrivacy(s);
  useSecureScreen(s);
  useNativeNotifications(s);
  useWakeScheduler();
  useHubCapture();
  useHeadlinesSync();
  const newsOn = useNewsSettings().alarms;
  useEffect(() => {
    if (!newsOn) return;
    void refreshNews(false);
    const t = window.setInterval(() => { void refreshNews(false); }, 30 * 60000);
    const vis = (): void => { if (document.visibilityState === 'visible') void refreshNews(false); };
    document.addEventListener('visibilitychange', vis);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [newsOn]);
  useEffect(() => { if (!s.flipPrivacy) release('flip'); }, [s.flipPrivacy]);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-yk-privacy', p.active ? 'on' : 'off');
    return () => { root.removeAttribute('data-yk-privacy'); };
  }, [p.active]);
  const dev = useDevice(s.deviceOverride);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-yk-device', dev.kind);
    return () => { root.removeAttribute('data-yk-device'); };
  }, [dev.kind]);
  return p.active ? <Overlay blur={s.blur} /> : null;
}
// yk-eof
