import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import BrandLogo from '../../components/BrandLogo';
import { setPrefs } from '../prefs';
import {
  applyConfig, digits, disabledModule, maintenanceActive, refreshConfig, useAnnouncements, useCfg, useLoadedAt,
} from './config';
import type { Announcement, Values } from './config';
import { BY_KEY } from './registry';
import { installTilt } from './tilt';
import './cfg.css';
import './login3d.css';

const MAINT_PATH = /^\/maintainer(\/|$)/;
const AUTH_PATHS = ['/login', '/forgot-password', '/verify-2fa'];
const DISMISS_KEY = 'yk.ann.dismissed';

const readDismissed = (): string[] => {
  try {
    const v = JSON.parse(sessionStorage.getItem(DISMISS_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 50) : [];
  } catch { return []; }
};

export const fmtLeft = (ms: number): string => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return (d > 0 ? d + 'd ' : '') + hh + ':' + mm + ':' + ss;
};

function Support({ cfg }: { cfg: Values }) {
  const mail = String(cfg['brand.support_email'] || '').trim();
  const wa = digits(String(cfg['brand.support_whatsapp'] || ''));
  if (!mail && !wa) return null;
  return (
    <div className="yk-screen-links">
      {mail && <a href={'mailto:' + encodeURIComponent(mail).replace('%40', '@')}>Email support</a>}
      {wa && <a href={'https://wa.me/' + wa} target="_blank" rel="noopener noreferrer">WhatsApp support</a>}
    </div>
  );
}

function Screen({ cfg, bg, accent, logo, children }: { cfg: Values; bg: string; accent: string; logo: boolean; children: ReactNode }) {
  const name = String(cfg['brand.name'] || '');
  const tag = String(cfg['brand.tagline'] || '');
  return (
    <div className="yk-screen" role="main" style={{ ['--yk-screen-bg' as string]: bg, ['--yk-screen-accent' as string]: accent }}>
      <div className="yk-screen-card">
        {logo && <BrandLogo size="md" />}
        <span className="yk-screen-bar" aria-hidden="true" />
        {children}
        {(name || tag) && <span className="yk-screen-tag">{[name, tag].filter(Boolean).join(' · ')}</span>}
      </div>
    </div>
  );
}

export function Maintenance({ cfg, now }: { cfg: Values; now: number }) {
  const until = Date.parse(String(cfg['maintenance.until'] || ''));
  const left = Number.isFinite(until) ? until - now : NaN;
  return (
    <Screen cfg={cfg} bg={String(cfg['maintenance.bg'])} accent={String(cfg['maintenance.accent'])} logo={cfg['maintenance.show_logo'] === true}>
      <h1>{String(cfg['maintenance.title'])}</h1>
      <p>{String(cfg['maintenance.message'])}</p>
      {cfg['maintenance.show_countdown'] === true && Number.isFinite(left) && left > 0 && (
        <div className="yk-screen-count" aria-label="Time until reopening">{fmtLeft(left)}</div>
      )}
      {cfg['maintenance.show_support'] === true && <Support cfg={cfg} />}
      {cfg['maintenance.show_maint_link'] === true && <Link className="yk-screen-small" to="/maintainer/login">Maintainer sign in</Link>}
    </Screen>
  );
}

function Blocked({ cfg, reason, onOut }: { cfg: Values; reason: string; onOut: () => void }) {
  return (
    <Screen cfg={cfg} bg={String(cfg['maintenance.bg'])} accent={String(cfg['maintenance.accent'])} logo={cfg['maintenance.show_logo'] === true}>
      <h1>{String(cfg['blocked.title'])}</h1>
      <p>{String(cfg['blocked.message'])}</p>
      {reason && <p className="yk-screen-tag">{reason}</p>}
      <Support cfg={cfg} />
      <button type="button" className="yk-screen-btn" onClick={onOut}>Sign out</button>
    </Screen>
  );
}

function Closed({ cfg }: { cfg: Values }) {
  return (
    <Screen cfg={cfg} bg={String(cfg['maintenance.bg'])} accent={String(cfg['maintenance.accent'])} logo={false}>
      <h1>Switched off</h1>
      <p>{String(cfg['mod.message'])}</p>
      <div className="yk-screen-links"><Link to="/dashboard">Back to the dashboard</Link></div>
    </Screen>
  );
}

