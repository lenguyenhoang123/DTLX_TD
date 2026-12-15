import { UserRole } from '@/api/models';
import { HTML_PAGES, htmlMenuForRole, type HtmlPage } from '@/configs/html-fidelity';

/**
 * UI-only mirror of the backend baseline matrix
 * (`internal/shared/permission.go`). Backend enforces every check —
 * this map only drives menu/route visibility.
 * extra_permissions extend the baseline but never exceed it
 * (known codes only, same rule as the backend resolver).
 */
export const ROLE_PERMISSIONS: Record<UserRole, readonly string[]> = {
  [UserRole.SYSTEM_ADMIN]: [
    'user:read',
    'user:manage',
    'setting:read',
    'setting:manage',
    'audit:read',
    'finance:read',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'data:import',
  ],
  [UserRole.OWNER]: [
    'dashboard:read',
    'report:read',
    'quality:read',
    'setting:read',
    'quota:read',
    'finance:read',
    // A04 §5 (HDSD §19.1) — "cảnh báo được phép xem"; BE lọc
    // aggregate-only, cảnh báo theo giao dịch vẫn cần quyền mở rộng.
    'alert:read',
  ],
  [UserRole.DIRECTOR]: [
    'user:read',
    'setting:read',
    'investor:read',
    'investor:manage',
    'vehicle:read',
    'vehicle:manage',
    'vehicle:inspect',
    'instructor:read',
    'instructor:manage',
    'course:read',
    'course:manage',
    'quota:read',
    'quota:lock',
    'student:read',
    'student:manage',
    'enrollment:read',
    'enrollment:write',
    'schedule:read',
    'schedule:manage',
    'exam:read',
    'exam:manage',
    'finance:read',
    'finance:write',
    'finance:approve',
    'document:read',
    'document:write',
    'report:read',
    'report:approve',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'audit:read',
    'data:import',
    'data:export',
  ],
  [UserRole.TRAINING_DIRECTOR]: [
    'user:read',
    'setting:read',
    'vehicle:read',
    'vehicle:manage',
    'instructor:read',
    'instructor:manage',
    'course:read',
    'course:manage',
    'quota:read',
    'quota:lock',
    'student:read',
    'student:manage',
    'enrollment:read',
    'enrollment:write',
    'schedule:read',
    'schedule:manage',
    'exam:read',
    'exam:manage',
    'yard:book',
    'document:read',
    'document:write',
    'report:read',
    'report:approve',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'data:import',
    'data:export',
  ],
  [UserRole.DOCUMENT_STAFF]: [
    'course:read',
    'setting:read',
    'student:read',
    'student:manage',
    'enrollment:read',
    'enrollment:write',
    'exam:read',
    'exam:manage',
    'submission:read',
    'document:read',
    'document:write',
    'report:read',
    'alert:read',
    'data:import',
    'data:export',
  ],
  [UserRole.ACCOUNTANT]: [
    'investor:read',
    'setting:read',
    'student:read',
    'enrollment:read',
    'exam:read',
    'finance:read',
    'finance:write',
    'document:read',
    'document:write',
    'report:read',
    'alert:read',
    'data:export',
  ],
  [UserRole.ADMIN_STAFF]: [
    'setting:read',
    'student:read',
    'enrollment:read',
    'exam:read',
    'document:read',
    'alert:read',
  ],
  [UserRole.TECHNICIAN]: [
    'setting:read',
    'vehicle:read',
    'vehicle:manage',
    'vehicle:inspect',
    'instructor:read',
    'instructor:manage',
    'schedule:read',
    'yard:book',
    'finance:read',
    'document:read',
    'document:write',
    'alert:read',
    'data:import',
  ],
  [UserRole.TEACHER_LEADER]: [
    'setting:read',
    'course:read',
    'instructor:read',
    'instructor:manage',
    'schedule:read',
    'schedule:manage',
    'student:read',
    'enrollment:read',
    'exam:read',
    'exam:manage',
    'yard:book',
    'document:read',
    'report:read',
    'quality:read',
    'alert:read',
  ],
  [UserRole.INVESTOR]: [
    'setting:read',
    'investor:read',
    'vehicle:read',
    'instructor:read',
    'quota:read',
    // Alignment-01 (HDSD §11.4): lập phiếu nộp hồ sơ cần list khoá —
    // BE scope về khoá có quota của chính NĐT.
    'course:read',
    'student:read',
    'student:manage',
    'enrollment:read',
    'enrollment:write',
    'finance:read',
    'finance:write',
    // A04 §6 (HDSD §19.2) — "HV của nhóm ở kỳ SH gần nhất";
    // sessions/candidates scope-filter theo investor_id.
    'exam:read',
  ],
  [UserRole.TEACHER]: [
    'setting:read',
    'student:read',
    'enrollment:read',
    'schedule:read',
    'document:read',
    'document:write',
    // A04 §7 — "Kỳ sát hạch sắp tới" + in thẻ HV (cert/preview);
    // endpoints đã scope-filter theo instructor_id.
    'exam:read',
    // BC-07 §7 — đăng ký giờ tập sân (ghi) cho chính mình; tách
    // khỏi schedule:read (quyền đọc không thay quyền ghi).
    'yard:book',
    // A03 §12–13 — GV thu hộ / khai báo nộp trong scope chính mình;
    // xác nhận thực nhận vẫn là finance:write của kế toán.
    'yard:collect',
    'yard:remit',
  ],
  [UserRole.STUDENT]: [
    'enrollment:read',
    'exam:read',
    'schedule:read',
    'document:read',
    'alert:read',
  ],
  // ---- V5.1 SCHOOL_ATTACHED roles — mirror internal/shared/role.go ----
  // HĐ trường: aggregate-only như OWNER (BE Aggregate flag). Quyền chi
  // tiết tài chính CHƯA xác nhận → fail-closed, cấp sau qua extra_permissions.
  [UserRole.BOARD_CHAIRMAN]: [
    'dashboard:read',
    'report:read',
    'quality:read',
    'setting:read',
    'alert:read',
    'quota:read',
    'finance:read',
    'document:read',
  ],
  [UserRole.BOARD_MEMBER]: [
    'dashboard:read',
    'report:read',
    'quality:read',
    'setting:read',
    'alert:read',
    'quota:read',
    'finance:read',
    'document:read',
  ],
  // Hiệu trưởng — cấp trường, đọc toàn bộ + ký báo cáo gửi Sở;
  // KHÔNG finance:approve (duyệt chi cấp trường chờ policy V5.6).
  [UserRole.PRINCIPAL]: [
    'user:read',
    'setting:read',
    'investor:read',
    'vehicle:read',
    'instructor:read',
    'course:read',
    'quota:read',
    'student:read',
    'enrollment:read',
    'schedule:read',
    'exam:read',
    'finance:read',
    'submission:read',
    'document:read',
    'report:read',
    'report:approve',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'audit:read',
  ],
  // Phó Hiệu trưởng — campus-capable, đọc + theo dõi, không ghi.
  [UserRole.VICE_PRINCIPAL]: [
    'setting:read',
    'vehicle:read',
    'instructor:read',
    'course:read',
    'quota:read',
    'student:read',
    'enrollment:read',
    'schedule:read',
    'exam:read',
    'document:read',
    'report:read',
    'alert:read',
    'quality:read',
    'dashboard:read',
  ],
  [UserRole.ACADEMIC_DEPARTMENT]: [
    'setting:read',
    'instructor:read',
    'course:read',
    'course:manage',
    'quota:read',
    'student:read',
    'enrollment:read',
    'schedule:read',
    'schedule:manage',
    'exam:read',
    'document:read',
    'document:write',
    'report:read',
    'alert:read',
    'quality:read',
    'dashboard:read',
  ],
  [UserRole.INSPECTION_STAFF]: [
    'setting:read',
    'course:read',
    'student:read',
    'enrollment:read',
    'schedule:read',
    'exam:read',
    'document:read',
    'report:read',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'audit:read',
  ],
  [UserRole.ADMISSIONS_STAFF]: [
    'setting:read',
    'course:read',
    'quota:read',
    'student:read',
    'admission:read',
    'admission:write',
    'submission:read',
    'document:read',
    'document:write',
    'alert:read',
  ],
  [UserRole.EXAM_STAFF]: [
    'setting:read',
    'course:read',
    'quota:read',
    'student:read',
    'enrollment:read',
    'schedule:read',
    'exam:read',
    'exam:manage',
    'submission:read',
    'document:read',
    'document:write',
    'report:read',
    'alert:read',
    'dashboard:read',
  ],
};

