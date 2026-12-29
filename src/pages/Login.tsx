import React, { useEffect, useState } from 'react';
import { NOT_YOUR_PORTAL, wrongPortal } from '../dashboard/client/portal';
import { Link, useNavigate } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';
import FormInput from '../components/FormInput';
import LoadingDots from '../components/LoadingDots';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useCfg } from '../dashboard/maintain/config';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  AlertOctagon,
  CheckCircle2,
  KeyRound,
  X
} from 'lucide-react';
import '../styles/login.css';

const REMEMBERED_EMAIL_KEY = 'yaks_workstation_email';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { isLoading, isAuthenticated, mfaRequired, refreshAuthState } = useAuth();
  const cfg = useCfg();

  const [email, setEmail] = useState(() => localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem(REMEMBERED_EMAIL_KEY)));

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  const [showMfaModal, setShowMfaModal] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaChallengeId, setMfaChallengeId] = useState<string | null>(null);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [isVerifyingTotp, setIsVerifyingTotp] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated && !mfaRequired && !isSubmitting && !authSuccess && !showMfaModal) {
      navigate('/admin', { replace: true });
    }
  }, [isLoading, isAuthenticated, mfaRequired, isSubmitting, authSuccess, showMfaModal, navigate]);

  const validateEmail = (val: string): boolean => {
    const trimmed = val.trim();
    if (!trimmed) {
      setEmailError('Email is required');
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setEmailError('Enter a valid institutional email');
      return false;
    }
    setEmailError('');
    return true;
  };

  const validatePassword = (val: string): boolean => {
    if (!val) {
      setPasswordError('Password is required');
      return false;
    }
    if (val.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      return false;
    }
    setPasswordError('');
    return true;
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setAuthError(null);
    setAuthSuccess(null);

    const isEmailValid = validateEmail(email);
    const isPasswordValid = validatePassword(password);
    if (!isEmailValid || !isPasswordValid) return;

    setIsSubmitting(true);

    try {
      const normalizedEmail = email.trim();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password
      });

      if (error) {
        setAuthError(error.message);
        setIsSubmitting(false);
        return;
      }

      if (await wrongPortal('staff')) { setAuthError(NOT_YOUR_PORTAL.staff); setIsSubmitting(false); return; }
      if (rememberMe) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, normalizedEmail);
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }

      const { data: mfaData, error: mfaCheckError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (!mfaCheckError && mfaData?.nextLevel === 'aal2' && mfaData?.currentLevel === 'aal1') {
        const { data: factorsData } = await supabase.auth.mfa.listFactors();
        const totpFactor = factorsData?.totp?.find((f) => f.status === 'verified');

        if (totpFactor) {
          const { data: challengeData, error: chalError } = await supabase.auth.mfa.challenge({
            factorId: totpFactor.id
          });

          if (!chalError && challengeData) {
            setMfaFactorId(totpFactor.id);
            setMfaChallengeId(challengeData.id);
            setTotpCode('');
            setMfaError(null);
            setShowMfaModal(true);
            setIsSubmitting(false);
            return;
          }
        }
      }

      if (data?.session) {
        await refreshAuthState();
        setAuthSuccess('Credentials verified. Unlocking workstation session...');
        setTimeout(() => {
          navigate('/admin', { replace: true });
        }, 700);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Authentication system error';
      setAuthError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId || !mfaChallengeId || totpCode.trim().length !== 6) {
      setMfaError('Enter the 6-digit verification code from your authenticator app');
      return;
    }

    setIsVerifyingTotp(true);
    setMfaError(null);

    try {
      const { data, error } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: mfaChallengeId,
        code: totpCode.trim()
      });

      if (error) {
        setMfaError(error.message);
        setIsVerifyingTotp(false);
        return;
      }

      if (data?.user) {
        await refreshAuthState();
        setShowMfaModal(false);
        setAuthSuccess('Two-factor validation confirmed. Redirecting...');
        setTimeout(() => {
          navigate('/admin', { replace: true });
        }, 700);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '2FA verification failed';
      setMfaError(message);
    } finally {
      setIsVerifyingTotp(false);
    }
  };

  if (isLoading) {
    return (
      <div className="auth-viewport">
        <BrandLogo size="lg" />
        <div style={{ marginTop: '2rem' }}>
          <LoadingDots label="INITIALIZING WORKSTATION" />
        </div>
      </div>
    );
  }

  return (
    <div className="auth-viewport">
      <div className="auth-card">
        {/* Brand Header with Prominent Logo and Times Institutional Typography */}
        <header className="auth-header">
          <div className="auth-header-logo">
            <BrandLogo size="lg" />
          </div>
          <h1 className="auth-heading">{String(cfg['login.title'])}</h1>
          <p className="auth-subheading" key={String(cfg['login.subtitle'])}>
            {String(cfg['login.subtitle'] || 'Algorithmic trading flow, liquidity execution & risk terminal.')}
          </p>
          <div
            style={{
              marginTop: '1rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.35rem 0.85rem',
              borderRadius: '9999px',
              backgroundColor: 'rgba(117, 68, 168, 0.16)',
              border: '1px solid rgba(117, 68, 168, 0.45)',
              fontSize: '0.74rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: 'var(--color-silver-light)'
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: '#00E676',
                boxShadow: '0 0 8px #00E676'
              }}
            />
            <span>2FA TOTP SECURITY ENABLED</span>
          </div>
        </header>

        {/* Dynamic Alerts */}
        {authError && (
          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: '12px',
              backgroundColor: 'var(--color-error-bg)',
              border: '1px solid var(--color-error-border)',
              color: 'var(--color-error)',
              fontSize: '0.84rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              marginBottom: '1.25rem',
              boxShadow: '0 4px 14px rgba(255, 77, 94, 0.15)'
            }}
            role="alert"
          >
            <AlertOctagon size={18} style={{ flexShrink: 0 }} />
            <span>{authError}</span>
          </div>
        )}

        {authSuccess && (
          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: '12px',
              backgroundColor: 'var(--color-success-bg)',
              border: '1px solid var(--color-success-border)',
              color: 'var(--color-success)',
              fontSize: '0.84rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              marginBottom: '1.25rem',
              boxShadow: '0 4px 14px rgba(0, 230, 118, 0.15)'
            }}
            role="status"
          >
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span>{authSuccess}</span>
          </div>
        )}

        {/* Sign In Form */}
        <form className="auth-form" onSubmit={handleSignIn} noValidate>
          <FormInput
            id="email"
            type="email"
            label={String(cfg['login.email_label'])}
            placeholder="admin@yaks.com"
            value={email}
            error={emailError}
            prefixIcon={<Mail size={18} />}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) validateEmail(e.target.value);
            }}
            onBlur={() => validateEmail(email)}
            autoComplete="email"
            disabled={isSubmitting}
            required
          />

          <FormInput
            id="password"
            type={showPassword ? 'text' : 'password'}
            label={String(cfg['login.password_label'])}
            placeholder="••••••••••••"
            value={password}
            error={passwordError}
            prefixIcon={<Lock size={18} />}
            onChange={(e) => {
              setPassword(e.target.value);
              if (passwordError) validatePassword(e.target.value);
            }}
            onBlur={() => validatePassword(password)}
            autoComplete="current-password"
            disabled={isSubmitting}
            required
            suffixAction={
              <button
                type="button"
                className="input-suffix-action"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                disabled={isSubmitting}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            }
          />

          <div className="auth-utilities">
            <label className="remember-checkbox-label">
              <input
                type="checkbox"
                className="remember-checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                disabled={isSubmitting}
              />
              <span>{String(cfg['login.remember_label'])}</span>
            </label>
            <Link to="/forgot-password" className="forgot-password-link">
              {String(cfg['login.forgot_label'])}
            </Link>
          </div>

          <button
            type="submit"
            className="btn-auth-primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <LoadingDots label="AUTHENTICATING" />
            ) : (
              <>
                <span>{String(cfg['login.button_text'])}</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className="auth-security-notice">
          <ShieldCheck size={16} color="var(--color-silver)" />
          <span>256-bit institutional encryption &amp; multi-factor verification</span>
        </div>
      </div>

      {/* 2FA Authenticator Challenge Modal */}
      {showMfaModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.82)',
            backdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            zIndex: 100
          }}
        >
          <div
            className="auth-card"
            style={{
              maxWidth: '420px',
              border: '1.5px solid var(--color-silver-border-focus)',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.95), 0 0 35px var(--color-purple-glow)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <KeyRound size={22} color="var(--color-crimson)" />
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-white)' }}>
                  Two-Factor Verification
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowMfaModal(false)}
                style={{ color: 'var(--color-silver-muted)', padding: '0.25rem' }}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '0.86rem', color: 'var(--color-silver)', lineHeight: 1.5, marginBottom: '1.25rem' }}>
              Enter the 6-digit dynamic code generated by your Authenticator app.
            </p>

            {mfaError && (
              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: '10px',
                  backgroundColor: 'var(--color-error-bg)',
                  border: '1px solid var(--color-error-border)',
                  color: 'var(--color-error)',
                  fontSize: '0.82rem',
                  marginBottom: '1rem'
                }}
              >
                {mfaError}
              </div>
            )}

            <form onSubmit={handleVerifyTotp} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                placeholder="000000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
                style={{
                  width: '100%',
                  height: '54px',
                  backgroundColor: 'rgba(16, 17, 22, 0.95)',
                  border: '1px solid var(--color-silver-border)',
                  borderRadius: '12px',
                  textAlign: 'center',
                  fontSize: '1.6rem',
                  fontWeight: 700,
                  letterSpacing: '0.45em',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--color-white)',
                  outline: 'none',
                  boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.6)'
                }}
              />

              <button
                type="submit"
                className="btn-auth-primary"
                disabled={isVerifyingTotp || totpCode.length !== 6}
              >
                {isVerifyingTotp ? (
                  <LoadingDots label="VERIFYING 2FA" />
                ) : (
                  <span>Verify &amp; Unlock Terminal</span>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      <footer className="auth-footer">
        <p>{String(cfg['login.footer']) || <>&copy; {new Date().getFullYear()} {String(cfg['brand.copyright'])}. All rights reserved.</>}</p>
      </footer>
    </div>
  );
};

export default Login;
