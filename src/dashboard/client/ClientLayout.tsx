import { useCallback, useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { User } from 'lucide-react';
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

const LOGO = '/yaks-logo-sm.png';

/** The client arrangement: a gold top bar, a rail of section pills under it, no side drawer. */
export default function ClientLayout() {
  const { user, signOut } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const who = useWho();
  const list = navFor(who.role, who.staff);
  const rail = useRef<HTMLElement | null>(null);
  const leaving = useRef(false);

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

  useEffect(() => {
    rail.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [pathname]);

  const current = list.slice(1).find((n) => pathname === pathFor(n.slug) || pathname.startsWith(pathFor(n.slug) + '/')) ?? list[0];

  return (
    <div className="yk-dash yk-client" data-theme="dark" data-amoled="off" data-liquid="off" data-density="comfortable" data-motion="on">
      <GoldMark className="yk-cwm" size={520} />
      <header className="yk-ctop">
        <Link to="/dashboard" className="yk-cbrand" aria-label="Home"><img src={LOGO} alt="Yaks Trading Flow" width={40} height={38} decoding="async" /><span>Client area</span></Link>
        <Link to="/dashboard/daily-setup" className="yk-cbtn">New setup</Link>
        <PrivacyButton />
        <NotifyBell />
        <Link to="/dashboard/settings" className="yk-cuser" aria-label="Settings and profile" title="Settings"><User size={20} aria-hidden="true" /></Link>
      </header>
      <nav className="yk-crail" aria-label="Sections" ref={rail}>
        {list.map((n) => {
          const Icon = n.icon;
          return (
            <NavLink key={n.slug} to={pathFor(n.slug)} end={n.slug === 'overview'} className={({ isActive }) => 'yk-cpill' + (isActive ? ' is-active' : '')}>
              <Icon size={17} aria-hidden="true" /><span>{n.short}</span>
            </NavLink>
          );
        })}
      </nav>
      <ToastHost />
      <h1 className="yk-ctitle">{current.label}</h1>
      <main className="yk-cmain"><Outlet /></main>
      <footer className="yk-cfoot">Powered by <a href="https://www.yalerima.com.ng" target="_blank" rel="noopener noreferrer">Yalerima Technologies Limited</a></footer>
      <SmartRoot />
      <LiveDock />
    </div>
  );
}
// yk-eof
