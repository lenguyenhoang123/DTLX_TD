import { useOrgHome } from './org-meta';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '@/components/shared/Feedback';
import { useAuthStore } from '@/stores/auth';
import { canAccessUserPage, resolveAdminHomePage } from '@/auth/permissions';
import { adminReturnPath, appRoutes } from '@/configs/app-routes';
import { useVerifiedWorkspace } from './use-verified-workspace';
import { WorkspaceMetadataStatus } from './workspace-metadata';

export default function GuestGuard() {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const permissions = useAuthStore((state) => state.permissions);
  const location = useLocation();
  const workspace = useVerifiedWorkspace();
  const home = useOrgHome();
  if (status === 'initializing') return <Loading label="Đang khôi phục phiên..." />;
  if (status !== 'authenticated' || !user) return <Outlet />;
  if (user.must_change_pwd) return <Navigate to={appRoutes.changePassword} replace />;
  if (!workspace.model || !workspace.menuModel || !workspace.synced) return <WorkspaceMetadataStatus state={workspace} />;

  const fallbackHome = '/' + (home ?? resolveAdminHomePage(user, permissions, workspace.menuModel));
  const rawFrom = location.state?.from;
  if (typeof rawFrom === 'string') {
    const candidate = adminReturnPath(rawFrom);
    const [pathname] = candidate.split('?');
    const slug = pathname.replace(/^\//, '') || 'overview';
    if (slug !== 'overview' && canAccessUserPage(user, slug, permissions, workspace.menuModel)) {
      return <Navigate to={candidate} replace />;
    }
  }
  return <Navigate to={fallbackHome} replace />;
}
