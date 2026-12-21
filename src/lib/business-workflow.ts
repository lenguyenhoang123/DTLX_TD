// CN-C01/C04/C14: resolve workflow deep links without exposing an unauthorized tab.
import { isAggregateOnlyRole, isEntityScopedRole } from '@/auth/permissions';

export type StudentWorkspaceTab = 'students' | 'enrollments' | 'admissions';

export function resolveStudentWorkspaceTab(
  requested: string | null,
  canReadEnrollments: boolean,
  canReadAdmissions: boolean,
): StudentWorkspaceTab {
  if (requested === 'enrollments' && canReadEnrollments) return 'enrollments';
  if (requested === 'admissions' && canReadAdmissions) return 'admissions';
  return 'students';
}

export function parseWorkflowFilter(raw: string | null): string | undefined {
  // The nine workflow states are integer IDs, not arbitrary query values.
  return raw !== null && /^[1-9]$/.test(raw) ? raw : undefined;
}

export function canEditManualTrainingProgress(
  user: { role?: string | null; linked_entity_id?: string | null } | null | undefined,
  permissions: ReadonlySet<string>,
): boolean {
  if (!user?.role || !permissions.has('enrollment:write') || user.linked_entity_id) return false;
  return !isEntityScopedRole(user.role) && !isAggregateOnlyRole(user.role);
}