/**
 * A03 §9 (HDSD hình 5 tr.11) — năm quyền mở rộng của OWNER, quản
 * lý độc lập qua extra_permissions; không thuộc baseline vai trò
 * nào nên không xuất hiện trong ROLE_PERMISSIONS. BE enforce theo
 * endpoint; mirror này chỉ để render checkbox + ẩn menu.
 */
export const OWNER_EXTRA_PERMISSIONS: readonly string[] = [
  'owner:finance_detail', // xem sổ thu chi row-level
  'owner:salary_view', // xem lương nhân viên — module lương SCP
  'owner:debt_view', // công nợ từng nhà đầu tư
  'owner:approve_large', // duyệt khoản chi lớn
  'owner:report_download', // tải báo cáo / export
];

export const KNOWN_PERMISSIONS: ReadonlySet<string> = new Set([
  ...Object.values(ROLE_PERMISSIONS).flat(),
  ...OWNER_EXTRA_PERMISSIONS,
]);

export const PERMISSION_LABELS: Readonly<Record<string, string>> = {
  'user:read': 'Xem danh sách tài khoản',
  'user:manage': 'Tạo, sửa & khóa tài khoản',
  'setting:read': 'Xem cấu hình hệ thống',
  'setting:manage': 'Chỉnh sửa cấu hình hệ thống',
  'audit:read': 'Tra cứu nhật ký hoạt động',
  'investor:read': 'Xem hồ sơ nhà đầu tư',
  'investor:manage': 'Quản lý nhà đầu tư',
  'vehicle:read': 'Xem danh sách xe tập lái',
  'vehicle:manage': 'Quản lý hồ sơ xe tập lái',
  'vehicle:inspect': 'Chuyển bước xét xe định kỳ',
  'instructor:read': 'Xem danh sách giáo viên',
  'instructor:manage': 'Quản lý hồ sơ giáo viên',
  'course:read': 'Xem khóa học & kế hoạch',
  'course:manage': 'Quản lý khóa học',
  'quota:read': 'Xem phân bổ lưu lượng',
  'quota:lock': 'Chốt chỉ tiêu lưu lượng',
  'student:read': 'Xem hồ sơ học viên',
  'student:manage': 'Tiếp nhận & cập nhật học viên',
  'enrollment:read': 'Xem danh sách ghi danh',
  'enrollment:write': 'Ghi danh & cập nhật tiến độ',
  'schedule:read': 'Xem lịch Cabin & DAT',
  'schedule:manage': 'Xếp lịch Cabin & DAT',
  'yard:book': 'Đăng ký giờ tập sân',
  'yard:collect': 'Ghi nhận thu hộ tiền tập sân',
  'yard:remit': 'Khai báo nộp tiền tập sân',
  'admission:read': 'Xem hồ sơ tuyển sinh trực tuyến',
  'admission:write': 'Xem xét & yêu cầu bổ sung hồ sơ tuyển sinh',
  'exam:read': 'Xem kỳ xét tốt nghiệp & sát hạch',
  'exam:manage': 'Quản lý kỳ thi & kết quả',
  'submission:read': 'Xem phiếu nộp hồ sơ',
  'finance:read': 'Xem sổ sách tài chính',
  'finance:write': 'Lập phiếu thu chi & ghi sổ',
  'finance:approve': 'Phê duyệt chi trong hạn mức',
  'document:read': 'Xem giáo án & tài liệu',
  'document:write': 'Tải lên & quản lý tài liệu',
  'report:read': 'Xem báo cáo tổng hợp',
  'report:approve': 'Phê duyệt Báo cáo 1 & 2',
  'alert:read': 'Xem cảnh báo vận hành',
  'quality:read': 'Xem chỉ số chất lượng đào tạo',
  'dashboard:read': 'Xem bảng điều hành tổng quan',
  'data:import': 'Nhập dữ liệu từ tệp Excel',
  'data:export': 'Trích xuất dữ liệu & báo cáo',
  'owner:finance_detail': 'Xem chi tiết sổ thu chi',
  'owner:salary_view': 'Xem bảng lương & bảo hiểm nhân sự',
  'owner:debt_view': 'Xem chi tiết công nợ nhà đầu tư',
  'owner:approve_large': 'Phê duyệt khoản chi vượt hạn mức Giám đốc',
  'owner:report_download': 'Tải xuất tệp báo cáo tài chính',
};

