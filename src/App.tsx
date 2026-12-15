import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import Login from './pages/Login';
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const TwoFactorAuth = lazy(() => import('./pages/TwoFactorAuth'));
const AdminHome = lazy(() => import('./pages/AdminHome'));
import { lazy, Suspense } from 'react';
const DashboardRoutes = lazy(() => import('./dashboard/DashboardRoutes'));

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={null}><Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/verify-2fa" element={<TwoFactorAuth />} />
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
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
