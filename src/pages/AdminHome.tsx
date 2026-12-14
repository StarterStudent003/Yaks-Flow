import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, BookOpen, Gauge, LogOut, ShieldCheck, Wallet } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import LoadingDots from '../components/LoadingDots';
import { useAuth } from '../contexts/AuthContext';
import '../styles/admin.css';

const MODULES = [
  { Icon: Activity, title: 'Trading Dashboard', text: 'Live market overview' },
  { Icon: BookOpen, title: 'Trading Journal', text: 'Setups and history' },
  { Icon: Gauge, title: 'Risk Management', text: 'Exposure and limits' },
  { Icon: Wallet, title: 'Accounts & Cash', text: 'Deposits and withdrawals' }
];

export const AdminHome: React.FC = () => {
  const { user, profile, aalCurrent, signOut } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const name = profile?.full_name || (user?.email ?? 'Operator').split('@')[0];
  const out = async () => {
    setBusy(true);
    await signOut();
    nav('/login', { replace: true });
  };
  return (
    <div className="wl-page">
      <div className="wl-top">
        <BrandLogo size="sm" showWordmark={false} />
        <button type="button" className="wl-out" onClick={out} disabled={busy}>
          {busy ? <LoadingDots label="SIGNING OUT" size="sm" /> : <><LogOut size={16} /> Sign out</>}
        </button>
      </div>
      <section className="wl-hero">
        <small>Yaks Trading Flow</small>
        <h1>{greet}, {name}</h1>
        <p>Welcome to your workstation. Your session is secured and ready.</p>
        <div className="wl-chips">
          <span className="wl-chip"><ShieldCheck size={14} /> {aalCurrent === 'aal2' ? 'Two-factor verified' : 'Standard session'}</span>
          <span className="wl-chip">{profile?.role ?? 'user'}</span>
          <span className="wl-chip">{user?.email}</span>
        </div>
      </section>
      <div className="wl-grid">
        {MODULES.map(({ Icon, title, text }) => (
          <div className="wl-tile" key={title}>
            <Icon size={22} />
            <h3>{title}</h3>
            <p>{text} · coming next</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminHome;
