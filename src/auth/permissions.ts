import { UserRole } from '@/api/models';
import { HTML_PAGES, htmlMenuForRole, type HtmlPage, type HtmlMenuModel } from '@/configs/html-fidelity';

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
    // V5.5 CN-I02/CN-B02 — quản trị phân quyền + cơ cấu tổ chức.
    'rbac:read',
    'rbac:manage',
    'org:read',
    'org:manage',
    'resolution:read',
    'resolution:manage',
    'task:read',
    // CN-I05 — văn bản & giải đáp.
    'legal:read',
    'legal:faq',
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
    // CN-I05: cổng chủ sở hữu có trang "Quy định & lộ trình".
    'legal:read',
  ],
  [UserRole.DIRECTOR]: [
    'user:read',
    'setting:read',
    'investor:read',
    'investor:manage',
    'vehicle:read',
    'vehicle:manage',
    'vehicle:maintain',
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
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
    'report:read',
    'report:approve',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'audit:read',
    'data:import',
    'data:export',
    // V5.5 — GĐ điều hành: cơ cấu + nghị quyết + giao việc full.
    'org:read',
    'org:personnel_manage',
    'resolution:read',
    'resolution:update',
    'task:read',
    'task:manage',
    'task:update',
  ],
  [UserRole.TRAINING_DIRECTOR]: [
    'user:read',
    'setting:read',
    'vehicle:read',
    'vehicle:manage',
    'vehicle:maintain',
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
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
    'report:read',
    'report:approve',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'data:import',
    'data:export',
    'org:read',
    'resolution:read',
    'task:read',
    'task:update',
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
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
    'report:read',
    'alert:read',
    'data:import',
    'data:export',
    'org:read',
    'resolution:read',
    'task:read',
    'task:update',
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
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
    'report:read',
    'alert:read',
    'data:export',
    'org:read',
    'task:read',
    'task:update',
  ],
  [UserRole.ADMIN_STAFF]: [
    'setting:read',
    'student:read',
    'enrollment:read',
    'exam:read',
    'document:read',
    // CN-I05: đọc văn bản quy định (vốn qua document:read).
    'legal:read',
    'alert:read',
    'org:read',
    'task:read',
    'task:update',
  ],
  [UserRole.TECHNICIAN]: [
    'setting:read',
    'vehicle:read',
    'vehicle:manage',
    'vehicle:maintain',
    'vehicle:inspect',
    'instructor:read',
    'instructor:manage',
    'schedule:read',
    'yard:book',
    'finance:read',
    'document:read',
    'document:write',
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
    'alert:read',
    'data:import',
    'org:read',
    'task:read',
    'task:update',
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
    // CN-I05: đọc văn bản quy định (vốn qua document:read).
    'legal:read',
    'report:read',
    'quality:read',
    'alert:read',
    'org:read',
    'task:read',
    'task:update',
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
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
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
    'legal:read',
    'org:read',
    'resolution:read',
    'resolution:manage',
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
    'legal:read',
    'org:read',
    'resolution:read',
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
    'legal:read',
    'report:read',
    'report:approve',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'audit:read',
    // V5.5 — Hiệu trưởng điều hành trường: nghị quyết + giao việc full.
    'org:read',
    'org:personnel_manage',
    'resolution:read',
    'resolution:manage',
    'resolution:update',
    'task:read',
    'task:manage',
    'task:update',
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
    'legal:read',
    'report:read',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'org:read',
    'resolution:read',
    'task:read',
    'task:update',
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
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
    'report:read',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'org:read',
    'resolution:read',
    'task:read',
    'task:update',
  ],
  [UserRole.INSPECTION_STAFF]: [
    'setting:read',
    'course:read',
    'student:read',
    'enrollment:read',
    'schedule:read',
    'exam:read',
    'document:read',
    'legal:read',
    'report:read',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'audit:read',
    'org:read',
    'resolution:read',
    'task:read',
    'task:update',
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
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
    'alert:read',
    'org:read',
    'task:read',
    'task:update',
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
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
    'report:read',
    'alert:read',
    'dashboard:read',
    'org:read',
    'resolution:read',
    'task:read',
    'task:update',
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

/**
 * CN-B05 tr.7 (V5.6) — năm quyền mở rộng của Hội đồng trường,
 * gương theo owner:*; chỉ gán qua extra_permissions (BOARD_*
 * baseline vẫn aggregate-only đối với dữ liệu học viên — đây là
 * mặt dữ liệu TÀI CHÍNH, tách biệt PII).
 */
export const BOARD_EXTRA_PERMISSIONS: readonly string[] = [
  'board:finance_detail', // xem chi tiết sổ thu chi row-level
  'board:salary_view', // xem lương từng nhân viên
  'board:debt_view', // xem công nợ từng đối tác
  'board:approve_large', // duyệt khoản chi lớn — tầng cao nhất SCHOOL_ATTACHED (CN-G03)
  'board:report_download', // tải báo cáo
];

export const KNOWN_PERMISSIONS: ReadonlySet<string> = new Set([
  ...Object.values(ROLE_PERMISSIONS).flat(),
  ...OWNER_EXTRA_PERMISSIONS,
  ...BOARD_EXTRA_PERMISSIONS,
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
  'vehicle:maintain': 'Cập nhật km và ghi bảo dưỡng xe',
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
  // CN-B05 (V5.6) — quyền mở rộng Hội đồng trường (extra_permissions).
  'board:finance_detail': 'Xem chi tiết sổ thu chi',
  'board:salary_view': 'Xem lương từng nhân viên',
  'board:debt_view': 'Xem công nợ từng đối tác',
  'board:approve_large': 'Duyệt khoản chi lớn vượt hạn mức Hiệu trưởng',
  'board:report_download': 'Tải xuất tệp báo cáo',
  // V5.5 CN-I02 — quản trị phân quyền (quyền nhạy cảm, khóa tự cấp).
  'rbac:read': 'Xem ma trận vai trò & phân quyền',
  'rbac:manage': 'Tùy chỉnh & sao chép phân quyền vai trò',
  // V5.5 CN-B02 — cơ cấu tổ chức.
  'org:read': 'Xem sơ đồ & đơn vị tổ chức',
  'org:manage': 'Quản lý cơ cấu và đơn vị tổ chức',
  'org:personnel_manage': 'Cập nhật phân công nhân sự & RACI',
  // V5.5 CN-B04 — nghị quyết.
  'resolution:read': 'Xem nghị quyết & tiến độ',
  'resolution:manage': 'Tạo & chỉnh sửa nghị quyết',
  'resolution:update': 'Cập nhật kết quả thực hiện nghị quyết',
  // V5.5 CN-B06 — giao việc.
  'task:read': 'Xem toàn bộ công việc được giao',
  'task:manage': 'Tạo & giao công việc',
  'task:update': 'Cập nhật tiến độ công việc của mình',
  // CN-I05 — văn bản & giải đáp.
  'legal:read': 'Xem trang Văn bản & giải đáp',
  'legal:manage': 'Thêm, sửa, xoá văn bản quy định',
  'legal:verify': 'Xác minh tình trạng pháp lý văn bản',
  'legal:faq': 'Quản lý danh mục FAQ pháp lý',
  'legal:milestone': 'Quản lý mốc lộ trình pháp lý',
  'legal:ready': 'Cập nhật trạng thái sẵn sàng của mốc',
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
  overview: ['dashboard:read'],
  // Trang render danh sách khóa + stats — truy vấn cần course:read
  // (enrollment:read một mình để Select rỗng + query lỗi ngầm).
  workflow: ['course:read'],
  alerts: ['alert:read'],
  investors: ['investor:read'],
  vehicles: ['vehicle:read'],
  maintenance: ['vehicle:read'],
  inspections: ['vehicle:read'],
  teachers: ['instructor:read'],
  allocation: ['quota:read'],
  courses: ['course:read'],
  // Trang render CoursesPage — truy vấn cần course:read (report:read
  // chỉ mở tab báo cáo bên trong, không đủ để tải trang).
  report1: ['course:read'],
  students: ['student:read'],
  'online-admissions': ['student:read', 'admission:read'],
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
  // CN-C15 — báo cáo thí sinh; BE lọc PII theo report:read +
  // student:read (aggregate-only roles vẫn mở được tab tổng hợp).
  'candidate-report': ['report:read'],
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
  // CN-I05: legal:read mở trang Văn bản & giải đáp độc lập
  // setting:read (BE cũng OR-tương đương, REGULATION-only).
  // CN-I05: dữ liệu pháp lý = nhóm quyền độc lập — chỉ legal:read
  // mở trang (revoke legal:read chặn hẳn kể cả khi còn setting:read
  // hoặc document:read).
  regulations: ['legal:read'],
  evaluations: ['enrollment:write'],
  quality: ['quality:read'],
  'my-center': ['dashboard:read'],
  'my-group': ['investor:read'],
  'my-teaching': ['schedule:read'],
  'my-learning': ['enrollment:read'],
  accounts: ['user:read'],
  settings: ['setting:read'],
  audit: ['audit:read'],
  // V5.5 — Quản trị & hội đồng.
  'org-units': ['org:read'],
  resolutions: ['resolution:read'],
  'school-council': ['resolution:read'],
  // Trang việc của tôi: task:update (assignee) cũng mở được —
  // BE scope về việc mình giao/được giao khi thiếu task:read.
  tasks: ['task:read', 'task:update'],
  // Điều hành trung tâm — dashboard tổng hợp KPI + cảnh báo + việc.
  governance: ['dashboard:read', 'resolution:read', 'task:read'],
};

/**
 * [BUG-07 + A03 §9] Trang tài chính row-level — mặc định trả 403
 * với scope AggregateOnly (OWNER) nên ẩn khỏi menu. A03: OWNER
 * được cấp quyền mở rộng tương ứng thì mở lại (BE vẫn enforce
 * từng endpoint — map này chỉ để hiện đúng chức năng đã cấp).
 */
export const PAGE_AGGREGATE_OVERRIDE: Record<string, readonly string[]> = {
  // Xem sổ thu chi row-level. board:* là cặp tương đương owner:* cho
  // ghế Hội đồng trường (BE requireOwnerPerms chấp nhận cả hai).
  submissions: ['owner:finance_detail', 'owner:debt_view', 'board:finance_detail', 'board:debt_view'],
  transactions: ['owner:finance_detail', 'board:finance_detail'],
  reconcile: ['owner:finance_detail', 'owner:debt_view', 'board:finance_detail', 'board:debt_view'],
  'yard-bookings': ['owner:finance_detail', 'board:finance_detail'],
  // Duyệt khoản chi lớn cần xem danh sách hóa đơn / phiếu chi chờ duyệt.
  expenses: ['owner:finance_detail', 'owner:approve_large', 'board:finance_detail', 'board:approve_large'],
  vouchers: ['owner:finance_detail', 'owner:approve_large', 'board:finance_detail', 'board:approve_large'],
  payroll: ['owner:salary_view', 'owner:finance_detail', 'board:salary_view', 'board:finance_detail'],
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
  SYSTEM_ADMIN: ['regulations', 'quality', 'expenses', 'evaluations', 'export', 'org-units', 'resolutions', 'tasks', 'governance'],
  OWNER: ['my-center', 'allocation', 'finance', 'alerts', 'quality', 'regulations', 'expenses', 'transactions', 'reconcile', 'submissions', 'yard-bookings', 'finance-alerts', 'vouchers', 'payroll', 'budgets', 'finance-reports'],
  DIRECTOR: ['accounts', 'settings', 'quality', 'evaluations', 'org-units', 'resolutions', 'tasks', 'governance'],
  TRAINING_DIRECTOR: ['accounts', 'settings', 'quality', 'evaluations', 'org-units', 'resolutions', 'tasks', 'governance'],
  // V5.5: liệt kê đủ 4 trang governance cho mọi vai trò nội bộ —
  // whitelist trang thôi, quyền hiệu lực (BE-resolved) mới quyết định
  // hiển thị; role scoped/aggregate BE cũng chặn grant ngay từ đầu.
  DOCUMENT_STAFF: ['evaluations', 'org-units', 'resolutions', 'tasks', 'governance'],
  ACCOUNTANT: ['report2', 'regulations', 'documents', 'org-units', 'resolutions', 'tasks', 'governance'],
  ADMIN_STAFF: ['regulations', 'documents', 'org-units', 'resolutions', 'tasks', 'governance'],
  TECHNICIAN: ['regulations', 'expenses', 'documents', 'org-units', 'resolutions', 'tasks', 'governance'],
  TEACHER_LEADER: ['quality', 'regulations', 'org-units', 'resolutions', 'tasks', 'governance'],
  INVESTOR: ['regulations'],
  TEACHER: [],
  STUDENT: [],
  // V5.1 SCHOOL_ATTACHED — menu chính đi từ HTML_MENUS; đây là các
  // trang mở rộng thêm ngoài menu V4 cho đúng phạm vi quyền.
  BOARD_CHAIRMAN: ['my-center', 'alerts', 'documents', 'org-units', 'resolutions', 'governance'],
  BOARD_MEMBER: ['my-center', 'alerts', 'documents', 'org-units', 'resolutions', 'governance'],
  PRINCIPAL: ['quality', 'evaluations', 'report2', 'org-units', 'resolutions', 'tasks', 'governance'],
  VICE_PRINCIPAL: ['quality', 'regulations', 'org-units', 'resolutions', 'tasks', 'governance'],
  ACADEMIC_DEPARTMENT: ['quality', 'evaluations', 'report2', 'org-units', 'resolutions', 'tasks', 'governance'],
  INSPECTION_STAFF: ['quality', 'report2', 'org-units', 'resolutions', 'tasks', 'governance'],
  ADMISSIONS_STAFF: ['regulations', 'documents', 'violations', 'org-units', 'resolutions', 'tasks', 'governance'],
  EXAM_STAFF: ['regulations', 'documents', 'report2', 'org-units', 'resolutions', 'tasks', 'governance'],
};

export type AdminRoleUser = {
  role?: string;
  linked_entity_id?: string | null;
  extra_permissions?: readonly string[];
};

export function canAccessUserPage(
  user: AdminRoleUser | null | undefined,
  page: string,
  effectivePerms?: ReadonlySet<string>,
  model: HtmlMenuModel = 'SCHOOL_ATTACHED',
): boolean {
  const role = user?.role;
  if (!role || !Object.hasOwn(ROLE_PERMISSIONS, role)) return false;
  const scoped = ['INVESTOR', 'TEACHER', 'STUDENT'].includes(role);
  if (scoped && !user?.linked_entity_id) return false;
  if (page === 'workspace') return true;
  // Existing authorized business deep links are retained; the new school NAV
  // does not itself grant permission. Independent routes retain the old policy.
  const menu = [...(htmlMenuForRole(role, model) ?? []), ...(htmlMenuForRole(role, 'INDEPENDENT') ?? [])];
  const primary = menu.some((id) => (HTML_PAGES[id].routes as readonly string[]).includes(page));
  if (!primary && !ROLE_ADDITIONAL_PAGES[role as UserRole].includes(page)) return false;
  if (!Object.hasOwn(PAGE_PERMISSIONS, page) && page !== 'overview') return false;
  // effectivePerms = bộ quyền BE đã resolve (default + overrides +
  // extras) từ auth store — khi có, nó là nguồn duy nhất đánh giá
  // trang. Không có (demo/offline) thì fallback mirror cục bộ.
  const perms =
    effectivePerms ?? resolvePermissions(role as UserRole, user?.extra_permissions);
  if (model === 'SCHOOL_ATTACHED' && role === 'BOARD_MEMBER' && ['allocation', 'budgets'].includes(page)) return false;
  if (page === 'online-admissions') {
    if (scoped || isAggregateOnlyRole(role)) return false;
    // Backend assertAdmissionAccess requires admission:read in school deployments,
    // not merely student:read. Independent deployments retain the legacy rule.
    if (model === 'SCHOOL_ATTACHED' && !perms.has('admission:read')) return false;
  }
  return isPageAccessibleForRole(role, perms, page);
}

/** No API is mounted for these role-specific unavailable modules. */
export function unavailableHtmlPage(user: AdminRoleUser | null | undefined, page: string, effectivePerms?: ReadonlySet<string>, model: HtmlMenuModel = 'SCHOOL_ATTACHED'): HtmlPage | undefined {
  if (!page.startsWith('pending-') || !canAccessUserPage(user, 'workspace', effectivePerms, model)) return undefined;
  const id = (htmlMenuForRole(user?.role, model) ?? []).find((key) => 'pending-' + key === page);
  if (!id) return undefined;
  const routes = HTML_PAGES[id].routes as readonly string[];
  if (routes.some((route) => canAccessUserPage(user, route, effectivePerms, model))) return undefined;
  // A placeholder for a missing implementation must not advertise a restricted
  // row-level finance module to an aggregate-only account.
  if (isAggregateOnlyRole(user?.role)) {
    const perms = effectivePerms ?? resolvePermissions(user?.role as UserRole, user?.extra_permissions);
    if (routes.length && routes.every((route) => aggregateBlockedFor(perms, route))) return undefined;
  }
  return id;
}

// First permitted customer menu route, evaluated using the same model and
// effective permissions as the live sidebar. Never open a forbidden default.
export function resolveAdminHomePage(user: AdminRoleUser | null | undefined, perms: ReadonlySet<string>, model: HtmlMenuModel): string {
  const role = user?.role;
  const allowed = (page: string) => canAccessUserPage(user, page, perms, model);
  if (model === 'INDEPENDENT') {
    const legacy = defaultAdminPage(role);
    if (allowed(legacy)) return legacy;
  }
  for (const id of htmlMenuForRole(role, model) ?? []) {
    const route = HTML_PAGES[id].routes.find(allowed);
    if (route) return route;
  }
  return 'workspace';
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