/** role baseline ∪ extra_permissions (known codes only) — mirrors the
 * backend resolver; used ONLY to hide UI, never for authorization. */
export function resolvePermissions(
  role: UserRole | undefined,
  extra: readonly string[] | undefined,
): ReadonlySet<string> {
  const perms = new Set<string>(role ? ROLE_PERMISSIONS[role] : []);
  for (const p of extra ?? []) if (KNOWN_PERMISSIONS.has(p)) perms.add(p);
  return perms;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.SYSTEM_ADMIN]: 'Quản trị hệ thống',
  [UserRole.OWNER]: 'Chủ sở hữu trung tâm',
  [UserRole.DIRECTOR]: 'Giám đốc trung tâm',
  [UserRole.TRAINING_DIRECTOR]: 'Phó Giám đốc đào tạo',
  [UserRole.DOCUMENT_STAFF]: 'Bộ phận hồ sơ',
  [UserRole.ACCOUNTANT]: 'Kế toán – CSKH',
  [UserRole.ADMIN_STAFF]: 'Hỗ trợ hành chính',
  [UserRole.TECHNICIAN]: 'Kỹ thuật – quản lý xe',
  [UserRole.TEACHER_LEADER]: 'Tổ trưởng giáo viên',
  [UserRole.INVESTOR]: 'Nhà đầu tư',
  [UserRole.TEACHER]: 'Giáo viên',
  [UserRole.STUDENT]: 'Học viên',
  [UserRole.BOARD_CHAIRMAN]: 'Chủ tịch Hội đồng trường',
  [UserRole.BOARD_MEMBER]: 'Thành viên Hội đồng trường',
  [UserRole.PRINCIPAL]: 'Hiệu trưởng',
  [UserRole.VICE_PRINCIPAL]: 'Phó Hiệu trưởng',
  [UserRole.ACADEMIC_DEPARTMENT]: 'Phòng Đào tạo',
  [UserRole.INSPECTION_STAFF]: 'Phòng Thanh tra – Khảo thí – BĐCL',
  [UserRole.ADMISSIONS_STAFF]: 'Bộ phận tuyển sinh',
  [UserRole.EXAM_STAFF]: 'Bộ phận thi và sát hạch',
};

