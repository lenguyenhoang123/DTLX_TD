import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '@/components/shared/Feedback';
import { useAuthStore } from '@/stores/auth';
import { useOrgMetaPermissionSync } from '@/auth/org-meta';
import { appRoutes } from '@/configs/app-routes';

export default function AuthGuard() {
  const status = useAuthStore((state) => state.status);
  const reason = useAuthStore((state) => state.sessionEndReason);
  const location = useLocation();
  // V5.1: effective permissions từ /meta/organization ghi đè lên
  // resolution cục bộ sau khi đăng nhập.
  useOrgMetaPermissionSync();
  if (status === 'initializing') return <Loading label="Đang khôi phục phiên..." />;
  if (status === 'authenticated') return <Outlet />;
  // Khi người dùng chủ động đăng xuất hoặc vừa đổi mật khẩu, không lưu lại route của phiên trước
  // để tránh tài khoản đăng nhập kế tiếp bị điều hướng nhầm sang phân hệ không thuộc quyền.
  const preserveFrom = reason !== 'logged_out' && reason !== 'password_changed';
  return (
    <Navigate
      to={appRoutes.login}
      replace
      state={preserveFrom ? { from: location.pathname + location.search } : undefined}
    />
  );
}
