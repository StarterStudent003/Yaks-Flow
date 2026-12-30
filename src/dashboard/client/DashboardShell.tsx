import DashboardLayout from '../DashboardLayout';
import ClientLayout from './ClientLayout';
import ProgressRing from '../maintain/ProgressRing';
import DashboardAds from '../ads/DashboardAds';
import { useAuth } from '../../contexts/AuthContext';

/** Clients get their own arrangement of the dashboard (same sections, different menu and layout). Everyone else keeps the standard one. */
export default function DashboardShell() {
  const { profile, isLoading } = useAuth();
  if (isLoading) return <ProgressRing label="Loading" size={56} />;
  return <>{profile?.role === 'client' ? <ClientLayout /> : <DashboardLayout />}<DashboardAds /></>;
}
// yk-eof
