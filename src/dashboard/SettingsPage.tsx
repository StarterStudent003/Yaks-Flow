import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Bell, Database, Gauge, LogOut, Monitor, Moon, Palette, ShieldCheck, Smartphone, Sun, User } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Field, Pill, Seg, Switch } from './kit';
import { resetPrefs, setPrefs, usePrefs } from './prefs';
import { SOUNDS, playSound } from './notify';
import type { ThemePref } from './prefs';
import { fmtLeft, sessionEnd } from './session';
import { exportJson, updateSettings, useSetupStore } from './setup/store';
import { CURRENCIES } from './setup/config';
import SmartSettings from './smart/SmartSettings';
import PasscodePanel from './lock/PasscodePanel';

type TabId = 'profile' | 'appearance' | 'trading' | 'alerts' | 'security' | 'smart' | 'data' | 'account';
const TABS: { id: TabId; label: string; icon: typeof User }[] = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'trading', label: 'Trading', icon: Gauge },
  { id: 'alerts', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'smart', label: 'Smart', icon: Smartphone },
  { id: 'data', label: 'Data', icon: Database },
  { id: 'account', label: 'Account', icon: LogOut },
];

function Row({ k, children }: { k: string; children: ReactNode }) {
  return <div className="yk-kv"><span>{k}</span><strong>{children}</strong></div>;
}

function ThemeCard({ id, label, icon, current, onPick }: { id: ThemePref; label: string; icon: ReactNode; current: ThemePref; onPick: (t: ThemePref) => void }) {
  return (
    <button type="button" className={'yk-themecard' + (current === id ? ' is-on' : '')} aria-pressed={current === id} onClick={() => onPick(id)}>
      <span className={'yk-themeprev is-' + id} aria-hidden="true"><i /><i /><i /></span>
      <span className="yk-themelabel">{icon}{label}</span>
    </button>
  );
}

function Profile() {
  const { user, profile, refreshAuthState } = useAuth();
  const [name, setName] = useState<string>(profile?.full_name ?? '');
  const [busy, setBusy] = useState<boolean>(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { setName(profile?.full_name ?? ''); }, [profile?.full_name]);

  const save = async () => {
    if (!user) return;
    setBusy(true); setMsg(null);
    const { error } = await supabase.from('profiles').update({ full_name: name.trim() || null }).eq('id', user.id);
    if (error) setMsg({ ok: false, text: 'Could not save: ' + error.message });
    else { setMsg({ ok: true, text: 'Saved.' }); await refreshAuthState(); }
    setBusy(false);
  };
  const changed = name.trim() !== (profile?.full_name ?? '');
  return (
    <>
      <div className="yk-grid2">
        <Field label="Full name"><input className="yk-in" value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Email" hint="The sign-in email cannot be changed here."><input className="yk-in" value={user?.email ?? ''} readOnly /></Field>
      </div>
      <Row k="Role">{profile?.role ?? 'Unknown'}</Row>
      <div className="yk-actions">
        <button type="button" className="yk-btn" disabled={busy || !changed} onClick={() => { void save(); }}>{busy ? 'Saving…' : 'Save name'}</button>
        {msg && <span className={msg.ok ? 'yk-okmsg' : 'yk-errmsg'} role="status">{msg.text}</span>}
      </div>
    </>
  );
}

function Appearance() {
  const p = usePrefs();
  return (
    <>
      <div className="yk-themes" role="group" aria-label="Theme">
        <ThemeCard id="light" label="Light" icon={<Sun size={16} aria-hidden="true" />} current={p.theme} onPick={(t) => setPrefs({ theme: t })} />
        <ThemeCard id="dark" label="Dark" icon={<Moon size={16} aria-hidden="true" />} current={p.theme} onPick={(t) => setPrefs({ theme: t })} />
        <ThemeCard id="system" label="Device" icon={<Monitor size={16} aria-hidden="true" />} current={p.theme} onPick={(t) => setPrefs({ theme: t })} />
      </div>
      <Switch label="AMOLED black" hint="True black in dark mode. Saves battery on OLED and curved screens, and looks deeper." checked={p.amoled} onChange={(v) => setPrefs({ amoled: v })} />
      <Switch label="Liquid glass design" hint="iPhone-style liquid glass: glossy glass icons, lit edges and a glass bottom bar. Turn it off for a plain, flat look." checked={p.liquid} onChange={(v) => setPrefs({ liquid: v })} />
      <Field label="Density"><Seg label="Density" value={p.density} onChange={(v) => setPrefs({ density: v })}
        options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} /></Field>
      <Field label="Motion" hint="Reduced turns off most animation."><Seg label="Motion" value={p.motion} onChange={(v) => setPrefs({ motion: v })}
        options={[{ value: 'full', label: 'Full' }, { value: 'reduced', label: 'Reduced' }]} /></Field>
      <Switch label="Bubble navigation on phones" hint="The bottom bar shrinks to a bubble after 1 minute without touch."
        checked={p.bubble} onChange={(v) => setPrefs({ bubble: v })} />
      <div className="yk-actions">
        <button type="button" className="yk-ghost" onClick={resetPrefs}>Reset appearance and alerts</button>
      </div>
    </>
  );
}

