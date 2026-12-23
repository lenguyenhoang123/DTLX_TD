import type { UserRole } from '@/api/models';
import { canAccessUserPage, resolvePermissions, ROLE_LABELS, routeAccessibleForRole } from '@/auth/permissions';
import { ROLE_WORKSPACES, type WorkflowLink } from '@/auth/role-workspaces';
import {
  HTML_ROLE_ORDER,
  HTML_PAGES,
  HTML_GAPS,
  htmlMenuForRole,
  htmlPageForRoute,
  type HtmlPage,
} from '@/configs/html-fidelity';
import { appRoutes } from '@/configs/app-routes';

type ExistingRole = Exclude<UserRole, 'OWNER'>;
// BOARD_CHAIRMAN/BOARD_MEMBER là role thật từ V5.1 (SCHOOL_ATTACHED)
// → đi qua `existing()`. Chỉ COMPANY_DIRECTOR còn là vai trò đề xuất
// (chưa có trong BE UserRole enum).
export type GovernanceRole = 'COMPANY_DIRECTOR';
export type PreviewRole = ExistingRole | GovernanceRole;
export type OrgModelKind = 'INDEPENDENT' | 'SCHOOL_ATTACHED';
interface RoleDefinition {
  label: string;
  scope: string;
  currentRole?: ExistingRole;
  purpose: string;
  steps: readonly WorkflowLink[];
}
const governanceSteps: readonly WorkflowLink[] = [
  {
    page: 'hdqt',
    title: 'Xem tổng quan quản trị',
    handoff: 'Các bộ phận chuyển số liệu tổng hợp; không hiển thị hồ sơ cá nhân.',
  },
  {
    page: 'allocation',
    title: 'Giám sát lưu lượng đào tạo',
    handoff: 'Giám đốc trung tâm cung cấp chỉ tiêu và mức sử dụng.',
  },
  {
    page: 'hdqt',
    title: 'Theo dõi tài chính và công nợ',
    handoff: 'Kế toán tổng hợp số thực thu, thực chi và khoản thu hộ.',
  },
  {
    page: 'budgets',
    title: 'Theo dõi ngân sách',
    handoff: 'Đối chiếu ngân sách năm với số thực hiện.',
  },
  {
    page: 'reports',
    title: 'Xem báo cáo quản trị',
    handoff: 'Tổng hợp kết quả hoạt động theo kỳ.',
  },
];
const ledger: WorkflowLink = {
  page: 'transactions',
  title: 'Xem chi tiết giao dịch được cấp quyền',
  handoff: 'Kế toán cung cấp sổ giao dịch; không tự ghi hoặc sửa sổ.',
};
const payroll: WorkflowLink = {
  page: 'payroll',
  title: 'Xem lương theo quyền',
  handoff: 'Kế toán lập bảng lương; quyền xem chi tiết phải được xác nhận.',
};
const approval = (title: string): WorkflowLink => ({
  page: 'approvals',
  title,
  handoff: 'Phiếu đã duyệt được chuyển cho kế toán thực chi theo hạn mức.',
  write: ['finance:approve'],
});
const governance: Record<GovernanceRole, RoleDefinition> = {
  COMPANY_DIRECTOR: {
    label: 'Giám đốc công ty',
    scope: 'Tổng hợp cấp công ty; duyệt chi trong hạn mức',
    purpose: 'Theo dõi tài chính, ngân sách và phê duyệt theo thẩm quyền.',
    steps: [
      ...governanceSteps,
      ledger,
      payroll,
      approval('Duyệt chi trong hạn mức Giám đốc công ty'),
    ],
  },
};
const scopes: Record<ExistingRole, string> = {
  DIRECTOR: 'Nghiệp vụ toàn trung tâm',
  TRAINING_DIRECTOR: 'Đào tạo và nguồn lực toàn trung tâm theo quyền',
  DOCUMENT_STAFF: 'Hồ sơ và báo cáo theo quyền',
  ACCOUNTANT: 'Tài chính và đối soát theo quyền',
  ADMIN_STAFF: 'Tra cứu, hỗ trợ hành chính theo quyền',
  TECHNICIAN: 'Xe, giấy phép và nguồn lực theo quyền',
  TEACHER_LEADER: 'Điều phối đào tạo theo quyền hiện hành',
  INVESTOR: 'Nhóm nhà đầu tư được liên kết',
  TEACHER: 'Học viên được phân công cho giáo viên đã liên kết',
  STUDENT: 'Hồ sơ của chính học viên đã liên kết',
  SYSTEM_ADMIN: 'Quản trị tài khoản và cấu hình; không mặc định toàn quyền nghiệp vụ',
  BOARD_CHAIRMAN: 'Dữ liệu tổng hợp toàn trung tâm (aggregate-only)',
  BOARD_MEMBER: 'Dữ liệu tổng hợp toàn trung tâm (aggregate-only)',
  PRINCIPAL: 'Đọc toàn bộ vận hành trung tâm cấp trường + ký báo cáo',
  VICE_PRINCIPAL: 'Đọc vận hành trong phạm vi cơ sở được gán',
  ACADEMIC_DEPARTMENT: 'Chương trình, khóa và lịch đào tạo theo quyền',
  INSPECTION_STAFF: 'Đọc toàn bộ nghiệp vụ + nhật ký; không ghi',
  ADMISSIONS_STAFF: 'Hồ sơ tuyển sinh trực tuyến; không ghi danh',
  EXAM_STAFF: 'Kỳ thi, thí sinh và kết quả sát hạch theo quyền',
};
const existing = (role: ExistingRole): RoleDefinition => ({
  label: ROLE_LABELS[role],
  scope: scopes[role],
  currentRole: role,
  ...ROLE_WORKSPACES[role],
});
export const PREVIEW_ROLES: readonly PreviewRole[] = HTML_ROLE_ORDER;

