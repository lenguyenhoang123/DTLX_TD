import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '@/components/shared/Feedback';
import { useAuthStore } from '@/stores/auth';
import { defaultHomePathForRole, isPageAccessibleForRole } from '@/auth/permissions';
import { adminReturnPath } from '@/configs/app-routes';

export default function GuestGuard() {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const permissions = useAuthStore((state) => state.permissions);
  const location = useLocation();
  if (status === 'initializing') return <Loading label="Đang khôi phục phiên..." />;
  if (status !== 'authenticated' || !user) return <Outlet />;

  const fallbackHome = defaultHomePathForRole(user.role);
  const rawFrom = location.state?.from;
  if (typeof rawFrom === 'string') {
    const candidate = adminReturnPath(rawFrom);
    const [pathname] = candidate.split('?');
    const slug = pathname.replace(/^\//, '') || 'overview';
    if (slug !== 'overview' && isPageAccessibleForRole(user.role, permissions, slug)) {
      return <Navigate to={candidate} replace />;
    }
  }
  return <Navigate to={fallbackHome} replace />;
}
