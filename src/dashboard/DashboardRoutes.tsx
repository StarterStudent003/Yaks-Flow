import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import DashboardShell from './client/DashboardShell';
import LockGate from './lock/LockGate';
import OverviewPage from './OverviewPage';
import SectionPage from './SectionPage';
import { SectionSkeleton } from './Skeleton';

const DailySetupPage = lazy(() => import('./setup/DailySetupPage'));
const PerfectaPage = lazy(() => import('./perfecta/PerfectaPage'));
const FinancePage = lazy(() => import('./finance/FinancePage'));
const ForumPage = lazy(() => import('./forum/ForumPage'));
const SettingsPage = lazy(() => import('./SettingsPage'));
const NotificationsPage = lazy(() => import('./NotificationsPage'));
const JournalPage = lazy(() => import('./journal/JournalPage'));
const ReportsPage = lazy(() => import('./reports/ReportsPage'));
const RiskPage = lazy(() => import('./risk/RiskPage'));
const MarketPage = lazy(() => import('./market/MarketPage'));
const TasksPage = lazy(() => import('./tasks/TasksPage'));
const NewsPage = lazy(() => import('./news/NewsPage'));
const HeadlinePage = lazy(() => import('./headlines/HeadlinePage'));
const WakePage = lazy(() => import('./wake/WakePage'));
const AnalysisPage = lazy(() => import('./analysis/AnalysisPage'));
const MessagesPage = lazy(() => import('./clients/MessagesPage'));
const SharedReportsPage = lazy(() => import('./clients/SharedReportsPage'));
const ClientsPage = lazy(() => import('./clients/ClientsPage'));
const LivePage = lazy(() => import('./live/LivePage'));
const PostsPage = lazy(() => import('./posts/PostsPage'));

export default function DashboardRoutes() {
  return (
    <Routes>
      <Route element={<LockGate><DashboardShell /></LockGate>}>
        <Route index element={<OverviewPage />} />
        <Route path="daily-setup" element={<Suspense fallback={<SectionSkeleton />}><DailySetupPage /></Suspense>} />
        <Route path="analysis-perfecta" element={<Suspense fallback={<SectionSkeleton />}><PerfectaPage /></Suspense>} />
        <Route path="finance" element={<Suspense fallback={<SectionSkeleton />}><FinancePage /></Suspense>} />
        <Route path="forum" element={<Suspense fallback={<SectionSkeleton />}><ForumPage /></Suspense>} />
        <Route path="settings" element={<Suspense fallback={<SectionSkeleton />}><SettingsPage /></Suspense>} />
        <Route path="notifications" element={<Suspense fallback={<SectionSkeleton />}><NotificationsPage /></Suspense>} />
        <Route path="trade-journal" element={<Suspense fallback={<SectionSkeleton />}><JournalPage /></Suspense>} />
        <Route path="reports" element={<Suspense fallback={<SectionSkeleton />}><ReportsPage /></Suspense>} />
        <Route path="risk-management" element={<Suspense fallback={<SectionSkeleton />}><RiskPage /></Suspense>} />
        <Route path="market-intelligence" element={<Suspense fallback={<SectionSkeleton />}><MarketPage /></Suspense>} />
        <Route path="tasks" element={<Suspense fallback={<SectionSkeleton />}><TasksPage /></Suspense>} />
        <Route path="news/headline/:id" element={<Suspense fallback={<SectionSkeleton />}><HeadlinePage /></Suspense>} />
        <Route path="news" element={<Suspense fallback={<SectionSkeleton />}><NewsPage /></Suspense>} />
        <Route path="wake-up" element={<Suspense fallback={<SectionSkeleton />}><WakePage /></Suspense>} />
        <Route path="analysis-center" element={<Suspense fallback={<SectionSkeleton />}><AnalysisPage /></Suspense>} />
        <Route path="messages" element={<Suspense fallback={<SectionSkeleton />}><MessagesPage /></Suspense>} />
        <Route path="shared-reports" element={<Suspense fallback={<SectionSkeleton />}><SharedReportsPage /></Suspense>} />
        <Route path="clients" element={<Suspense fallback={<SectionSkeleton />}><ClientsPage /></Suspense>} />
        <Route path="posts" element={<Suspense fallback={<SectionSkeleton />}><PostsPage /></Suspense>} />
        <Route path="live-news" element={<Suspense fallback={<SectionSkeleton />}><LivePage /></Suspense>} />
        <Route path=":section" element={<SectionPage />} />
      </Route>
    </Routes>
  );
}
// yk-eof
