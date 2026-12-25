import { useAuthStore } from '@/stores/auth';
import {
  isAggregateOnlyRole,
  isEntityScopedRole,
} from '@/auth/permissions';

/** manage: lập, xoá đợt lịch cabin và DAT; edit: thêm, sửa, xoá buổi học. */
export function useScheduleManagement(action: 'manage' | 'edit') {
  const permissions = useAuthStore((s) => s.permissions);
  const role = useAuthStore((s) => s.user?.role);
  return !isEntityScopedRole(role) && !isAggregateOnlyRole(role) &&
    (permissions.has('schedule:manage') || (action === 'edit' && permissions.has('schedule:edit')));
}
