import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import DashboardLayout from './DashboardLayout';
import OverviewPage from './OverviewPage';
import SectionPage from './SectionPage';
import { SectionSkeleton } from './Skeleton';

const DailySetupPage = lazy(() => import('./setup/DailySetupPage'));

export default function DashboardRoutes() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="daily-setup" element={<Suspense fallback={<SectionSkeleton />}><DailySetupPage /></Suspense>} />
        <Route path=":section" element={<SectionPage />} />
      </Route>
    </Routes>
  );
}
// yk-eof
