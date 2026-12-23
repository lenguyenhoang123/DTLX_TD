import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import {
  getOrgMetaQueryKey,
  useOrgMeta,
} from '@/api/endpoints/health/health';
import type { OrgMeta, OrgRoleDef } from '@/api/models';
import type { OrgRouteDef as OrgRouteDefBase } from '@/api/models';
import { UserRole } from '@/api/models';
import { customInstance } from '@/api/mutator/custom-instance';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';

/**
 * /meta/organization là nguồn duy nhất về org model + role catalog +
 * effective permissions (V5.1). FE KHÔNG duy trì permission registry
 * song song với BE: khi meta đã tải, `current_user.permissions` ghi
 * đè lên resolution cục bộ (fallback khi chưa tải/offline).
 */

export type OrgModel = 'INDEPENDENT' | 'SCHOOL_ATTACHED';

/** Nhãn hiển thị tiếng Việt của org model — enum kỹ thuật không lộ ra UI. */
export const ORG_MODEL_LABELS: Record<OrgModel, string> = {
  INDEPENDENT: 'Trung tâm độc lập',
  SCHOOL_ATTACHED: 'Trực thuộc trường',
};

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

const ROLES_WITHOUT_OWNER = ALL_ROLES.filter((role) => role !== UserRole.OWNER);

