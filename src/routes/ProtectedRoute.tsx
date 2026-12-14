import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import BrandLogo from '../components/BrandLogo';
import LoadingDots from '../components/LoadingDots';
import BackgroundFX from '../components/BackgroundFX';

export const ProtectedRoute: React.FC = () => {
  const { user, isLoading, isAuthenticated, mfaRequired } = useAuth();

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

  const verifiedInTab = sessionStorage.getItem('yaks_2fa_verified_session') === user?.id;
  if (mfaRequired || !verifiedInTab) {
    return <Navigate to="/verify-2fa" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
