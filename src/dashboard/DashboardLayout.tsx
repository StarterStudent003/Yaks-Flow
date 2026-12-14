import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { NAV, pathFor } from './nav';
import './dashboard.css';

const KEY = 'yk.sidebar.collapsed';

function readCollapsed(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

function navClass({ isActive }: { isActive: boolean }): string {
  return 'yk-link' + (isActive ? ' is-active' : '');
}

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);
  const [drawer, setDrawer] = useState<boolean>(false);
  const { pathname } = useLocation();

  useEffect(() => { setDrawer(false); }, [pathname]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* ignore */ }
  };

  const current =
    NAV.slice(1).find((n) => pathname === pathFor(n.slug) || pathname.startsWith(pathFor(n.slug) + '/')) ?? NAV[0];

  const links = (onlyLabels: boolean) =>
    NAV.map((n) => {
      const Icon = n.icon;
      return (
        <NavLink key={n.slug} to={pathFor(n.slug)} end={n.slug === 'overview'} className={navClass}
          title={onlyLabels ? undefined : n.label}>
          <Icon size={20} aria-hidden="true" />
          <span className="yk-link-text">{n.label}</span>
        </NavLink>
      );
    });

  const tabs = NAV.slice(0, 4);

  return (
    <div className={'yk-dash' + (collapsed ? ' is-collapsed' : '')}>
      <aside className="yk-side" aria-label="Sidebar">
        <div className="yk-brand">
          <div className="yk-mark" aria-hidden="true">Y</div>
          <div className="yk-word">
            <span className="yk-word-main">YAKS</span>
            <span className="yk-word-sub">TRADING FLOW</span>
          </div>
        </div>
        <nav className="yk-nav" aria-label="Main navigation">{links(false)}</nav>
      </aside>

      <div className="yk-col">
        <header className="yk-top">
          <button type="button" className="yk-iconbtn yk-desktop-only" onClick={toggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <Menu size={20} aria-hidden="true" />
          </button>
          <button type="button" className="yk-iconbtn yk-mobile-only" onClick={() => setDrawer(true)}
            aria-label="Open menu">
            <Menu size={20} aria-hidden="true" />
          </button>
          <div className="yk-top-title">
            <strong>{current.label}</strong>
            <span>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </div>
        </header>

        <main className="yk-main"><Outlet /></main>

        <footer className="yk-foot">
          Powered by{' '}
          <a href="https://www.yalerima.com.ng" target="_blank" rel="noopener noreferrer">Yalerima Technologies Limited</a>
        </footer>
      </div>

      <nav className="yk-tabbar yk-mobile-only" aria-label="Primary">
        {tabs.map((n) => {
          const Icon = n.icon;
          return (
            <NavLink key={n.slug} to={pathFor(n.slug)} end={n.slug === 'overview'}
              className={({ isActive }) => 'yk-tab' + (isActive ? ' is-active' : '')}>
              <Icon size={22} aria-hidden="true" />
              <span>{n.short}</span>
            </NavLink>
          );
        })}
        <button type="button" className="yk-tab" onClick={() => setDrawer(true)}>
          <Menu size={22} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {drawer && (
        <div className="yk-drawer-wrap" role="dialog" aria-modal="true" aria-label="All sections">
          <button type="button" className="yk-scrim" aria-label="Close menu" onClick={() => setDrawer(false)} />
          <div className="yk-drawer">
            <div className="yk-drawer-head">
              <strong>Menu</strong>
              <button type="button" className="yk-iconbtn" onClick={() => setDrawer(false)} aria-label="Close menu">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <nav className="yk-nav" aria-label="All sections">{links(true)}</nav>
          </div>
        </div>
      )}
    </div>
  );
}
// yk-eof
