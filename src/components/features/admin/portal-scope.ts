import type { QuotaRow } from '@/api/models';
import type { AuthUser } from '@/types/auth';
import { roleScopeKind } from '@/auth/permissions';

export type PortalScope = { role: 'INVESTOR' | 'TEACHER'; entityId: string };

const PORTAL_SCOPE_KIND: Record<PortalScope['role'], string> = {
  INVESTOR: 'investor',
  TEACHER: 'instructor',
};

/** UI affordance only. The API still enforces the authenticated scope.
 * So theo DataScope kind của role (catalog-driven) thay vì role code —
 * custom role gắn scope investor/instructor đúng entity vẫn vào portal. */
export function canReadPortalScope(
  user: AuthUser | null | undefined,
  scope: PortalScope,
  permissions: ReadonlySet<string>,
  required: readonly string[],
): boolean {
  return (
    !!scope.entityId &&
    roleScopeKind(user?.role) === PORTAL_SCOPE_KIND[scope.role] &&
    user?.linked_entity_id === scope.entityId &&
    required.every((permission) => permissions.has(permission))
  );
}

export function remainingSubmissionSlots(row: QuotaRow) {
  return Math.max(0, (row.allocated_slots ?? 0) - (row.filed_count ?? 0));
}

export function investorSubmissionAvailability(
  quota: readonly QuotaRow[],
  investorId: string,
  state: 'loading' | 'error' | 'ready',
) {
  const allocated = quota.filter((row) => investorId && row.investor_id === investorId && row.course_id);
  const options = new Map<string, { id: string; label: string }>();
  for (const row of allocated) {
    if (!row.course_id || row.filed_count == null || remainingSubmissionSlots(row) === 0) continue;
    options.set(row.course_id, { id: row.course_id, label: row.course_code ?? row.course_id });
  }
  const courses = [...options.values()];
  if (state === 'loading') return { courses, reason: 'Đang kiểm tra số hồ sơ được nộp.' };
  if (state === 'error') return { courses, reason: 'Không tải được số hồ sơ được nộp.' };
  if (!allocated.length) return { courses, reason: 'Chưa được phân bổ số hồ sơ được nộp.' };
  if (courses.length) return { courses, reason: undefined };
  if (allocated.some((row) => row.filed_count == null)) {
    return { courses, reason: 'Không tải được số hồ sơ được nộp.' };
  }
  return { courses, reason: 'Đã hết số hồ sơ được nộp.' };
}
