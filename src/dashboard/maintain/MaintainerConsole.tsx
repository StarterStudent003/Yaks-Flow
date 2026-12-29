import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Globe, LayoutDashboard, LogOut, Megaphone, ScrollText, ShieldCheck, SlidersHorizontal, UserCog, Users, Wrench } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import BrandLogo from '../../components/BrandLogo';
import LoadingDots from '../../components/LoadingDots';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import SettingsTab from './SettingsTab';
import TeamTab from './TeamTab';
import WebsiteTab from './WebsiteTab';
import ClientsPanel from '../clients/ClientsPanel';
import { AnnouncementsTab, AuditTab, OverviewTab, ToolsTab, UsersTab } from './Tabs';
import './maintain.css';
import './console-blue.css';
import './shell.css';
import './console-gold.css';

const TABS = [
  ['overview', 'Overview'], ['team', 'Team access'], ['clients', 'Clients'], ['settings', 'Settings'], ['users', 'Users'], ['announce', 'Announcements'], ['website', 'Website'], ['audit', 'Audit log'], ['tools', 'Tools'],
] as const;
type Tab = typeof TABS[number][0];
const ICONS: Record<Tab, LucideIcon> = { overview: LayoutDashboard, team: ShieldCheck, clients: Users, settings: SlidersHorizontal, users: UserCog, announce: Megaphone, website: Globe, audit: ScrollText, tools: Wrench };
const SHORT: Record<Tab, string> = { overview: 'Overview', team: 'Team', clients: 'Clients', settings: 'Settings', users: 'Users', announce: 'Notices', website: 'Website', audit: 'Audit', tools: 'Tools' };
/** In the separate owner app the sign-in page is the app itself, so there is nothing to "open". */
const OWNER_APP = import.meta.env.VITE_APP_MODE === 'owner';

export default function MaintainerConsole() {
  const navigate = useNavigate();
  const { isLoading, isAuthenticated, signOut } = useAuth();
  const [ok, setOk] = useState<boolean | null>(null);
  const [owner, setOwner] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [key, setKey] = useState(0);
  const navRef = useRef<HTMLElement | null>(null);

  // keep the chosen tab visible in the bottom bar
  useEffect(() => {
    const el = navRef.current?.querySelector<HTMLElement>('.mt-nt.is-on');
    if (el) el.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [tab, owner]);

  useEffect(() => {
    if (isLoading || !isAuthenticated) return;
    let live = true;
    void supabase.rpc('maintainer_status').then(({ data, error }) => {
      const s = (data ?? {}) as { is_maintainer?: unknown; aal2?: unknown };
      if (live) setOk(!error && s.is_maintainer === true && s.aal2 === true);
    });
    void supabase.rpc('m_is_owner').then(({ data, error }) => { if (live) setOwner(!error && data === true); });
    return () => { live = false; };
  }, [isLoading, isAuthenticated]);

  if (isLoading || (isAuthenticated && ok === null)) {
    return <div className="auth-viewport mt-login"><BrandLogo size="lg" /><div style={{ marginTop: '2rem' }}><LoadingDots label="CHECKING ACCESS" /></div></div>;
  }
  if (!isAuthenticated || !ok) return <Navigate to="/maintainer/login" replace />;

  const bump = () => setKey((k) => k + 1);
  const visible = TABS.filter(([id]) => id !== 'team' || owner);
  const label = TABS.find(([id]) => id === tab)?.[1] ?? '';
  return (
    <div className="mt-wrap mt-shell">
      <header className="mt-top">
        <img className="mt-logo" src="/yaks.png" alt="Yaks Trading Flow" width={40} height={38} decoding="async" />
        <div className="mt-ttl"><small>Maintainer Console</small><strong>{label}</strong></div>
        {!OWNER_APP && <Link to="/login" className="mt-ib" aria-label="Open the app" title="Open the app"><ExternalLink size={19} aria-hidden="true" /></Link>}
        <button type="button" className="mt-ib" aria-label="Sign out" title="Sign out" onClick={() => { void signOut().then(() => navigate('/maintainer/login', { replace: true })); }}><LogOut size={19} aria-hidden="true" /></button>
      </header>
      <nav className="mt-nav" ref={navRef} role="tablist" aria-label="Console sections">
        {visible.map(([id, name]) => {
          const Icon = ICONS[id];
          return (
            <button key={id} type="button" role="tab" aria-selected={tab === id} aria-label={name} className={'mt-nt' + (tab === id ? ' is-on' : '')} onClick={() => { setTab(id); window.scrollTo({ top: 0 }); }}>
              <Icon size={22} aria-hidden="true" /><span>{SHORT[id]}</span>
            </button>
          );
        })}
      </nav>
      <main className="mt-main">
        {tab === 'overview' && <OverviewTab refreshKey={key} onChanged={bump} />}
        {tab === 'team' && owner && <TeamTab />}
        {tab === 'clients' && <ClientsPanel />}
        {tab === 'settings' && <SettingsTab onChanged={bump} />}
        {tab === 'users' && <UsersTab />}
        {tab === 'announce' && <AnnouncementsTab />}
        {tab === 'website' && <WebsiteTab />}
        {tab === 'audit' && <AuditTab key={key} />}
        {tab === 'tools' && <ToolsTab onChanged={bump} />}
      </main>
    </div>
  );
}
// yk-eof