/**
 * Admin sidebar page → required permission (any-of). Pages left out
 * are visible to every authenticated user. The screens are still
 * mock-backed; the mapping follows the module each page will query.
 */
export const PAGE_PERMISSIONS: Record<string, readonly string[]> = {
  // Trang render danh sách khóa + stats — truy vấn cần course:read
  // (enrollment:read một mình để Select rỗng + query lỗi ngầm).
  workflow: ['course:read'],
  alerts: ['alert:read'],
  investors: ['investor:read'],
  vehicles: ['vehicle:read'],
  inspections: ['vehicle:read'],
  teachers: ['instructor:read'],
  allocation: ['quota:read'],
  courses: ['course:read'],
  // Trang render CoursesPage — truy vấn cần course:read (report:read
  // chỉ mở tab báo cáo bên trong, không đủ để tải trang).
  report1: ['course:read'],
  students: ['student:read'],
  submissions: ['finance:read', 'submission:read'],
  violations: ['student:read'],
  cabins: ['schedule:read'],
  dat: ['schedule:read'],
  graduation: ['exam:read'],
  'graduation-sessions': ['exam:read'],
  'graduation-results': ['exam:read'],
  report2: ['report:read'],
  certificates: ['exam:read'],
  exams: ['exam:read'],
  candidates: ['exam:read'],
  'yard-bookings': ['finance:read', 'yard:book'],
  finance: ['finance:read'],
  vouchers: ['finance:read'],
  payroll: ['finance:read'],
  budgets: ['finance:read'],
  'finance-reports': ['finance:read'],
  expenses: ['finance:read'],
  transactions: ['finance:read'],
  reconcile: ['finance:read'],
  // FinanceAlertsPage gọi /finance/alerts — alert:read một mình
  // (STUDENT/ADMIN_STAFF/DOCUMENT_STAFF) không đủ → 403.
  'finance-alerts': ['finance:read'],
  'data-hub': ['data:import'],
  documents: ['document:read'],
  // [BUG-08] HDSD §1.2 tr.4–5: "Quy định & lộ trình" thuộc menu mọi
  // vai trò trừ học viên — gate bằng setting:read (khớp BE, không
  // cấp document:read cho OWNER/SYSADMIN/INVESTOR chỉ để hiện trang).
  regulations: ['setting:read'],
  evaluations: ['enrollment:write'],
  quality: ['quality:read'],
  'my-center': ['dashboard:read'],
  'my-group': ['investor:read'],
  'my-teaching': ['schedule:read'],
  'my-learning': ['enrollment:read'],
  accounts: ['user:read'],
  settings: ['setting:read'],
  audit: ['audit:read'],
};