// Mirror internal/shared/role.go RoleDef.Models — 12 role active trong
// INDEPENDENT (OWNER không preview), 19 trong SCHOOL_ATTACHED.
// COMPANY_DIRECTOR (GovernanceRole) chưa triển khai ở mô hình nào.
const INDEPENDENT_ACTIVE: ReadonlySet<PreviewRole> = new Set([
  'DIRECTOR',
  'TRAINING_DIRECTOR',
  'DOCUMENT_STAFF',
  'ACCOUNTANT',
  'ADMIN_STAFF',
  'TECHNICIAN',
  'TEACHER_LEADER',
  'INVESTOR',
  'TEACHER',
  'STUDENT',
  'SYSTEM_ADMIN',
]);

/** Role active trong org model đã chọn — SCHOOL_ATTACHED = mọi
 * ExistingRole trừ OWNER (OWNER chỉ thuộc INDEPENDENT và không nằm
 * trong PREVIEW_ROLES). GovernanceRole (COMPANY_DIRECTOR) chưa được
 * triển khai → không active ở mô hình nào. */
export function roleActiveInModel(role: PreviewRole, model: OrgModelKind): boolean {
  if (model === 'SCHOOL_ATTACHED') return role !== 'COMPANY_DIRECTOR';
  return INDEPENDENT_ACTIVE.has(role);
}

export function isPreviewRole(value: unknown): value is PreviewRole {
  return typeof value === 'string' && PREVIEW_ROLES.some((role) => role === value);
}
export function roleDefinition(role: PreviewRole): RoleDefinition {
  // Only COMPANY_DIRECTOR is absent from the generated V5.1 role registry.
  // A preview descriptor is still never an authenticated session or a grant.
  return role === 'COMPANY_DIRECTOR'
    ? governance.COMPANY_DIRECTOR
    : existing(role);
}
export function rolePreviewPath(role?: PreviewRole, page?: string): string {
  return appRoutes.rolePreview + (role ? '/' + role + (page ? '/' + page : '') : '');
}
export function isCurrentPreviewPage(role: PreviewRole, page: string, model: OrgModelKind = 'INDEPENDENT'): boolean {
  const current = roleDefinition(role).currentRole;
  if (model === 'SCHOOL_ATTACHED') {
    return !!current && !!htmlPageForRoute(role, page, model) &&
      routeAccessibleForRole(current, resolvePermissions(current, []), page);
  }
  // Pure menu-policy evaluation only: this descriptor is never put in the
  // auth store, localStorage, a JWT, headers or an API request.
  return (
    !!current &&
    canAccessUserPage(
      { role: current, linked_entity_id: 'preview-only' },
      page,
      undefined,
      model,
    )
  );
}
export interface PreviewPage {
  id: HtmlPage | 'workspace';
  label: string;
  current: boolean;
  gap?: string;
}
export interface PreviewGroup {
  title: string;
  pages: PreviewPage[];
}
/** Exact target menu, independent of the current permission snapshot. */
export function previewGroups(role: PreviewRole, model: OrgModelKind = 'INDEPENDENT'): PreviewGroup[] {
  return [
    {
      title: 'Chức năng',
      pages: (htmlMenuForRole(role, model) ?? []).map((id) => ({
        id,
        label: HTML_PAGES[id].label,
        current: HTML_PAGES[id].routes.some((route) => isCurrentPreviewPage(role, route, model)),
        gap: HTML_GAPS[id],
      })),
    },
  ];
}
export function previewHome(role: PreviewRole, model: OrgModelKind = 'INDEPENDENT'): HtmlPage {
  if (model === 'SCHOOL_ATTACHED') {
    const page = htmlMenuForRole(role, model)?.find((id) =>
      HTML_PAGES[id].routes.some((route) => isCurrentPreviewPage(role, route, model)),
    );
    if (page) return page;
  }
  return htmlMenuForRole(role, model)![0];
}
export function findPreviewPage(role: PreviewRole, page: string, model: OrgModelKind = 'INDEPENDENT'): PreviewPage | undefined {
  if (page === 'workspace') return { id: 'workspace', label: 'Luồng công việc', current: false };
  const pages = previewGroups(role, model).flatMap((group) => group.pages);
  const exact = pages.find((item) => item.id === page);
  if (exact) return exact;
  const parent = htmlPageForRoute(role, page, model);
  return pages.find((item) => item.id === parent);
}
export function workflowPreviewPage(role: PreviewRole, page: string): PreviewPage | undefined {
  return findPreviewPage(role, page);
}