/** Fallback chỉ hiện OWNER khi đã xác nhận mô hình độc lập. */
export function useAssignableRoles(): readonly UserRole[] {
  const meta = useOrgMetaData();
  return meta?.assignable_roles ??
    (meta?.org_model === 'INDEPENDENT' ? ALL_ROLES : ROLES_WITHOUT_OWNER);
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

/** catalogRoleDef mở rộng — alias giữ tên cũ (Phase 5: structural
 * flags sys_config/finance_narrow đã thành quyền thật — console
 * Cài đặt → setting:console, sổ cái tài chính → finance:hub). */
export function catalogRoleDefExt(
  role?: string | null,
): OrgRoleDef | undefined {
  return catalogRoleDef(role);
}

/** Catalog permission codes từ BE (admin — user:read/manage mới có
 * field `permissions`). undefined với user thường → caller fallback
 * static mirror. Non-hook cho sync fns. */
export function catalogPermissionCodes(): readonly string[] | undefined {
  const cached = queryClient.getQueryData<{ data?: OrgMeta }>(
    getOrgMetaQueryKey(),
  );
  return cached?.data?.permissions;
}

/** Snapshot RoleDef từ org-meta cache — non-hook, dùng cho các sync
 * function (canAccessUserPage…). BE trả catalog cho mọi user đăng
 * nhập (Phase 1) nên nguồn này luôn có sau khi meta tải; trước đó
 * trả undefined và caller tự quyết fallback an toàn. */
export function catalogRoleDef(
  role?: string | null,
): OrgRoleDef | undefined {
  const cached = queryClient.getQueryData<{ data?: OrgMeta }>(
    getOrgMetaQueryKey(),
  );
  return cached?.data?.roles?.find((r) => r.code === role);
}

/** RBAC revision poll — phát hiện grant/revoke mới trong phiên đăng
 * nhập hiện tại mà không chờ org-meta stale (5 phút). Khi revision
 * đổi → invalidate org-meta → effective perms re-sync qua
 * useOrgMetaPermissionSync. Endpoint nhẹ, mọi user authed gọi được. */
const RBAC_REVISION_POLL_MS = 15_000;
export function useRbacRevisionSync() {
  const qc = useQueryClient();
  const authenticated = useAuthStore((s) => s.status === 'authenticated');
  const prev = useRef<number | null>(null);
  useQuery({
    queryKey: ['rbac-revision'],
    enabled: authenticated,
    refetchInterval: RBAC_REVISION_POLL_MS,
    staleTime: 0,
    retry: 1,
    queryFn: async ({ signal }) => {
      const res = await customInstance<{ data?: { revision?: number } }>(
        { url: '/api/v1/rbac/revision', method: 'GET' },
        { signal },
      );
      const rev = res?.data?.revision ?? 0;
      if (prev.current !== null && prev.current !== rev) {
        void qc.invalidateQueries({ queryKey: getOrgMetaQueryKey() });
      }
      prev.current = rev;
      return rev;
    },
  });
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

// ---------- Phase 2 — Page catalog (BE single source of truth) ----------

/** Mục menu đã resolve cho user hiện tại (BE trả route đầu tiên được
 * phép truy cập). */
export interface OrgMenuEntry {
  id: string;
  label: string;
  icon?: string;
  group: string;
  route: string;
}

/** Trình bày trang (catalog `pages`) — không chứa authz. */
export interface OrgPageDef {
  id: string;
  label: string;
  icon?: string;
  group: string;
  routes: string[];
  standalone?: boolean;
}

/** Điều kiện truy cập route (catalog `routes`) — mirror FE dùng khi
 * meta chưa tải hoặc đánh giá cho role KHÁC (demo/preview).
 * `perm_mode`/`standalone` chỉ tồn tại trong mirror ROUTE_DEFS —
 * BE không emit 2 field này trên wire. */
export interface OrgRouteDef extends OrgRouteDefBase {
  perm_mode?: 'ANY' | 'ALL';
  standalone?: boolean;
}

/** OrgMeta phần mở rộng Phase 2 — orval models regenerate sau; local
 * type tránh sửa file generated. */
export interface OrgMetaExtended extends OrgMeta {
  rbac_revision?: number;
  pages?: OrgPageDef[];
  routes?: OrgRouteDef[];
  current_user?: OrgMeta['current_user'] & {
    home?: string;
    menu?: OrgMenuEntry[];
    accessible_routes?: string[];
    extra_routes?: string[];
    pending_items?: string[];
  };
}

/** Snapshot org-meta cache — non-hook, dùng cho sync fns. */
export function orgMetaCached(): OrgMetaExtended | undefined {
  return queryClient.getQueryData<{ data?: OrgMetaExtended }>(
    getOrgMetaQueryKey(),
  )?.data;
}

export function useOrgMetaExtended(): OrgMetaExtended | undefined {
  return useOrgMetaData() as OrgMetaExtended | undefined;
}

/** Menu đã resolve của user hiện tại — undefined khi meta chưa tải. */
export function useOrgMenu(): readonly OrgMenuEntry[] | undefined {
  return useOrgMetaExtended()?.current_user?.menu;
}

/** Route guard: set route user hiện tại được vào (đã resolve BE). */
export function useOrgAccessibleRoutes(): ReadonlySet<string> | undefined {
  const routes = useOrgMetaExtended()?.current_user?.accessible_routes;
  return useMemo(
    () => (routes ? new Set(routes) : undefined),
    [routes],
  );
}

/** Menu item của role chưa có route nào truy cập được → placeholder. */
export function useOrgPendingItems(): ReadonlySet<string> | undefined {
  const items = useOrgMetaExtended()?.current_user?.pending_items;
  return useMemo(() => (items ? new Set(items) : undefined), [items]);
}

/** Trang chủ đã resolve cho user hiện tại (BE). */
export function useOrgHome(): string | undefined {
  return useOrgMetaExtended()?.current_user?.home;
}

/** Nghiệp vụ bổ sung ngoài menu chính (workspace card) — BE resolve. */
export function useOrgExtraRoutes(): readonly string[] | undefined {
  return useOrgMetaExtended()?.current_user?.extra_routes;
}

/** Route catalog (điều kiện authz) — mirror cho role khác/preview. */
export function useOrgRouteDefs(): readonly OrgRouteDef[] | undefined {
  return useOrgMetaExtended()?.routes;
}

/** Phase 3-A2 — trạng thái tải org-meta dùng cho fail-closed gate:
 * phân biệt "đang tải lần đầu" (hiển thị Loading) vs "lỗi/không có
 * catalog mở rộng" (fail-closed — chặn cả nav lẫn route guard). */
export function useOrgMetaReady(): {
  ready: boolean;
  loading: boolean;
  error: boolean;
} {
  const q = useOrgMetaQuery();
  const ext = q.data?.data as OrgMetaExtended | undefined;
  const ready = !!ext?.current_user?.accessible_routes;
  return {
    ready,
    // Chỉ coi là "đang tải" khi chưa từng có data — lần refetch sau
    // (revision poll) không được che UI bằng màn loading.
    loading: !ready && (q.isPending || (q.isFetching && !q.data)),
    error: !ready && q.isError,
  };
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
