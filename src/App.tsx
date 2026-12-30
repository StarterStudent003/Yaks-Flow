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
const SiteHome = lazy(() => import('./dashboard/site/SiteHome'));
const LegalPage = lazy(() => import('./dashboard/site/LegalPage'));
const LearnPage = lazy(() => import('./dashboard/site/Learn'));
const ToolsPage = lazy(() => import('./dashboard/site/Tools'));
const ClientLogin = lazy(() => import('./dashboard/client/ClientLogin'));
const sitePages = () => import('./dashboard/site/Pages');
const TradersPage = lazy(() => sitePages().then((m) => ({ default: m.TradersPage })));
const MarketsPage = lazy(() => sitePages().then((m) => ({ default: m.MarketsPage })));
const NewsPage = lazy(() => sitePages().then((m) => ({ default: m.NewsPage })));
const UpdatesPage = lazy(() => import('./dashboard/site/FeedPage'));
const CoursePage = lazy(() => import('./dashboard/site/CoursePage'));
const ContactPage = lazy(() => sitePages().then((m) => ({ default: m.ContactPage })));
import { isNativeApp } from './dashboard/site/mode';
import SiteLoader from './dashboard/site/SiteLoader';
import { lazy, Suspense } from 'react';
/** The Owner app is built with VITE_APP_MODE=owner and opens the owner page directly. */
const OWNER = import.meta.env.VITE_APP_MODE === 'owner';
const CLIENT = import.meta.env.VITE_APP_MODE === 'client';
const HOME = OWNER ? '/maintainer' : CLIENT ? '/client' : '/login';
const DashboardRoutes = lazy(() => import('./dashboard/DashboardRoutes'));

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter><AppConfig>
        <Suspense fallback={OWNER || CLIENT || isNativeApp() ? null : <SiteLoader />}><Routes>
          <Route path="/login" element={OWNER ? <Navigate to="/maintainer/login" replace /> : CLIENT ? <Navigate to="/client" replace /> : <Login />} />
          <Route path="/client" element={OWNER ? <Navigate to="/maintainer/login" replace /> : isNativeApp() && !CLIENT ? <Navigate to="/login" replace /> : <ClientLogin />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/verify-2fa" element={<TwoFactorAuth />} />
          <Route path="/maintainer/login" element={<MaintainerLogin />} />
          <Route path="/maintainer" element={<MaintainerConsole />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/admin" element={<Navigate to="/dashboard" replace />} />
            <Route path="/welcome" element={<AdminHome />} />
          </Route>
          <Route path="/" element={OWNER || isNativeApp() ? <Navigate to={HOME} replace /> : <SiteHome />} />
          <Route path="/legal/:kind" element={<LegalPage />} />
          <Route path="/course" element={OWNER || isNativeApp() ? <Navigate to={HOME} replace /> : <CoursePage />} />
          <Route path="/learn" element={OWNER || isNativeApp() ? <Navigate to={HOME} replace /> : <LearnPage />} />
          <Route path="/tools" element={OWNER || isNativeApp() ? <Navigate to={HOME} replace /> : <ToolsPage />} />
          <Route path="/traders" element={OWNER || isNativeApp() ? <Navigate to={HOME} replace /> : <TradersPage />} />
          <Route path="/markets" element={OWNER || isNativeApp() ? <Navigate to={HOME} replace /> : <MarketsPage />} />
          <Route path="/news" element={OWNER || isNativeApp() ? <Navigate to={HOME} replace /> : <NewsPage />} />
          <Route path="/updates" element={OWNER || isNativeApp() ? <Navigate to={HOME} replace /> : <UpdatesPage />} />
          <Route path="/contact" element={OWNER || isNativeApp() ? <Navigate to={HOME} replace /> : <ContactPage />} />
          <Route path="*" element={<Navigate to={HOME} replace />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard/*" element={<Suspense fallback={null}><DashboardRoutes /></Suspense>} />
          </Route>
        </Routes></Suspense>
      </AppConfig></BrowserRouter>
    </AuthProvider>
  );
};

export default App;