function Trading() {
  const { settings } = useSetupStore();
  const num = (v: string) => (v.trim() === '' ? NaN : Number(v));
  const bad = (v: string) => { const n = num(v); return v.trim() !== '' && !(Number.isFinite(n) && n > 0); };
  const risky = num(settings.defaultRisk) > num(settings.maxRisk);
  return (
    <>
      <p className="yk-fhint">These values are used by the Daily Setup Center and by Analysis Perfecta.</p>
      <div className="yk-grid2">
        <Field label="Account balance"><input className="yk-in" inputMode="decimal" value={settings.balance} onChange={(e) => updateSettings({ balance: e.target.value })} aria-invalid={bad(settings.balance)} /></Field>
        <Field label="Account currency">
          <select className="yk-in" value={settings.currency} onChange={(e) => updateSettings({ currency: e.target.value })}>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Default risk per trade (%)"><input className="yk-in" inputMode="decimal" value={settings.defaultRisk} onChange={(e) => updateSettings({ defaultRisk: e.target.value })} aria-invalid={bad(settings.defaultRisk)} /></Field>
        <Field label="Maximum risk per trade (%)"><input className="yk-in" inputMode="decimal" value={settings.maxRisk} onChange={(e) => updateSettings({ maxRisk: e.target.value })} aria-invalid={bad(settings.maxRisk)} /></Field>
        <Field label="Minimum reward to risk"><input className="yk-in" inputMode="decimal" value={settings.minRR} onChange={(e) => updateSettings({ minRR: e.target.value })} aria-invalid={bad(settings.minRR)} /></Field>
      </div>
      {risky && <p className="yk-errmsg">Default risk is higher than the maximum.</p>}
      <p className="yk-fhint">Validation rules for Analysis Perfecta are set inside that page, under Rules.</p>
    </>
  );
}

function Alerts() {
  const p = usePrefs();
  return (
    <>
      <Switch label="Setups" hint="Unconfirmed setups today and setups waiting for validation." checked={p.alertSetup} onChange={(v) => setPrefs({ alertSetup: v })} />
      <Switch label="Session" hint="A warning in the last 15 minutes before automatic sign-out." checked={p.alertSession} onChange={(v) => setPrefs({ alertSession: v })} />
      <Switch label="Prop firm limits and risk rules" hint="When a prop account or one of your risk rules gets close to, or passes, a limit." checked={p.alertRisk} onChange={(v) => setPrefs({ alertRisk: v })} />
      <Switch label="Forum messages" hint="A sound and a banner when someone writes in a channel you are not looking at." checked={p.alertForum} onChange={(v) => setPrefs({ alertForum: v })} />
      <Switch label="Every action" hint="Each thing you do (adding, saving, confirming, deleting) also appears in the bell." checked={p.alertActions} onChange={(v) => setPrefs({ alertActions: v })} />
      <h3 className="yk-fhint" style={{ marginTop: 14 }}>Sounds</h3>
      <Switch label="Play sounds" hint="Every kind of action has its own sound." checked={p.sound} onChange={(v) => setPrefs({ sound: v })} />
      <Field label={'Volume ' + p.volume + '%'}>
        <input className="yk-vol" type="range" min={0} max={100} step={5} value={p.volume} aria-label="Volume" onChange={(e) => setPrefs({ volume: Number(e.target.value) })} />
      </Field>
      <Field label="Sound style"><Seg label="Sound style" value={p.soundTheme} onChange={(v) => setPrefs({ soundTheme: v })}
        options={[{ value: 'classic', label: 'Classic' }, { value: 'soft', label: 'Soft' }, { value: 'crisp', label: 'Crisp' }]} /></Field>
      <div className="yk-sounds">
        {SOUNDS.map((s) => (
          <div className="yk-sound" key={s.kind}>
            <span><strong>{s.label}</strong><small>{s.hint}</small></span>
            <button type="button" aria-label={'Play sound: ' + s.label} onClick={() => playSound(s.kind, true)}>Play</button>
          </div>
        ))}
      </div>
    </>
  );
}