/**
 * [BUG-07 + A03 §9] Trang tài chính row-level — mặc định trả 403
 * với scope AggregateOnly (OWNER) nên ẩn khỏi menu. A03: OWNER
 * được cấp quyền mở rộng tương ứng thì mở lại (BE vẫn enforce
 * từng endpoint — map này chỉ để hiện đúng chức năng đã cấp).
 */
export const PAGE_AGGREGATE_OVERRIDE: Record<string, readonly string[]> = {
  // Xem sổ thu chi row-level.
  submissions: ['owner:finance_detail', 'owner:debt_view'],
  transactions: ['owner:finance_detail'],
  reconcile: ['owner:finance_detail', 'owner:debt_view'],
  'yard-bookings': ['owner:finance_detail'],
  // Duyệt khoản chi lớn cần xem danh sách hóa đơn / phiếu chi chờ duyệt.
  expenses: ['owner:finance_detail', 'owner:approve_large'],
  vouchers: ['owner:finance_detail', 'owner:approve_large'],
  payroll: ['owner:salary_view', 'owner:finance_detail'],
};

export const AGGREGATE_BLOCKED_PAGES: ReadonlySet<string> = new Set(
  Object.keys(PAGE_AGGREGATE_OVERRIDE),
);

/** OWNER (AggregateOnly) bị chặn trang row-level trừ khi giữ một
 * trong các quyền mở rộng khai báo cho trang đó. */
export function aggregateBlockedFor(perms: ReadonlySet<string>, page: string): boolean {
  const overrides = PAGE_AGGREGATE_OVERRIDE[page];
  return !!overrides && !overrides.some((p) => perms.has(p));
}

/** Roles có DataScope AggregateOnly phía BE (Aggregate flag trong
 * role.go): OWNER + các ghế Hội đồng trường SCHOOL_ATTACHED. */
const AGGREGATE_ONLY_ROLES: ReadonlySet<string> = new Set([
  'OWNER',
  'BOARD_CHAIRMAN',
  'BOARD_MEMBER',
]);
export function isAggregateOnlyRole(role: string | undefined | null): boolean {
  return !!role && AGGREGATE_ONLY_ROLES.has(role);
}

export function hasPermission(perms: ReadonlySet<string>, perm: string): boolean {
  return perms.has(perm);
}

export function hasAnyPermission(perms: ReadonlySet<string>, required: readonly string[]): boolean {
  return required.length === 0 || required.some((p) => perms.has(p));
}

/** Trang staff-only / center-only: một số vai trò giữ finance:read hoặc
 * setting:read cho phạm vi hẹp (VD: INVESTOR xem phiếu nộp/hóa đơn nhóm mình,
 * TECHNICIAN xem hóa đơn xe, các vai trò nội bộ đọc cấu hình biểu phí/quy định)
 * nhưng không thuộc thẩm quyền quản trị tài chính trung tâm hay cài đặt hệ thống. */
