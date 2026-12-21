import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import BrandLogo from '../../components/BrandLogo';
import LoadingDots from '../../components/LoadingDots';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import SettingsTab from './SettingsTab';
import { AnnouncementsTab, AuditTab, OverviewTab, ToolsTab, UsersTab } from './Tabs';
import './maintain.css';

const TABS = [
  ['overview', 'Overview'], ['settings', 'Settings'], ['users', 'Users'], ['announce', 'Announcements'], ['audit', 'Audit log'], ['tools', 'Tools'],
] as const;
type Tab = typeof TABS[number][0];

export default function MaintainerConsole() {
  const navigate = useNavigate();
  const { isLoading, isAuthenticated, signOut } = useAuth();
  const [ok, setOk] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [key, setKey] = useState(0);

  useEffect(() => {
    if (isLoading || !isAuthenticated) return;
    let live = true;
    void supabase.rpc('maintainer_status').then(({ data, error }) => {
      const s = (data ?? {}) as { is_maintainer?: unknown; aal2?: unknown };
      if (live) setOk(!error && s.is_maintainer === true && s.aal2 === true);
    });
    return () => { live = false; };
  }, [isLoading, isAuthenticated]);

  if (isLoading || (isAuthenticated && ok === null)) {
    return <div className="auth-viewport mt-login"><BrandLogo size="lg" /><div style={{ marginTop: '2rem' }}><LoadingDots label="CHECKING ACCESS" /></div></div>;
  }
  if (!isAuthenticated || !ok) return <Navigate to="/maintainer/login" replace />;

  const bump = () => setKey((k) => k + 1);
  return (
    <div className="mt-wrap">
      <header className="mt-top">
        <BrandLogo size="sm" showWordmark={false} />
        <strong>Maintainer Console</strong>
        <Link to="/login" className="mt-btn is-ghost mt-small">Open the app</Link>
        <button type="button" className="mt-btn is-ghost mt-small" onClick={() => { void signOut().then(() => navigate('/maintainer/login', { replace: true })); }}>Sign out</button>
      </header>
      <nav className="mt-tabs" role="tablist" aria-label="Console sections">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={'mt-tab' + (tab === id ? ' is-on' : '')} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <main className="mt-main">
        {tab === 'overview' && <OverviewTab refreshKey={key} onChanged={bump} />}
        {tab === 'settings' && <SettingsTab onChanged={bump} />}
        {tab === 'users' && <UsersTab />}
        {tab === 'announce' && <AnnouncementsTab />}
        {tab === 'audit' && <AuditTab key={key} />}
        {tab === 'tools' && <ToolsTab onChanged={bump} />}
      </main>
    </div>
  );
}
// yk-eof