function Security() {
  const { user, aalCurrent, hasMfaEnabled, resetPasswordForEmail } = useAuth();
  const [now, setNow] = useState<number>(() => Date.now());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(t); }, []);
  const ends = sessionEnd(user);
  const reset = async () => {
    if (!user?.email) return;
    setBusy(true); setMsg(null);
    const { error } = await resetPasswordForEmail(user.email);
    setMsg(error ? { ok: false, text: 'Could not send: ' + error.message } : { ok: true, text: 'A reset link was sent to ' + user.email + '.' });
    setBusy(false);
  };
  return (
    <>
      <Row k="Signed in">{user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString() : 'Unknown'}</Row>
      <Row k="Session ends">{ends ? new Date(ends).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' (in ' + fmtLeft(ends - now) + ')' : 'Unknown'}</Row>
      <Row k="Two-factor">{hasMfaEnabled ? <Pill tone="ok">Enabled</Pill> : <Pill tone="warn">Not set up</Pill>}</Row>
      <Row k="This session">{aalCurrent === 'aal2' ? <Pill tone="ok">Verified with two-factor</Pill> : <Pill tone="warn">Password only</Pill>}</Row>
      <PasscodePanel />
      <p className="yk-fhint">The session ends 24 hours after sign-in. It is never ended by inactivity.</p>
      <div className="yk-actions">
        <button type="button" className="yk-ghost" disabled={busy} onClick={() => { void reset(); }}>Email me a password reset link</button>
        {msg && <span className={msg.ok ? 'yk-okmsg' : 'yk-errmsg'} role="status">{msg.text}</span>}
      </div>
    </>
  );
}

function DataTab() {
  const { days, confirmed, versions } = useSetupStore();
  const download = () => {
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'yaks-setup-data-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  return (
    <>
      <Row k="Days with data">{Object.keys(days).length}</Row>
      <Row k="Confirmed setups">{confirmed.length}</Row>
      <Row k="Saved versions">{versions.length}</Row>
      <p className="yk-fhint">Setups, analysis and screenshots are stored on this device only. They are not yet synced to your account, so export a copy now and then.</p>
      <div className="yk-actions"><button type="button" className="yk-ghost" onClick={download}>Export setup data (JSON)</button></div>
    </>
  );
}

function Account() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<boolean>(false);
  const out = async () => {
    setBusy(true);
    try { await signOut(); } finally { navigate('/login', { replace: true }); }
  };
  return (
    <>
      <p className="yk-fhint">You stay signed in until you sign out here, or until 24 hours after you signed in.</p>
      <div className="yk-actions">
        <button type="button" className="yk-btn" disabled={busy} onClick={() => { void out(); }}><LogOut size={17} aria-hidden="true" /> {busy ? 'Signing out…' : 'Sign out'}</button>
      </div>
    </>
  );
}

export default function SettingsPage() {
  const [tab, setTab] = useState<TabId>('profile');
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];
  return (
    <div className="yk-page">
      <div className="yk-hero yk-stack"><h1>Settings</h1></div>
      <div className="yk-settings">
        <nav className="yk-stabs" aria-label="Settings sections">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" aria-label={t.label} title={t.label} className={tab === t.id ? 'is-on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
                <Icon size={18} aria-hidden="true" /><span>{t.label}</span>
              </button>
            );
          })}
        </nav>
        <section className="yk-panel yk-t-purple yk-spanel" aria-label={current.label}>
          <div className="yk-panel-head"><h2><i className="yk-dot" aria-hidden="true" />{current.label}</h2></div>
          {tab === 'profile' && <Profile />}
          {tab === 'appearance' && <Appearance />}
          {tab === 'trading' && <Trading />}
          {tab === 'alerts' && <Alerts />}
          {tab === 'security' && <Security />}
          {tab === 'smart' && <SmartSettings />}
          {tab === 'data' && <DataTab />}
          {tab === 'account' && <Account />}
        </section>
      </div>
    </div>
  );
}
// yk-eof
