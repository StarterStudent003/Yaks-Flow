import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useSwipe } from './design/swipe';
import { useAuth } from '../contexts/AuthContext';
import { NAV, navFor, pathFor } from './nav';
import { useWho } from './clients/who';
import { useBackNav } from './backnav';
import LiveDock from './live/LiveDock';
import { OverviewSkeleton, SectionSkeleton } from './Skeleton';
import { SKELETON_MS } from './loading';
import { useIdle } from './useIdle';
import { usePrefs, useResolvedTheme } from './prefs';
import { SESSION_MS } from './session';
import NotifyBell from './NotifyBell';
import { PrivacyButton, SmartRoot, useHideBalances } from './smart/SmartRoot';
import ToastHost from './ToastHost';
import './dashboard.css';
import './theme.css';
import './stable.css';
import './liquid.css';
import './design/blue.css';

const KEY = 'yk.sidebar.collapsed';
const LOGO = '/yaks-logo-sm.png';
const IDLE_MS = 60 * 1000; // bottom navigation becomes a bubble after 1 minute

function initialCollapsed(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v !== null) return v === '1';
  } catch { /* ignore */ }
  return window.matchMedia('(min-width: 761px) and (max-width: 1100px)').matches;
}

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState<boolean>(initialCollapsed);
  const [sheet, setSheet] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(SKELETON_MS > 0);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const prefs = usePrefs();
  const theme = useResolvedTheme(prefs.theme);
  const { idle, wake } = useIdle(IDLE_MS, sheet || !prefs.bubble);
  const leaving = useRef<boolean>(false);

  // Sign out only when the 2-hour session ends. The button lives in Settings.
  const out = useCallback(async () => {
    if (leaving.current) return;
    leaving.current = true;
    try { await signOut(); } finally { navigate('/login', { replace: true }); }
  }, [signOut, navigate]);

  useEffect(() => {
    const started = user?.last_sign_in_at ? Date.parse(user.last_sign_in_at) : NaN;
    if (!Number.isFinite(started)) return;
    const left = Math.max(started + SESSION_MS - Date.now(), 0);
    const t = window.setTimeout(() => { void out(); }, left);
    return () => window.clearTimeout(t);
  }, [user?.last_sign_in_at, out]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('yk-dash-on');
    return () => root.classList.remove('yk-dash-on');
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-yk-theme', theme);
    if (prefs.amoled && theme === 'dark') root.setAttribute('data-yk-amoled', 'on'); else root.removeAttribute('data-yk-amoled');
    return () => { root.removeAttribute('data-yk-theme'); root.removeAttribute('data-yk-amoled'); };
  }, [theme, prefs.amoled]);

  useEffect(() => {
    if (SKELETON_MS <= 0) return;
    const t = window.setTimeout(() => setLoading(false), SKELETON_MS);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => { setSheet(false); }, [pathname]);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet]);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* ignore */ }
  };

  const who = useWho();
  const navList = navFor(who.role, who.staff);
  useBackNav(sheet, () => setSheet(false));
  const current =
    navList.slice(1).find((n) => pathname === pathFor(n.slug) || pathname.startsWith(pathFor(n.slug) + '/')) ?? NAV[0];
  const isOverview = current.slug === 'overview';
  const CurrentIcon = current.icon;

  const tabs = NAV.slice(0, 4);
  const tabIndex = tabs.findIndex((n) => n.slug === current.slug);
  const liquidAt = tabIndex === -1 ? 4 : tabIndex;
  const hideBalances = useHideBalances();
  const dockSwipe = useSwipe({ up: () => setSheet(true) });
  const sheetSwipe = useSwipe({ down: () => setSheet(false), needTop: true });
  const initial = ((profile?.full_name || user?.email || '?').trim().charAt(0) || '?').toUpperCase();

  return (
    <div className={'yk-dash' + (collapsed ? ' is-collapsed' : '')} data-theme={theme} data-amoled={prefs.amoled && theme === 'dark' ? 'on' : 'off'} data-liquid={prefs.liquid ? 'on' : 'off'} data-density={prefs.density} data-motion={prefs.motion}>
      <aside className="yk-side" aria-label="Sidebar">
        <div className="yk-brand">
          <img className="yk-logo" src={LOGO} alt="Yaks Trading Flow" width={176} height={165} decoding="async" />
        </div>
        <nav className="yk-nav" aria-label="Main navigation">
          {navList.map((n) => {
            const Icon = n.icon;
            return (
              <NavLink key={n.slug} to={pathFor(n.slug)} end={n.slug === 'overview'} title={n.label}
                className={({ isActive }) => 'yk-link yk-t-' + n.tone + (isActive ? ' is-active' : '')}>
                <Icon size={20} aria-hidden="true" />
                <span className="yk-link-text">{n.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <div className="yk-col">
        {loading && (
          <div className="yk-progress" aria-hidden="true">
            <span style={{ animationDuration: SKELETON_MS + 'ms' }} />
          </div>
        )}

        <header className="yk-top">
          <button type="button" className="yk-iconbtn yk-desktop-only" onClick={toggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <Menu size={20} aria-hidden="true" />
          </button>
          <img className="yk-top-logo yk-mobile-only" src={LOGO} alt="Yaks Trading Flow" width={40} height={38} decoding="async" />
          <strong className="yk-top-title">{current.label}</strong>
          <Link to="/dashboard/daily-setup" className="yk-btn">New setup</Link>
          <PrivacyButton />
          <NotifyBell />
          <Link to="/dashboard/settings" className="yk-avatar" aria-label="Settings and profile" title="Settings">{initial}</Link>
        </header>

        <ToastHost />
        <main className="yk-main" aria-busy={loading}>
          {loading ? (isOverview ? <OverviewSkeleton /> : <SectionSkeleton />) : <Outlet key={hideBalances ? 'masked' : 'open'} />}
        </main>

        <footer className="yk-foot">
          Powered by{' '}
          <a href="https://www.yalerima.com.ng" target="_blank" rel="noopener noreferrer">Yalerima Technologies Limited</a>
        </footer>
      </div>

      <nav className={'yk-dock yk-mobile-only' + (idle ? ' is-bubble' : '')} aria-label="Primary" {...dockSwipe}>
        <div className="yk-dock-tabs" inert={idle}>
          <span className="yk-liquid" aria-hidden="true" style={{ transform: 'translateX(' + liquidAt * 100 + '%)' }} />
          {tabs.map((n) => {
            const Icon = n.icon;
            return (
              <NavLink key={n.slug} to={pathFor(n.slug)} end={n.slug === 'overview'}
                className={({ isActive }) => 'yk-dtab' + (isActive ? ' is-active' : '')}>
                <Icon size={22} aria-hidden="true" />
                <span>{n.short}</span>
              </NavLink>
            );
          })}
          <button type="button" className={'yk-dtab' + (tabIndex === -1 ? ' is-active' : '')} onClick={() => setSheet(true)}>
            <Menu size={22} aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
        <button type="button" className="yk-dock-bubble" onClick={wake} inert={!idle}
          aria-label="Open navigation">
          <CurrentIcon size={26} aria-hidden="true" />
        </button>
      </nav>

      <SmartRoot />

      <LiveDock />
      {sheet && (
        <div className="yk-sheet-wrap yk-mobile-only" role="dialog" aria-modal="true" aria-label="All sections">
          <button type="button" className="yk-scrim" aria-label="Close menu" onClick={() => setSheet(false)} />
          <div className="yk-sheet" {...sheetSwipe}>
            <div className="yk-grab" aria-hidden="true" />
            <div className="yk-sheet-head"><strong>All sections</strong><button type="button" className="yk-iconbtn" aria-label="Close menu" onClick={() => setSheet(false)}><X size={20} aria-hidden="true" /></button></div>
            <div className="yk-sheet-grid">
              {navList.map((n) => {
                const Icon = n.icon;
                return (
                  <NavLink key={n.slug} to={pathFor(n.slug)} end={n.slug === 'overview'}
                    className={({ isActive }) => 'yk-app yk-t-' + n.tone + (isActive ? ' is-active' : '')}>
                    <span className="yk-ico"><Icon size={22} aria-hidden="true" /></span>
                    <span>{n.short}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
// yk-eof
