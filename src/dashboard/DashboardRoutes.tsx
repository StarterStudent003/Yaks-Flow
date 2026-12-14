import { Route, Routes } from 'react-router-dom';
import DashboardLayout from './DashboardLayout';
import OverviewPage from './OverviewPage';
import SectionPage from './SectionPage';

export default function DashboardRoutes() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path=":section" element={<SectionPage />} />
      </Route>
    </Routes>
  );
}
// yk-eof
