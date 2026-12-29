import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import FormInput from '../../components/FormInput';
import LoadingDots from '../../components/LoadingDots';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { errMsg } from './admin';
import '../../styles/login.css';
import './maintain.css';
import './console-login.css';

const OWNER_EMAIL = 'owner@yaks.com';
type Step = 'creds' | 'code' | 'enroll';

async function maintainerOk(): Promise<boolean> {
  const { data, error } = await supabase.rpc('maintainer_status');
  if (error || !data || typeof data !== 'object') return false;
  const s = data as { is_maintainer?: unknown; aal2?: unknown };
  return s.is_maintainer === true && s.aal2 === true;
}

export default function MaintainerLogin() {
  const navigate = useNavigate();
  const { isLoading, isAuthenticated, aalCurrent, refreshAuthState } = useAuth();
  const [email, setEmail] = useState(OWNER_EMAIL);
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [step, setStep] = useState<Step>('creds');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [factorId, setFactorId] = useState('');
  const [qr, setQr] = useState('');
  const [secret, setSecret] = useState('');

  // Already signed in with the two-step code? Go straight in if this account is a maintainer.
  useEffect(() => {
    if (isLoading || !isAuthenticated || aalCurrent !== 'aal2' || step !== 'creds' || busy) return;
    let live = true;
    void maintainerOk().then((ok) => { if (live && ok) navigate('/maintainer', { replace: true }); });
    return () => { live = false; };
  }, [isLoading, isAuthenticated, aalCurrent, step, busy, navigate]);

  const finish = async () => {
    await refreshAuthState();
    if (await maintainerOk()) { navigate('/maintainer', { replace: true }); return; }
    await supabase.auth.signOut();
    setStep('creds'); setCode(''); setPassword('');
    setErr('This account is not a maintainer.');
  };

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const mail = email.trim();
    if (!mail || !password) { setErr('Enter the email and the password.'); return; }
    setBusy(true); setErr(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
      if (error) { setErr(error.message); return; }
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === 'aal2') { await finish(); return; }
      const { data: f } = await supabase.auth.mfa.listFactors();
      const verified = f?.totp?.find((x) => x.status === 'verified');
      if (verified) { setFactorId(verified.id); setStep('code'); setCode(''); return; }
      // No authenticator yet: set it up now. The console is never opened without it.
      for (const stale of f?.all?.filter((x) => x.factor_type === 'totp' && x.status !== 'verified') ?? []) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id });
      }
      const { data: en, error: enErr } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Yaks maintainer ' + Date.now() });
      if (enErr || !en) { setErr(enErr?.message ?? 'Could not start the authenticator set-up.'); return; }
      setFactorId(en.id); setQr(en.totp.qr_code); setSecret(en.totp.secret); setStep('enroll'); setCode('');
    } catch (x) {
      setErr(errMsg(x));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (code.length !== 6) { setErr('Enter the 6-digit code from your authenticator app.'); return; }
    setBusy(true); setErr(null);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) { setErr('That code was not accepted. Check the app and try again.'); return; }
      await finish();
    } catch (x) {
      setErr(errMsg(x));
    } finally {
      setBusy(false);
    }
  };

  const back = async () => {
    await supabase.auth.signOut();
    setStep('creds'); setCode(''); setErr(null); setPassword(''); setQr(''); setSecret('');
  };

  if (isLoading) {
    return (
      <div className="auth-viewport mt-login"><BrandLogo size="lg" /><div style={{ marginTop: '2rem' }}><LoadingDots label="CHECKING SESSION" /></div></div>
    );
  }

  return (
    <div className="auth-viewport mt-login">
      <div className="mt-card" role="main">
        <div className="mt-card-logo"><BrandLogo size="md" /></div>
        <h1 className="mt-title">Maintainer Console</h1>
        <p className="mt-sub">Management access for Yaks Trading Flow.</p>

        {err && <div className="mt-note is-err" role="alert">{err}</div>}

        {step === 'creds' && (
          <form className="mt-form" onSubmit={signIn} noValidate>
            <FormInput id="mt-email" type="email" label="Maintainer email" value={email} data-yk-filled="1"
              prefixIcon={<Mail size={18} />} autoComplete="username" disabled={busy} onChange={(e) => setEmail(e.target.value)} />
            <FormInput id="mt-pass" type={show ? 'text' : 'password'} label="Password" value={password} placeholder="••••••••••••"
              prefixIcon={<Lock size={18} />} autoComplete="current-password" disabled={busy} onChange={(e) => setPassword(e.target.value)}
              suffixAction={
                <button type="button" className="input-suffix-action" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              } />
            <button type="submit" className="mt-btn is-main" disabled={busy}>{busy ? <LoadingDots label="CHECKING" /> : 'Continue'}</button>
            <p className="mt-fine"><ShieldCheck size={14} aria-hidden="true" /> A code from your authenticator app is always required.</p>
          </form>
        )}

        {step === 'enroll' && (
          <form className="mt-form" onSubmit={verify}>
            <p className="mt-fine">First sign-in: add this account to your authenticator app, then enter the 6-digit code it shows.</p>
            {qr && <img className="mt-qr" src={qr} alt="Authenticator set-up code" width={176} height={176} />}
            {secret && <p className="mt-secret" aria-label="Set-up key">{secret}</p>}
            <input className="mt-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} aria-label="6-digit code"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <button type="submit" className="mt-btn is-main" disabled={busy || code.length !== 6}>{busy ? <LoadingDots label="VERIFYING" /> : 'Verify and enter'}</button>
            <button type="button" className="mt-btn is-ghost" onClick={() => void back()}>Cancel</button>
          </form>
        )}

        {step === 'code' && (
          <form className="mt-form" onSubmit={verify}>
            <p className="mt-fine"><KeyRound size={14} aria-hidden="true" /> Enter the 6-digit code from your authenticator app.</p>
            <input className="mt-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} aria-label="6-digit code" autoFocus
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <button type="submit" className="mt-btn is-main" disabled={busy || code.length !== 6}>{busy ? <LoadingDots label="VERIFYING" /> : 'Verify and enter'}</button>
            <button type="button" className="mt-btn is-ghost" onClick={() => void back()}>Cancel</button>
          </form>
        )}
      </div>
    </div>
  );
}
// yk-eof
