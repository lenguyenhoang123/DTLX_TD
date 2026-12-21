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

/** Quota rows come from dashboard/me, not the unrestricted course catalog. */
export function investorCourseOptions(quota: QuotaRow[], investorId: string) {
  if (!investorId) return [];
  const options = new Map<string, { id: string; label: string }>();
  for (const row of quota) {
    if (!row.course_id || (row.investor_id && row.investor_id !== investorId)) continue;
    options.set(row.course_id, { id: row.course_id, label: row.course_code ?? row.course_id });
  }
  return [...options.values()];
}