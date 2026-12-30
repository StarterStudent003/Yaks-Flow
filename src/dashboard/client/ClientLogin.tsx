import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import GoldMark from '../site/GoldMark';
import { useAuth } from '../../contexts/AuthContext';
import { NOT_YOUR_PORTAL, wrongPortal } from './portal';
import { supabase } from '../../lib/supabase';
import './client-login.css';
import './client-red-gold.css';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Same rule the database enforces. */
export function pwProblem(p: string): string {
  if (p.length < 10 || p.length > 72) return 'Use 10 to 72 characters.';
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) return 'Use letters and numbers.';
  return '';
}

type Mode = 'in' | 'ask';
interface Mfa { factor: string; challenge: string }

export default function ClientLogin() {
  const nav = useNavigate();
  const { isLoading, isAuthenticated, mfaRequired } = useAuth();
  const [mode, setMode] = useState<Mode>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [trap, setTrap] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const [mfa, setMfa] = useState<Mfa | null>(null);
  const [code, setCode] = useState('');

  useEffect(() => { if (!isLoading && isAuthenticated && !mfaRequired && !busy && !mfa) nav('/admin', { replace: true }); }, [isLoading, isAuthenticated, mfaRequired, busy, mfa, nav]);

  const signIn = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (busy) return;
    setErr('');
    if (!EMAIL.test(email.trim())) { setErr('Enter a valid email address.'); return; }
    if (!pw) { setErr('Enter your password.'); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
      if (error) { setErr(/invalid login/i.test(error.message) ? 'Wrong email or password. If you only just asked for an account, an administrator must approve it first.' : error.message); return; }
      if (await wrongPortal('client')) { setErr(NOT_YOUR_PORTAL.client); return; }
      const a = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (!a.error && a.data.nextLevel === 'aal2' && a.data.currentLevel === 'aal1') {
        const f = await supabase.auth.mfa.listFactors();
        const t = f.data?.totp?.find((x) => x.status === 'verified');
        if (t) {
          const c = await supabase.auth.mfa.challenge({ factorId: t.id });
          if (!c.error && c.data) { setMfa({ factor: t.id, challenge: c.data.id }); setCode(''); return; }
        }
      }
      nav('/admin', { replace: true });
    } catch (x) { setErr(x instanceof Error ? x.message : 'Sign-in failed. Try again.'); } finally { setBusy(false); }
  };

  const verify = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!mfa || busy) return;
    if (!/^\d{6}$/.test(code.trim())) { setErr('Enter the 6 digit code from your authenticator app.'); return; }
    setBusy(true); setErr('');
    const { error } = await supabase.auth.mfa.verify({ factorId: mfa.factor, challengeId: mfa.challenge, code: code.trim() });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    nav('/admin', { replace: true });
  };

  const ask = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (busy) return;
    setErr('');
    if (trap) { setSent(true); return; }
    if (name.trim().length < 2) { setErr('Enter your full name.'); return; }
    if (!EMAIL.test(email.trim())) { setErr('Enter a valid email address.'); return; }
    const pr = pwProblem(pw);
    if (pr) { setErr('Password: ' + pr); return; }
    if (pw !== pw2) { setErr('The two passwords are not the same.'); return; }
    setBusy(true);
    const { error } = await supabase.rpc('client_request_submit', { p_name: name.trim(), p_email: email.trim().toLowerCase(), p_password: pw });
    setBusy(false);
    if (error) { setErr(/client_request_submit/.test(error.message) ? 'Requests are not switched on yet. Please contact the team.' : error.message); return; }
    setSent(true); setPw(''); setPw2('');
  };

  const swap = (m: Mode): void => { setMode(m); setErr(''); setSent(false); setMfa(null); };

  return (
    <div className="cx">
      <div className="cx-glow" aria-hidden="true" />
      <GoldMark className="cx-wm" size={640} />
      <main className="cx-card">
        <Link to="/" className="cx-back"><ArrowLeft size={16} aria-hidden="true" /> Website</Link>
        <div className="cx-logo"><BrandLogo size="lg" showWordmark={false} /></div>
        <h1>Client area</h1>
        <p className="cx-sub">Sign in to your account, or ask for one.</p>

        {!mfa && (
          <div className="cx-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'is-on' : ''} onClick={() => swap('in')}>Sign in</button>
            <button type="button" role="tab" aria-selected={mode === 'ask'} className={mode === 'ask' ? 'is-on' : ''} onClick={() => swap('ask')}>Request an account</button>
          </div>
        )}
        {err && <div className="cx-note is-err" role="alert">{err}</div>}

        {mfa && (
          <form onSubmit={(e) => void verify(e)} className="cx-form" noValidate>
            <p className="cx-sub"><KeyRound size={16} aria-hidden="true" /> Enter the 6 digit code from your authenticator app.</p>
            <label>Code<input className="cx-in cx-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus /></label>
            <button type="submit" className="cx-btn" disabled={busy}>{busy ? 'Checking...' : 'Confirm'}</button>
          </form>
        )}

        {!mfa && mode === 'in' && (
          <form onSubmit={(e) => void signIn(e)} className="cx-form" noValidate>
            <label>Email<span className="cx-field"><Mail size={18} aria-hidden="true" /><input className="cx-in" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} /></span></label>
            <label>Password<span className="cx-field"><Lock size={18} aria-hidden="true" /><input className="cx-in" type={show ? 'text' : 'password'} autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
              <button type="button" className="cx-eye" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
            <button type="submit" className="cx-btn" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
            <p className="cx-fine"><Link to="/forgot-password">Forgot password?</Link></p>
          </form>
        )}

        {!mfa && mode === 'ask' && !sent && (
          <form onSubmit={(e) => void ask(e)} className="cx-form" noValidate>
            <label>Full name<span className="cx-field"><User size={18} aria-hidden="true" /><input className="cx-in" autoComplete="name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></span></label>
            <label>Email<span className="cx-field"><Mail size={18} aria-hidden="true" /><input className="cx-in" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} /></span></label>
            <label>Choose a password<span className="cx-field"><Lock size={18} aria-hidden="true" /><input className="cx-in" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
              <button type="button" className="cx-eye" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
            <label>Repeat the password<span className="cx-field"><Lock size={18} aria-hidden="true" /><input className="cx-in" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></span></label>
            <input className="cx-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} />
            <p className="cx-fine">10 to 72 characters, letters and numbers. Your request goes to the administrators. You can sign in once it is approved.</p>
            <button type="submit" className="cx-btn" disabled={busy}>{busy ? 'Sending...' : 'Send my request'}</button>
          </form>
        )}
        {!mfa && mode === 'ask' && sent && (
          <div className="cx-note is-ok" role="status"><ShieldCheck size={18} aria-hidden="true" /> Request sent. An administrator will look at it. When it is approved, come back here and sign in with the email and password you chose.</div>
        )}
        <p className="cx-fine cx-foot">Team member? <Link to="/login">Staff sign in</Link></p>
      </main>
    </div>
  );
}
// yk-eof