export default function AppConfig({ children }: { children: ReactNode }) {
  const cfg = useCfg();
  const anns = useAnnouncements();
  const loadedAt = useLoadedAt();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, signOut } = useAuth();
  const [blocked, setBlocked] = useState<{ on: boolean; reason: string }>({ on: false, reason: '' });
  const [now, setNow] = useState<number>(() => Date.now());
  const [dismissed, setDismissed] = useState<string[]>(readDismissed);

  useEffect(() => { applyConfig(cfg); }, [cfg]);
  useEffect(() => installTilt(), []);

  useEffect(() => {
    const name = String(cfg['brand.name'] || '').trim();
    if (name) document.title = name;
  }, [cfg]);

  // Fresh settings on start, on return to the app, and every 90 seconds.
  useEffect(() => {
    const go = () => { void refreshConfig(); };
    go();
    const t = window.setInterval(go, 90_000);
    window.addEventListener('focus', go);
    window.addEventListener('online', go);
    return () => { window.clearInterval(t); window.removeEventListener('focus', go); window.removeEventListener('online', go); };
  }, []);

  // Is this signed-in person blocked? (The database enforces it too; this only shows the screen.)
  useEffect(() => {
    if (!isAuthenticated) { setBlocked({ on: false, reason: '' }); return; }
    let live = true;
    const go = async () => {
      try {
        const { data, error } = await supabase.rpc('my_access_state');
        if (!live || error || !data || typeof data !== 'object') return;
        const r = data as { blocked?: unknown; reason?: unknown };
        setBlocked({ on: r.blocked === true, reason: typeof r.reason === 'string' ? r.reason.slice(0, 300) : '' });
      } catch { /* not installed yet, or offline */ }
    };
    void go();
    const t = window.setInterval(() => { void go(); }, 60_000);
    window.addEventListener('focus', go);
    return () => { live = false; window.clearInterval(t); window.removeEventListener('focus', go); };
  }, [isAuthenticated]);

  // Starting choices for a device that has never saved its own preferences.
  useEffect(() => {
    if (!loadedAt) return;
    try {
      if (localStorage.getItem('yk.prefs.v1') !== null || localStorage.getItem('yk.cfg.seeded') !== null) return;
      const keys = ['default.theme', 'default.density', 'default.motion'] as const;
      if (keys.every((k) => cfg[k] === BY_KEY[k].d)) return;
      setPrefs({
        theme: cfg['default.theme'] as 'light' | 'dark' | 'system',
        density: cfg['default.density'] as 'comfortable' | 'compact',
        motion: cfg['default.motion'] as 'full' | 'reduced',
      });
      localStorage.setItem('yk.cfg.seeded', '1');
    } catch { /* ignore */ }
  }, [cfg, loadedAt]);

  const idleMin = Number(cfg['access.idle_logout_min']);
  const onMaintPath = MAINT_PATH.test(pathname);
  useEffect(() => {
    if (!isAuthenticated || !(idleMin > 0) || onMaintPath) return;
    let t = 0;
    const fire = () => { void signOut().then(() => navigate('/login', { replace: true })); };
    const reset = () => { window.clearTimeout(t); t = window.setTimeout(fire, idleMin * 60_000); };
    const evs = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    evs.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => { window.clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, reset)); };
  }, [isAuthenticated, idleMin, onMaintPath, signOut, navigate]);

  const maint = maintenanceActive(cfg, now);
  const hasUntil = Boolean(String(cfg['maintenance.until'] || ''));
  useEffect(() => {
    if (!maint || !hasUntil) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [maint, hasUntil]);

  const out = useCallback(() => { void signOut().then(() => navigate('/login', { replace: true })); }, [signOut, navigate]);
  const dismiss = (id: string) => {
    const next = [...dismissed, id].slice(-50);
    setDismissed(next);
    try { sessionStorage.setItem(DISMISS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  if (maint && !onMaintPath) return <Maintenance cfg={cfg} now={now} />;
  if (blocked.on && !onMaintPath) return <Blocked cfg={cfg} reason={blocked.reason} onOut={out} />;
  if (disabledModule(cfg, pathname)) return <Closed cfg={cfg} />;

  const isAuthPage = AUTH_PATHS.includes(pathname);
  const visible: Announcement[] = onMaintPath || cfg['banner.enabled'] !== true ? [] : anns.filter((a) => {
    if (!a.active || dismissed.includes(a.id)) return false;
    const s = Date.parse(a.starts_at); const e = a.ends_at ? Date.parse(a.ends_at) : Number.NaN;
    if (Number.isFinite(s) && s > now) return false;
    if (Number.isFinite(e) && e <= now) return false;
    return a.show_on === 'all' || (a.show_on === 'login' ? isAuthPage : !isAuthPage);
  });
  const float = cfg['banner.position'] === 'bottom';
  const bar = visible.length > 0 && (
    <div className={'yk-ann-stack' + (float ? ' is-float' : '')} role="region" aria-label="Announcements">
      {visible.map((a) => (
        <div key={a.id} className={'yk-ann is-' + a.level} role={a.level === 'critical' ? 'alert' : 'status'}>
          <div className="yk-ann-body"><strong>{a.title}</strong>{a.body && <span>{a.body}</span>}</div>
          {cfg['banner.dismissible'] === true && <button type="button" onClick={() => dismiss(a.id)} aria-label="Dismiss announcement">×</button>}
        </div>
      ))}
    </div>
  );

  return (<>{!float && bar}{children}{float && bar}</>);
}
// yk-eof
