import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import BrandLogo from '../components/BrandLogo';
import LoadingDots from '../components/LoadingDots';
import BackgroundFX from '../components/BackgroundFX';

export const ProtectedRoute: React.FC = () => {
  const { user, isLoading, isAuthenticated, mfaRequired, hasMfaEnabled, aalCurrent } = useAuth();

  if (isLoading) {
    return (
      <div className="auth-viewport">
        <BackgroundFX />
        <BrandLogo size="lg" />
        <div style={{ marginTop: '2rem' }}>
          <LoadingDots label="VERIFYING SESSION" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Two-factor is still required. What changed: a session that the server has already confirmed at the
  // two-factor level (aal2) is accepted in any tab and after the app is reopened, so the code is asked
  // once per sign-in instead of once per tab. A password-only session, or an account with no two-factor
  // set up, is still sent to the verification page.
  const confirmedByServer = hasMfaEnabled && aalCurrent === 'aal2';
  const verifiedInTab = sessionStorage.getItem('yaks_2fa_verified_session') === user?.id;
  if (mfaRequired || !(confirmedByServer || verifiedInTab)) {
    return <Navigate to="/verify-2fa" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
// yk-eof
