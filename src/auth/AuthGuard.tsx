import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '@/components/shared/Feedback';
import { useAuthStore } from '@/stores/auth';
import { useVerifiedWorkspace } from './use-verified-workspace';
import { WorkspaceMetadataStatus } from './workspace-metadata';
import { canAccessUserPage, resolveAdminHomePage } from '@/auth/permissions';
import { appRoutes } from '@/configs/app-routes';

export default function AuthGuard() {
  const status = useAuthStore((state) => state.status);
  const reason = useAuthStore((state) => state.sessionEndReason);
  const user = useAuthStore((state) => state.user);
  const permissions = useAuthStore((state) => state.permissions);
  const location = useLocation();
  const workspace = useVerifiedWorkspace();
  if (status === 'initializing') return <Loading label="Đang khôi phục phiên..." />;
  if (status === 'authenticated') {
    if (location.pathname === appRoutes.changePassword) return <Outlet />;
    if (user?.must_change_pwd) return <Navigate to={appRoutes.changePassword} replace />;
    if (!workspace.model || !workspace.menuModel || !workspace.synced) return <WorkspaceMetadataStatus state={workspace} />;
    if (location.pathname === appRoutes.admin && !canAccessUserPage(user,'overview',permissions,workspace.menuModel)) {
      return <Navigate to={'/' + resolveAdminHomePage(user,permissions,workspace.menuModel)} replace />;
    }
    return <Outlet />;
  }
  const preserveFrom = reason !== 'logged_out' && reason !== 'password_changed';
  return <Navigate to={appRoutes.login} replace state={preserveFrom ? {from:location.pathname+location.search}:undefined} />;
}
