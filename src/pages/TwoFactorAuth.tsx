import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';
import LoadingDots from '../components/LoadingDots';
import BackgroundFX from '../components/BackgroundFX';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  ShieldCheck,
  KeyRound,
  Copy,
  Check,
  LogOut,
  AlertOctagon,
  CheckCircle2,
  ArrowRight,
  QrCode,
  Eye,
  EyeOff
} from 'lucide-react';
import '../styles/login.css';
import '../styles/twofactor.css';

interface EnrolledFactorState {
  factorId: string;
  secret?: string;
  uri?: string;
  qrCode?: string;
  isNewEnrollment: boolean;
}

export const TwoFactorAuth: React.FC = () => {
  const navigate = useNavigate();
  const { user, isLoading, isAuthenticated, signOut, refreshAuthState } = useAuth();

  const [initializingMfa, setInitializingMfa] = useState(true);
  const [factorState, setFactorState] = useState<EnrolledFactorState | null>(null);
  const [showKeyVault, setShowKeyVault] = useState(false);

  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [isVerifying, setIsVerifying] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'secret' | 'uri' | null>(null);

  const setupOrLoadFactor = useCallback(async (forceNewEnroll = false) => {
    setInitializingMfa(true);
    setErrorMsg(null);

    try {
      const { data: factorsData, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) {
        setErrorMsg(listError.message);
        setInitializingMfa(false);
        return;
      }

      const verifiedTotp = (factorsData?.totp ?? []).find((f) => f.status === 'verified');

      if (verifiedTotp && !forceNewEnroll) {
        setFactorState({
          factorId: verifiedTotp.id,
          isNewEnrollment: false
        });
        setShowKeyVault(false);
        setInitializingMfa(false);
        return;
      }

      // Clean up any unverified stale factors before enrolling a fresh key
      const unverifiedList = (factorsData?.totp ?? []).filter((f) => f.status !== 'verified');
      for (const stale of unverifiedList) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id });
      }

      if (forceNewEnroll && verifiedTotp) {
        await supabase.auth.mfa.unenroll({ factorId: verifiedTotp.id });
      }

      const { data: enrollData, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Yaks Trading Flow Authenticator'
      });

      if (enrollError || !enrollData) {
        setErrorMsg(enrollError?.message || 'Unable to initialize Authenticator key.');
        setInitializingMfa(false);
        return;
      }

      setFactorState({
        factorId: enrollData.id,
        secret: enrollData.totp.secret,
        uri: enrollData.totp.uri,
        qrCode: enrollData.totp.qr_code,
        isNewEnrollment: true
      });
      setShowKeyVault(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to initialize Two-Factor Authenticator');
    } finally {
      setInitializingMfa(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      void setupOrLoadFactor(false);
    }
  }, [isLoading, isAuthenticated, setupOrLoadFactor]);

  const handleCopy = async (text: string, type: 'secret' | 'uri') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const cleanChar = rawValue.replace(/\D/g, '').slice(-1);
    const nextDigits = [...digits];
    nextDigits[index] = cleanChar;
    setDigits(nextDigits);
    if (errorMsg) setErrorMsg(null);

    if (cleanChar && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;

    const nextDigits = ['', '', '', '', '', ''];
    for (let i = 0; i < 6; i++) {
      nextDigits[i] = pasted[i] || '';
    }
    setDigits(nextDigits);
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const fullCode = digits.join('');

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying || isLoggingOut) return;

    if (!factorState?.factorId) {
      setErrorMsg('Authenticator factor is not ready. Please generate a key.');
      return;
    }

    if (fullCode.length !== 6) {
      setErrorMsg('Please enter the complete 6-digit code from your Authenticator app.');
      return;
    }

    setIsVerifying(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: factorState.factorId
      });

      if (challengeError || !challengeData) {
        setErrorMsg(challengeError?.message || 'Could not start 2FA verification challenge.');
        setIsVerifying(false);
        return;
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: factorState.factorId,
        challengeId: challengeData.id,
        code: fullCode
      });

      if (verifyError) {
        setErrorMsg('Invalid 6-digit authenticator code. Please check your Authenticator app and try again.');
        setIsVerifying(false);
        return;
      }

      sessionStorage.setItem('yaks_2fa_verified_session', user?.id || 'verified');
      await refreshAuthState();
      setSuccessMsg('Two-Factor Authenticator verified! Opening Yaks Trading Flow...');

      setTimeout(() => {
        navigate('/admin', { replace: true });
      }, 650);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : '2FA verification failed.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLogoutInstead = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setErrorMsg(null);
    try {
      sessionStorage.removeItem('yaks_2fa_verified_session');
      await signOut();
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (isLoading) {
    return (
      <div className="auth-viewport">
        <BackgroundFX />
        <BrandLogo size="lg" />
        <div style={{ marginTop: '2rem' }}>
          <LoadingDots label="LOADING SECURITY MODULE" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="auth-viewport">
      <BackgroundFX />

      <div className="tfa-card">
        <header className="auth-header" style={{ marginBottom: '1.6rem' }}>
          <div className="auth-header-logo">
            <BrandLogo size="md" />
          </div>
          <h1 className="auth-heading">Two-Factor Authenticator</h1>
          <p className="auth-subheading">
            {factorState?.isNewEnrollment
              ? 'Copy your setup key into your Authenticator app, then enter the 6-digit verification code.'
              : 'Enter the 6-digit dynamic security code from your linked Authenticator app.'}
          </p>

          <div className="tfa-user-chip" title={user?.email || ''}>
            <KeyRound size={14} color="var(--color-electric-blue)" />
            <span>Session:</span>
            <span className="tfa-user-chip-email">{user?.email}</span>
          </div>
        </header>

        {errorMsg && (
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
              marginBottom: '1.2rem'
            }}
            role="alert"
          >
            <AlertOctagon size={18} style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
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
              marginBottom: '1.2rem'
            }}
            role="status"
          >
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span>{successMsg}</span>
          </div>
        )}

        {initializingMfa ? (
          <div style={{ padding: '2rem 0', display: 'flex', justifyContent: 'center' }}>
            <LoadingDots label="PREPARING AUTHENTICATOR" />
          </div>
        ) : (
          <form onSubmit={handleVerify2FA} noValidate>
            {/* Secret Key & QR Code Vault (Shown automatically on first setup, or when toggled) */}
            {showKeyVault && factorState?.secret && (
              <div className="tfa-key-vault">
                <div className="tfa-vault-header">
                  <div className="tfa-vault-title">
                    <QrCode size={16} />
                    <span>Authenticator Setup Key</span>
                  </div>
                  <button
                    type="button"
                    className="btn-tfa-link"
                    onClick={() => setShowKeyVault(false)}
                    style={{ fontSize: '0.74rem' }}
                  >
                    <EyeOff size={14} />
                    <span>Hide Key</span>
                  </button>
                </div>

                {factorState.qrCode && (
                  <div className="tfa-qr-row">
                    <div className="tfa-qr-box">
                      <img
                        src={factorState.qrCode}
                        alt="Authenticator QR Code"
                        width={148}
                        height={148}
                      />
                    </div>
                  </div>
                )}

                <div className="tfa-secret-group">
                  <span className="tfa-secret-label">Secret Key (Copy into Authenticator App)</span>
                  <div className="tfa-secret-bar">
                    <span className="tfa-secret-code">{factorState.secret}</span>
                    <button
                      type="button"
                      className={`btn-tfa-copy ${copiedType === 'secret' ? 'copied' : ''}`}
                      onClick={() => handleCopy(factorState.secret || '', 'secret')}
                    >
                      {copiedType === 'secret' ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedType === 'secret' ? 'Copied!' : 'Copy Key'}</span>
                    </button>
                  </div>
                </div>

                {factorState.uri && (
                  <div className="tfa-secret-group">
                    <span className="tfa-secret-label">Full Setup URI (otpauth://)</span>
                    <div className="tfa-secret-bar">
                      <span className="tfa-secret-code">{factorState.uri}</span>
                      <button
                        type="button"
                        className={`btn-tfa-copy ${copiedType === 'uri' ? 'copied' : ''}`}
                        onClick={() => handleCopy(factorState.uri || '', 'uri')}
                      >
                        {copiedType === 'uri' ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedType === 'uri' ? 'Copied!' : 'Copy URI'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Toggle to reveal or generate a new setup key */}
            {!showKeyVault && (
              <div className="tfa-helper-row" style={{ marginBottom: '1rem' }}>
                <button
                  type="button"
                  className="btn-tfa-link"
                  onClick={() => {
                    if (factorState?.secret) {
                      setShowKeyVault(true);
                    } else {
                      void setupOrLoadFactor(true);
                    }
                  }}
                >
                  <Eye size={15} />
                  <span>
                    {factorState?.secret
                      ? 'Show Authenticator Setup Key & QR'
                      : 'Need a new Authenticator Setup Key? Generate Key'}
                  </span>
                </button>
              </div>
            )}

            {/* 6-Digit Authenticator Code Inputs */}
            <div className="tfa-digits-section">
              <label className="tfa-digits-label" htmlFor="tfa-digit-0">
                Enter 6-Digit Authenticator Code
              </label>
              <div className="tfa-digits-grid">
                {digits.map((digit, idx) => (
                  <input
                    key={idx}
                    id={`tfa-digit-${idx}`}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={1}
                    value={digit}
                    placeholder="•"
                    aria-label={`Digit ${idx + 1}`}
                    className={`tfa-digit-input ${digit ? 'filled' : ''}`}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    onPaste={handlePaste}
                    disabled={isVerifying || isLoggingOut}
                    autoFocus={idx === 0}
                  />
                ))}
              </div>
            </div>

            {/* Primary Verify 2FA Button */}
            <button
              type="submit"
              className="btn-auth-primary"
              disabled={isVerifying || isLoggingOut || fullCode.length !== 6}
              aria-busy={isVerifying}
            >
              {isVerifying ? (
                <LoadingDots label="VERIFYING 2FA" />
              ) : (
                <>
                  <span>Verify &amp; Enter Terminal</span>
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        )}

        {/* Log Out Section Under Two-Factor Authenticator */}
        <div className="tfa-divider">Or Cancel Session</div>

        <button
          type="button"
          className="btn-tfa-logout"
          onClick={handleLogoutInstead}
          disabled={isLoggingOut || isVerifying}
        >
          {isLoggingOut ? (
            <LoadingDots label="SIGNING OUT" />
          ) : (
            <>
              <LogOut size={17} color="var(--color-crimson)" />
              <span>Log Out &amp; Return to Sign In</span>
            </>
          )}
        </button>

        <div className="auth-security-notice">
          <ShieldCheck size={16} color="var(--color-electric-blue)" />
          <span>RFC-6238 TOTP Two-Factor Session Protection</span>
        </div>
      </div>

      <footer className="auth-footer">
        <p>&copy; {new Date().getFullYear()} Yaks Trading Flow. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default TwoFactorAuth;
