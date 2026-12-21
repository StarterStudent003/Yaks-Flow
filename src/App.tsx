import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import Login from './pages/Login';
import AppConfig from './dashboard/maintain/AppConfig';
const MaintainerLogin = lazy(() => import('./dashboard/maintain/MaintainerLogin'));
const MaintainerConsole = lazy(() => import('./dashboard/maintain/MaintainerConsole'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const TwoFactorAuth = lazy(() => import('./pages/TwoFactorAuth'));
const AdminHome = lazy(() => import('./pages/AdminHome'));
import { lazy, Suspense } from 'react';
const DashboardRoutes = lazy(() => import('./dashboard/DashboardRoutes'));

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter><AppConfig>
        <Suspense fallback={null}><Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/verify-2fa" element={<TwoFactorAuth />} />
          <Route path="/maintainer/login" element={<MaintainerLogin />} />
          <Route path="/maintainer" element={<MaintainerConsole />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/admin" element={<Navigate to="/dashboard" replace />} />
            <Route path="/welcome" element={<AdminHome />} />
          </Route>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard/*" element={<Suspense fallback={null}><DashboardRoutes /></Suspense>} />
          </Route>
        </Routes></Suspense>
      </AppConfig></BrowserRouter>
    </AuthProvider>
  );
};

export default App;
