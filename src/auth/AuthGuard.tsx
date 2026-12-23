import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '@/components/shared/Feedback';
import { useAuthStore } from '@/stores/auth';
import { useVerifiedWorkspace } from './use-verified-workspace';
import { WorkspaceMetadataStatus } from './workspace-metadata';
import { canAccessUserPage, resolveAdminHomePage } from '@/auth/permissions';
import { useOrgAccessibleRoutes, useOrgHome, useOrgPendingItems, useRbacRevisionSync } from '@/auth/org-meta';
import { appRoutes } from '@/configs/app-routes';

export default function AuthGuard() {
  const status = useAuthStore((state) => state.status);
  const reason = useAuthStore((state) => state.sessionEndReason);
  const user = useAuthStore((state) => state.user);
  const permissions = useAuthStore((state) => state.permissions);
  const location = useLocation();
  // useVerifiedWorkspace đã gồm useOrgMetaPermissionSync (V5.1:
  // effective permissions từ /meta/organization ghi đè resolution
  // cục bộ sau đăng nhập) + xác minh org model/menu fail-closed.
  const workspace = useVerifiedWorkspace();
  // Phase 1: poll rbac revision → grant/revoke lan vào UI trong
  // phiên hiện tại (≤15s) thay vì chờ org-meta stale 5 phút.
  useRbacRevisionSync();
  // Cùng nguồn quyền với TrainingAdmin (accessible_routes từ BE) để hai
  // nơi không chuyển hướng qua lại vô hạn.
  const metaAccessible = useOrgAccessibleRoutes();
  const metaHome = useOrgHome();
  const pending = useOrgPendingItems();
  const previousRole = useRef(user?.role);
  const ready = status === 'authenticated' && !!workspace.menuModel && workspace.synced;
  const roleChanged = ready && previousRole.current != null && previousRole.current !== user?.role;
  const slug = location.pathname.slice(1);
  const denied = ready && location.pathname !== appRoutes.changePassword && !!metaAccessible &&
    !metaAccessible.has(slug) && !(slug.startsWith('pending-') && pending?.has(slug.slice(8)));
  useEffect(() => {
    if (ready) previousRole.current = user?.role;
  }, [ready, user?.role]);
  useEffect(() => {
    if (denied && !roleChanged && !user?.must_change_pwd) toast.info('Bạn không có quyền truy cập trang này.', { id: 'workspace-access-denied' });
  }, [denied, roleChanged, user?.must_change_pwd]);
  if (status === 'initializing') return <Loading label="Đang khôi phục phiên..." />;
  if (status === 'authenticated') {
    if (location.pathname === appRoutes.changePassword) return <Outlet />;
    if (user?.must_change_pwd) return <Navigate to={appRoutes.changePassword} replace />;
    if (!workspace.model || !workspace.menuModel || !workspace.synced) return <WorkspaceMetadataStatus state={workspace} />;
    if (roleChanged || denied || (location.pathname === appRoutes.admin && !metaAccessible &&
        !canAccessUserPage(user, 'overview', permissions, workspace.menuModel))) {
      const home = metaHome ?? resolveAdminHomePage(user, permissions, workspace.menuModel);
      if (home !== slug) return <Navigate to={`/${home}`} replace />;
    }
    return <Outlet />;
  }
  const preserveFrom = reason !== 'logged_out' && reason !== 'password_changed';
  return <Navigate to={appRoutes.login} replace state={preserveFrom ? {from:location.pathname+location.search}:undefined} />;
}
