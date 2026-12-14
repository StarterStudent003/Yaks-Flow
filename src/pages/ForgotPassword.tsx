import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';
import FormInput from '../components/FormInput';
import LoadingDots from '../components/LoadingDots';
import BackgroundFX from '../components/BackgroundFX';
import { useAuth } from '../contexts/AuthContext';
import { Mail, ArrowLeft, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import '../styles/login.css';

export const ForgotPassword: React.FC = () => {
  const { resetPasswordForEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter the email address linked to your account.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError('Please provide a valid email format (e.g. operator@yaks.com).');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error: resetError } = await resetPasswordForEmail(trimmedEmail);
      if (resetError) {
        setError(resetError.message || 'Unable to send password recovery link. Please try again.');
      } else {
        setSuccess('Password recovery link has been dispatched to your email.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-layout">
      <BackgroundFX />

      <main className="login-main">
        <div className="login-card">
          <header className="login-header">
            <BrandLogo size="lg" />
            <h1 className="login-title">RECOVER ACCESS</h1>
            <p className="login-subtitle">
              Enter your verified email to receive a secure recovery authorization token.
            </p>
          </header>

          {error && (
            <div className="login-alert login-alert-error" role="alert">
              <AlertCircle size={18} className="login-alert-icon" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="login-alert login-alert-success" role="status">
              <CheckCircle2 size={18} className="login-alert-icon" />
              <span>{success}</span>
            </div>
          )}

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <FormInput
              id="recovery-email"
              label="Operator Workstation Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@yaks.com"
              prefixIcon={<Mail size={18} className="form-input-icon" />}
              required
              disabled={isSubmitting || !!success}
              autoComplete="email"
            />

            <button
              type="submit"
              className="login-submit-btn"
              disabled={isSubmitting || !!success}
              style={{ minHeight: '52px' }}
            >
              {isSubmitting ? (
                <LoadingDots label="TRANSMITTING TOKEN" />
              ) : (
                <span>Send Recovery Instructions</span>
              )}
            </button>

            <div style={{ textAlign: 'center', marginTop: '0.5rem' }}>
              <Link to="/login" className="login-forgot-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <ArrowLeft size={14} /> Back to Secure Sign In
              </Link>
            </div>
          </form>

          <footer className="login-card-footer">
            <div className="login-security-badge">
              <ShieldCheck size={14} color="#00E5FF" />
              <span>256-Bit Encrypted Workstation Node</span>
            </div>
          </footer>
        </div>

        <p className="login-copyright">
          &copy; {new Date().getFullYear()} Yaks Trading Flow. All rights reserved.
        </p>
      </main>
    </div>
  );
};

export default ForgotPassword;
