import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Menu, User, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { navFor, pathFor } from '../nav';
import { useWho } from '../clients/who';
import { SESSION_MS } from '../session';
import NotifyBell from '../NotifyBell';
import { PrivacyButton, SmartRoot } from '../smart/SmartRoot';
import LiveDock from '../live/LiveDock';
import ToastHost from '../ToastHost';
import GoldMark from '../site/GoldMark';
import '../dashboard.css';
import '../theme.css';
import '../stable.css';
import './client-shell.css';
import './client-fit.css';
import './client-red-gold.css';

const LOGO = '/yaks-logo-sm.png';

/** The client arrangement: a slim silver top bar and one menu drawer that slides in from the left. Nothing scrolls sideways. */
export default function ClientLayout() {
  const { user, signOut } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const who = useWho();
  const list = navFor(who.role, who.staff);
  const leaving = useRef(false);
  const [open, setOpen] = useState(false);

  const out = useCallback(async () => {
    if (leaving.current) return;
    leaving.current = true;
    try { await signOut(); } finally { navigate('/client', { replace: true }); }
  }, [signOut, navigate]);

  useEffect(() => {
    const started = user?.last_sign_in_at ? Date.parse(user.last_sign_in_at) : NaN;
    if (!Number.isFinite(started)) return;
    const t = window.setTimeout(() => { void out(); }, Math.max(started + SESSION_MS - Date.now(), 0));
    return () => window.clearTimeout(t);
  }, [user?.last_sign_in_at, out]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('yk-dash-on', 'yk-client-on');
    root.setAttribute('data-yk-theme', 'dark');
    return () => { root.classList.remove('yk-dash-on', 'yk-client-on'); root.removeAttribute('data-yk-theme'); };
  }, []);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const current = list.slice(1).find((n) => pathname === pathFor(n.slug) || pathname.startsWith(pathFor(n.slug) + '/')) ?? list[0];

  return (
    <div className="yk-dash yk-client" data-theme="dark" data-amoled="off" data-liquid="off" data-density="comfortable" data-motion="on">
      <GoldMark className="yk-cwm" size={520} />
      <header className="yk-ctop">
        <button type="button" className="yk-cmenu" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}><Menu size={22} aria-hidden="true" /></button>
        <strong className="yk-ctt">{current.label}</strong>
        <Link to="/dashboard/daily-setup" className="yk-cbtn">New setup</Link>
        <PrivacyButton />
        <NotifyBell />
        <Link to="/dashboard/settings" className="yk-cuser" aria-label="Settings and profile" title="Settings"><User size={20} aria-hidden="true" /></Link>
      </header>
      <ToastHost />
      <main className="yk-cmain"><Outlet /></main>
      <footer className="yk-cfoot">Powered by <a href="https://www.yalerima.com.ng" target="_blank" rel="noopener noreferrer">Yalerima Technologies Limited</a></footer>
      <SmartRoot />
      <LiveDock />
      {open && (
        <div className="yk-cdrawer-wrap" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="yk-cscrim" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="yk-cdrawer">
            <div className="yk-cdh">
              <img src={LOGO} alt="Yaks Trading Flow" width={44} height={42} decoding="async" />
              <span>Client area</span>
              <button type="button" className="yk-cmenu" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} aria-hidden="true" /></button>
            </div>
            <nav className="yk-cgrid" aria-label="Sections">
              {list.map((n) => {
                const Icon = n.icon;
                return (
                  <NavLink key={n.slug} to={pathFor(n.slug)} end={n.slug === 'overview'} className={({ isActive }) => 'yk-ctile' + (isActive ? ' is-active' : '')}>
                    <Icon size={22} aria-hidden="true" /><span>{n.short}</span>
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}
    </div>
  );
}
// yk-eof