export const PAGE_ROLE_EXCLUDE: Record<string, readonly string[]> = {
  evaluations: ['INVESTOR'],
  // Các trang tài chính toàn trung tâm: ẩn với INVESTOR (scope nhóm) và TECHNICIAN (chỉ xem hóa đơn xe & tập sân).
  finance: ['INVESTOR', 'TECHNICIAN'],
  vouchers: ['INVESTOR', 'TECHNICIAN'],
  payroll: ['INVESTOR', 'TECHNICIAN'],
  budgets: ['INVESTOR', 'TECHNICIAN'],
  'finance-reports': ['INVESTOR', 'TECHNICIAN'],
  transactions: ['INVESTOR', 'TECHNICIAN'],
  reconcile: ['INVESTOR', 'TECHNICIAN'],
  'finance-alerts': ['INVESTOR', 'TECHNICIAN'],
  submissions: ['TECHNICIAN'],
  'yard-bookings': ['INVESTOR'],
  // Trang Cài đặt hệ thống chỉ dành cho Quản trị hệ thống, Chủ sở hữu,
  // Giám đốc trung tâm và Hiệu trưởng (cấp trường SCHOOL_ATTACHED).
  settings: [
    'TRAINING_DIRECTOR',
    'DOCUMENT_STAFF',
    'ACCOUNTANT',
    'ADMIN_STAFF',
    'TECHNICIAN',
    'TEACHER_LEADER',
    'INVESTOR',
    'TEACHER',
    'STUDENT',
    'BOARD_CHAIRMAN',
    'BOARD_MEMBER',
    'VICE_PRINCIPAL',
    'ACADEMIC_DEPARTMENT',
    'INSPECTION_STAFF',
    'ADMISSIONS_STAFF',
    'EXAM_STAFF',
  ],
};

export const PORTAL_HOME: Record<string, string> = {
  OWNER: 'my-center',
  INVESTOR: 'my-group',
  TEACHER: 'my-teaching',
  STUDENT: 'my-learning',
};

export const PORTAL_ROLE: Record<string, string> = {
  'my-center': 'OWNER',
  'my-group': 'INVESTOR',
  'my-teaching': 'TEACHER',
  'my-learning': 'STUDENT',
};

export function canAccessPage(perms: ReadonlySet<string>, page: string): boolean {
  const required = PAGE_PERMISSIONS[page];
  return !required || hasAnyPermission(perms, required);
}

/** Kiểm tra quyền truy cập trang đầy đủ theo vai trò + quyền hiệu lực (dùng chung cho menu, guard và redirect sau đăng nhập). */
export function isPageAccessibleForRole(
  role: string | undefined,
  perms: ReadonlySet<string>,
  page: string,
): boolean {
  return (
    canAccessPage(perms, page) &&
    !(isAggregateOnlyRole(role) && aggregateBlockedFor(perms, page)) &&
    (!PORTAL_ROLE[page] || PORTAL_ROLE[page] === role ||
      (page === 'my-center' && isAggregateOnlyRole(role))) &&
    !(role != null && PAGE_ROLE_EXCLUDE[page]?.includes(role))
  );
}

export function defaultHomePathForRole(role: string | undefined): string {
  const home = defaultAdminPage(role);
  return `/${home}`;
}

/**
 * Live admin navigation is narrower than the raw API permission set.
 * HTML V4 is the main menu; these explicit A06 extensions preserve existing
 * business functions without advertising all permission-compatible pages.
 * Never map the proposed governance roles to OWNER.
 */
export const ROLE_ADDITIONAL_PAGES: Readonly<Record<UserRole, readonly string[]>> = {
  SYSTEM_ADMIN: ['regulations', 'quality', 'expenses', 'evaluations', 'export'],
  OWNER: ['my-center', 'allocation', 'finance', 'alerts', 'quality', 'regulations', 'expenses', 'transactions', 'reconcile', 'submissions', 'yard-bookings', 'finance-alerts', 'vouchers', 'payroll', 'budgets', 'finance-reports'],
  DIRECTOR: ['accounts', 'settings', 'quality', 'evaluations'],
  TRAINING_DIRECTOR: ['accounts', 'settings', 'quality', 'evaluations'],
  DOCUMENT_STAFF: ['evaluations'],
  ACCOUNTANT: ['report2', 'regulations', 'documents'],
  ADMIN_STAFF: ['regulations', 'documents'],
  TECHNICIAN: ['regulations', 'expenses', 'documents'],
  TEACHER_LEADER: ['quality', 'regulations'],
  INVESTOR: ['regulations'],
  TEACHER: [],
  STUDENT: [],
  // V5.1 SCHOOL_ATTACHED — menu chính đi từ HTML_MENUS; đây là các
  // trang mở rộng thêm ngoài menu V4 cho đúng phạm vi quyền.
  BOARD_CHAIRMAN: ['my-center', 'alerts', 'documents'],
  BOARD_MEMBER: ['my-center', 'alerts', 'documents'],
  PRINCIPAL: ['quality', 'evaluations', 'report2'],
  VICE_PRINCIPAL: ['quality', 'regulations'],
  ACADEMIC_DEPARTMENT: ['quality', 'evaluations', 'report2'],
  INSPECTION_STAFF: ['quality', 'report2'],
  ADMISSIONS_STAFF: ['regulations', 'documents', 'violations'],
  EXAM_STAFF: ['regulations', 'documents', 'report2'],
};

