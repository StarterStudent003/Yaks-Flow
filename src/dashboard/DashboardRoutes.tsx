import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import DashboardLayout from './DashboardLayout';
import OverviewPage from './OverviewPage';
import SectionPage from './SectionPage';
import { SectionSkeleton } from './Skeleton';

const DailySetupPage = lazy(() => import('./setup/DailySetupPage'));
const PerfectaPage = lazy(() => import('./perfecta/PerfectaPage'));
const FinancePage = lazy(() => import('./finance/FinancePage'));
const ForumPage = lazy(() => import('./forum/ForumPage'));
const SettingsPage = lazy(() => import('./SettingsPage'));
const NotificationsPage = lazy(() => import('./NotificationsPage'));

export default function DashboardRoutes() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="daily-setup" element={<Suspense fallback={<SectionSkeleton />}><DailySetupPage /></Suspense>} />
        <Route path="analysis-perfecta" element={<Suspense fallback={<SectionSkeleton />}><PerfectaPage /></Suspense>} />
        <Route path="finance" element={<Suspense fallback={<SectionSkeleton />}><FinancePage /></Suspense>} />
        <Route path="forum" element={<Suspense fallback={<SectionSkeleton />}><ForumPage /></Suspense>} />
        <Route path="settings" element={<Suspense fallback={<SectionSkeleton />}><SettingsPage /></Suspense>} />
        <Route path="notifications" element={<Suspense fallback={<SectionSkeleton />}><NotificationsPage /></Suspense>} />
        <Route path=":section" element={<SectionPage />} />
      </Route>
    </Routes>
  );
}
// yk-eof
