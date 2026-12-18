import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import {
  getOrgMetaQueryKey,
  useOrgMeta,
} from '@/api/endpoints/health/health';
import type { OrgMeta, OrgRoleDef } from '@/api/models';
import { UserRole } from '@/api/models';
import { useAuthStore } from '@/stores/auth';

/**
 * /meta/organization là nguồn duy nhất về org model + role catalog +
 * effective permissions (V5.1). FE KHÔNG duy trì permission registry
 * song song với BE: khi meta đã tải, `current_user.permissions` ghi
 * đè lên resolution cục bộ (fallback khi chưa tải/offline).
 */

export type OrgModel = 'INDEPENDENT' | 'SCHOOL_ATTACHED';

/** Toàn bộ role trong registry — fallback khi meta chưa tải
 * (mọi role đều active/assignable trên một môi trường thống nhất;
 * org.model không còn gate role). */
export const ALL_ROLES: readonly UserRole[] = [
  UserRole.SYSTEM_ADMIN,
  UserRole.OWNER,
  UserRole.DIRECTOR,
  UserRole.TRAINING_DIRECTOR,
  UserRole.DOCUMENT_STAFF,
  UserRole.ACCOUNTANT,
  UserRole.ADMIN_STAFF,
  UserRole.TECHNICIAN,
  UserRole.TEACHER_LEADER,
  UserRole.INVESTOR,
  UserRole.TEACHER,
  UserRole.STUDENT,
  UserRole.BOARD_CHAIRMAN,
  UserRole.BOARD_MEMBER,
  UserRole.PRINCIPAL,
  UserRole.VICE_PRINCIPAL,
  UserRole.ACADEMIC_DEPARTMENT,
  UserRole.INSPECTION_STAFF,
  UserRole.ADMISSIONS_STAFF,
  UserRole.EXAM_STAFF,
];

const ORG_META_STALE_MS = 5 * 60_000;

/** Raw org-meta query — chỉ chạy khi đã đăng nhập. */
export function useOrgMetaQuery(enabled = true) {
  const authenticated = useAuthStore((s) => s.status === 'authenticated');
  return useOrgMeta({
    query: {
      enabled: authenticated && enabled,
      staleTime: ORG_META_STALE_MS,
      retry: 1,
    },
  });
}

export function useOrgMetaData(enabled = true): OrgMeta | undefined {
  return useOrgMetaQuery(enabled).data?.data;
}

/** Org model đang áp dụng — mặc định INDEPENDENT khi chưa tải. */
export function useOrgModel(enabled = true): OrgModel {
  return (useOrgMetaData(enabled)?.org_model as OrgModel | undefined) ?? 'INDEPENDENT';
}

/** Role gán được cho tài khoản mới — toàn bộ 20 roles.
 * Fallback: ALL_ROLES khi meta chưa tải. */
export function useAssignableRoles(): readonly UserRole[] {
  const roles = useOrgMetaData()?.assignable_roles;
  return roles && roles.length > 0 ? roles : ALL_ROLES;
}

/** Role active (dùng cho bộ lọc/labels) — toàn bộ registry. */
export function useActiveRoles(): readonly UserRole[] {
  const roles = useOrgMetaData()?.active_roles;
  return roles && roles.length > 0 ? roles : ALL_ROLES;
}

/** Catalog role đầy đủ — chỉ trả khi caller có user:read|user:manage. */
export function useRoleCatalog(): readonly OrgRoleDef[] {
  return useOrgMetaData()?.roles ?? [];
}

/** Tra RoleDef của một role code từ catalog (campus flags, scope…). */
export function useRoleDef(role?: string | null): OrgRoleDef | undefined {
  const catalog = useRoleCatalog();
  return useMemo(
    () => catalog.find((r) => r.code === role),
    [catalog, role],
  );
}

/** Role có thể gán campus_code (ví dụ VICE_PRINCIPAL). */
export function useIsCampusCapable(role?: string | null): boolean {
  return useRoleDef(role)?.campus_capable === true;
}

/** Permission code chỉ grantable qua extra_permissions (owner:*…). */
export function useExtraOnlyPermissions(): readonly string[] {
  return useOrgMetaData()?.extra_only_permissions ?? [];
}

/** Invalidate org meta (sau khi PUT settings org.model). */
export function useInvalidateOrgMeta() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: getOrgMetaQueryKey() });
}

/** Đồng bộ effective permissions BE-resolved → auth store.
 * Gọi ở AuthGuard: chạy sau khi user đăng nhập + meta tải xong.
 * Khi meta lỗi/không có current_user → giữ resolution cục bộ. */
export function useOrgMetaPermissionSync() {
  const setPermissions = useAuthStore((s) => s.setPermissions);
  const qc = useQueryClient();
  const query = useOrgMetaQuery();
  const user = useAuthStore((s) => s.user);
  const meta = query.data?.data as OrgMeta | undefined;
  const perms = meta?.current_user?.role === user?.role && (meta?.org_model === 'SCHOOL_ATTACHED' || meta?.org_model === 'INDEPENDENT') ? meta.current_user?.permissions : undefined;
  const key = perms ? JSON.stringify(perms) : 'unloaded';
  const prevKey = useRef<string | null>(null);
  useEffect(() => {
    // An empty authoritative permission list means all grants were revoked.
    // Never keep the previous cached permission set in this case.
    if (!perms) return;
    setPermissions(new Set(perms));
    // V5.6-A3: effective set thay đổi (revoke/grant override) → cache
    // của các query cũ có thể chứa dữ liệu vượt quyền mới → invalidate
    // mọi query trừ chính org-meta (nguồn đang đọc — tránh refetch loop).
    if (prevKey.current !== null && prevKey.current !== key) {
      const metaKey = getOrgMetaQueryKey()[0];
      void qc.invalidateQueries({
        predicate: (q) => q.queryKey[0] !== metaKey,
      });
    }
    prevKey.current = key;
    // key đủ để so sánh nội dung — perms là array mới mỗi render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, setPermissions, qc]);
  return query;
}