export type AdminRoleUser = {
  role?: string;
  linked_entity_id?: string | null;
  extra_permissions?: readonly string[];
};

export function canAccessUserPage(user: AdminRoleUser | null | undefined, page: string): boolean {
  const role = user?.role;
  if (!role || !Object.hasOwn(ROLE_PERMISSIONS, role)) return false;
  const scoped = ['INVESTOR', 'TEACHER', 'STUDENT'].includes(role);
  if (scoped && !user?.linked_entity_id) return false;
  if (page === 'workspace') return true;
  const menu = htmlMenuForRole(role) ?? [];
  const primary = menu.some((id) => (HTML_PAGES[id].routes as readonly string[]).includes(page));
  if (!primary && !ROLE_ADDITIONAL_PAGES[role as UserRole].includes(page)) return false;
  if (!Object.hasOwn(PAGE_PERMISSIONS, page) && page !== 'overview') return false;
  const perms = resolvePermissions(role as UserRole, user?.extra_permissions);
  return canAccessPage(perms, page) &&
    !(isAggregateOnlyRole(role) && aggregateBlockedFor(perms, page)) &&
    !PAGE_ROLE_EXCLUDE[page]?.includes(role);
}

/** No API is mounted for these role-specific unavailable modules. */
export function unavailableHtmlPage(user: AdminRoleUser | null | undefined, page: string): HtmlPage | undefined {
  if (!page.startsWith('pending-') || !canAccessUserPage(user, 'workspace')) return undefined;
  const id = (htmlMenuForRole(user?.role) ?? []).find((key) => 'pending-' + key === page);
  if (!id) return undefined;
  const routes = HTML_PAGES[id].routes as readonly string[];
  if (routes.some((route) => canAccessUserPage(user, route))) return undefined;
  // A placeholder for a missing implementation must not advertise a restricted
  // row-level finance module to an aggregate-only account.
  if (isAggregateOnlyRole(user?.role)) {
    const perms = resolvePermissions(user?.role as UserRole, user?.extra_permissions);
    if (routes.length && routes.every((route) => aggregateBlockedFor(perms, route))) return undefined;
  }
  return id;
}

export function defaultAdminPage(role?: string | null): string {
  const homes: Readonly<Record<UserRole, string>> = {
    SYSTEM_ADMIN: 'overview',
    OWNER: 'my-center',
    DIRECTOR: 'overview',
    TRAINING_DIRECTOR: 'overview',
    DOCUMENT_STAFF: 'workflow',
    ACCOUNTANT: 'finance',
    ADMIN_STAFF: 'alerts',
    TECHNICIAN: 'inspections',
    TEACHER_LEADER: 'teachers',
    INVESTOR: 'my-group',
    TEACHER: 'my-teaching',
    STUDENT: 'my-learning',
    BOARD_CHAIRMAN: 'my-center',
    BOARD_MEMBER: 'my-center',
    PRINCIPAL: 'overview',
    VICE_PRINCIPAL: 'overview',
    ACADEMIC_DEPARTMENT: 'workflow',
    INSPECTION_STAFF: 'quality',
    ADMISSIONS_STAFF: 'students',
    EXAM_STAFF: 'exams',
  };
  return role && Object.hasOwn(homes, role) ? homes[role as UserRole] : 'overview';
}
