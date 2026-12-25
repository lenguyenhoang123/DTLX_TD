import { UserRole } from '@/api/models';
import { HTML_PAGES, htmlMenuForRole, type HtmlPage, type HtmlMenuModel } from '@/configs/html-fidelity';
import { catalogRoleDef, catalogRoleDefExt, catalogPermissionCodes, orgMetaCached } from '@/auth/org-meta';
import { useAuthStore } from '@/stores/auth';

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
    'setting:console',
    'audit:read',
    'finance:read',
    'finance:hub',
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
    'setting:console',
    'quota:read',
    'finance:read',
    'finance:hub',
    // A04 §5 (HDSD §19.1) — "cảnh báo được phép xem"; BE lọc
    // aggregate-only, cảnh báo theo giao dịch vẫn cần quyền mở rộng.
    'alert:read',
    // CN-I05: cổng chủ sở hữu có trang "Văn bản & giải đáp".
    'legal:read',
  ],
  [UserRole.DIRECTOR]: [
    'user:read',
    'setting:read',
    'setting:console',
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
    'admission:read',
    'enrollment:read',
    'enrollment:write',
    'schedule:read',
    'schedule:manage',
    'exam:read',
    'exam:manage',
    'finance:read',
    'finance:write',
    'finance:approve',
    'finance:hub',
    'document:read',
    'document:write',
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
    'report:read',
    'report:approve',
    'report:download',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'audit:read',
    'data:import',
    'data:export',
    // V5.5 — GĐ điều hành: cơ cấu + nghị quyết + giao việc full.
    // CN-B02: org:personnel_manage theo mẫu (Giám đốc TT "Cập nhật
    // nhân sự").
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
    'admission:read',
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
    'report:download',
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
    'admission:read',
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
    'schedule:read',
    'schedule:edit',
  ],
  [UserRole.ACCOUNTANT]: [
    'investor:read',
    'setting:read',
    'student:read',
    'enrollment:read',
    'exam:read',
    'finance:read',
    'finance:write',
    'finance:hub',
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
    'admission:read',
    'enrollment:read',
    'exam:read',
    'document:read',
    // CN-I05: đọc văn bản quy định (vốn qua document:read).
    'legal:read',
    'alert:read',
    'org:read',
    'task:read',
    'task:update',
    'schedule:read',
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
    'schedule:manage',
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
    // Cảnh báo của nhóm và cột Cảnh báo ở bảng học viên.
    'alert:read',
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
    // Cảnh báo trong hồ sơ học viên mình phụ trách.
    'alert:read',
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
    'finance:hub',
    'document:read',
    'legal:read',
    'course:read',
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
    'finance:hub',
    'document:read',
    'legal:read',
    'course:read',
    'org:read',
    'resolution:read',
  ],
  // Hiệu trưởng — cấp trường, đọc toàn bộ + ký báo cáo gửi Sở;
  // finance:approve của Hiệu trưởng là cấp duyệt cao nhất của bản trường.
  [UserRole.PRINCIPAL]: [
    'user:read',
    'setting:read',
    'setting:console',
    'investor:read',
    'vehicle:read',
    'instructor:read',
    'course:read',
    'quota:read',
    'student:read',
    'admission:read',
    'enrollment:read',
    'schedule:read',
    'exam:read',
    'finance:read',
    'submission:read',
    'finance:hub',
    'finance:approve',
    'document:read',
    'legal:read',
    'report:read',
    'report:approve',
    'report:download',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'audit:read',
    // V5.5 — Hiệu trưởng điều hành trường: nghị quyết + giao việc full.
    // CN-B02: org:personnel_manage theo mẫu (Hiệu trưởng "Cập nhật
    // nhân sự").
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
    'admission:read',
    'enrollment:read',
    'schedule:read',
    'schedule:edit',
    'exam:read',
    'document:read',
    'legal:read',
    'report:read',
    'report:download',
    'alert:read',
    'quality:read',
    'dashboard:read',
    'org:read',
    'resolution:read',
    'task:read',
    'task:update',
    'yard:read',
    'yard:book',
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
    'schedule:edit',
    'exam:read',
    'document:read',
    'document:write',
    'legal:read',
    'legal:manage',
    'legal:verify',
    'legal:milestone',
    'legal:ready',
    'report:read',
    'report:download',
    'audit:read',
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
    'report:read',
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
    'yard:read',
    'yard:book',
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
  'board:approve_large', // mã cũ, giữ để đọc quyền đã lưu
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
  // Phase 5 §5 — quyền thật tách từ structural flag.
  'setting:console': 'Vào trang Cài đặt hệ thống',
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
  'schedule:edit': 'Thêm, sửa, xoá buổi học theo phạm vi cơ sở',
  'schedule:manage': 'Lập lịch cabin, DAT và sửa thời khoá biểu',
  'yard:read': 'Xem lịch tập sân sát hạch',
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
  'finance:hub': 'Vào cụm trang sổ cái tài chính trung tâm',
  'document:read': 'Xem giáo án & tài liệu',
  'document:write': 'Tải lên & quản lý tài liệu',
  'report:read': 'Xem báo cáo tổng hợp',
  'report:approve': 'Phê duyệt Báo cáo 1 & 2',
  'report:download': 'Tải Báo cáo 1, 2',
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
  'board:approve_large': 'Quyền duyệt chi cũ đã ngừng dùng',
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
  // Catalog từ BE là nguồn lọc extras khi có (admin meta); mirror
  // KNOWN_PERMISSIONS chỉ là fallback khi catalog không khả dụng.
  const known = catalogPermissionCodes();
  const knownSet = known ? new Set(known) : KNOWN_PERMISSIONS;
  for (const p of extra ?? []) if (knownSet.has(p)) perms.add(p);
  // Phó Hiệu trưởng không duyệt chi, kể cả khi được cấp thêm quyền.
  if (role === 'VICE_PRINCIPAL') {
    perms.delete('finance:approve');
    perms.delete('owner:approve_large');
  }
  if (isReadOnlyRole(role)) {
    const readPermissions = new Set([
      'finance:hub', 'board:finance_detail', 'board:salary_view', 'board:debt_view',
      'owner:finance_detail', 'owner:salary_view', 'owner:debt_view', 'data:export',
    ]);
    for (const perm of perms) {
      if (perm === 'alert:read' || !(perm.endsWith(':read') || readPermissions.has(perm)
        || (perm === 'resolution:manage' && role === 'BOARD_CHAIRMAN'))) perms.delete(perm);
    }
  }
  return perms;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.SYSTEM_ADMIN]: 'Quản trị hệ thống',
  [UserRole.OWNER]: 'Chủ sở hữu trung tâm',
  [UserRole.DIRECTOR]: 'Giám đốc Trung tâm ĐTLX',
  [UserRole.TRAINING_DIRECTOR]: 'Phó Giám đốc Trung tâm',
  [UserRole.DOCUMENT_STAFF]: 'Bộ phận hồ sơ – đào tạo',
  [UserRole.ACCOUNTANT]: 'Phòng Kế hoạch – Tài chính',
  [UserRole.ADMIN_STAFF]: 'Hỗ trợ hành chính – CSKH',
  [UserRole.TECHNICIAN]: 'Quản lý xe tập lái',
  [UserRole.TEACHER_LEADER]: 'Bộ phận giáo viên',
  [UserRole.INVESTOR]: 'Đối tác xe hợp đồng',
  [UserRole.TEACHER]: 'Giáo viên',
  [UserRole.STUDENT]: 'Học viên',
  [UserRole.BOARD_CHAIRMAN]: 'Chủ tịch Hội đồng trường',
  [UserRole.BOARD_MEMBER]: 'Thành viên Hội đồng trường',
  [UserRole.PRINCIPAL]: 'Hiệu trưởng',
  [UserRole.VICE_PRINCIPAL]: 'Phó Hiệu trưởng phụ trách đào tạo lái xe',
  [UserRole.ACADEMIC_DEPARTMENT]: 'Phòng Đào tạo',
  [UserRole.INSPECTION_STAFF]: 'Phòng Thanh tra, Khảo thí và BĐCL',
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
  alerts: ['alert:read', 'student:read'],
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
  'online-admissions': ['admission:read'],
  submissions: ['finance:read', 'submission:read'],
  violations: ['student:read'],
  timetable: ['schedule:read'],
  cabins: ['schedule:read'],
  dat: ['schedule:read'],
  graduation: ['exam:read'],
  'graduation-sessions': ['exam:read'],
  'graduation-results': ['exam:read'],
  report2: ['report:read'],
  certificates: ['exam:read'],
  exams: ['exam:read'],
  candidates: ['exam:read'],
  'yard-bookings': ['finance:read', 'yard:book', 'yard:read'],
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
  // [BUG-08] HDSD §1.2 tr.4–5: "Văn bản & giải đáp" thuộc menu mọi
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

// ------------------------------------------------------------------
// ROUTE ACCESS — mirror của `routeDefs` trong BE pagecatalog.go.
// Khi org-meta đã tải, `accessible_routes` của current_user là nguồn
// duy nhất; mirror này chỉ phục vụ: (a) meta chưa tải/offline,
// (b) demo mode, (c) đánh giá cho role KHÁC (role preview, tests).
// KHÔNG dùng mirror để cấp quyền cho trang khi meta đã sẵn sàng.
// ------------------------------------------------------------------

interface RouteMirrorDef {
  /** ANY-of permission (role thường; rỗng = chỉ cần scope). */
  readonly perms?: readonly string[];
  /** Role aggregate_only phải giữ ANY-of quyền mở rộng này thay cho
   * `perms` (trang row-level — nhóm quyền owner/board). */
  readonly aggPerms?: readonly string[];
  /** Scope kinds được phép: '' = nội bộ, 'aggregate', 'investor' |
   * 'instructor' | 'student', '*' = mọi scope. Mặc định (undefined)
   * = chỉ nội bộ. */
  readonly scopes?: readonly string[];
  /** Quyền chuyên biệt ngoài `perms` (Phase 5 §5 — đã chuyển từ
   * structural flag sang quyền thật):
   * 'sys_config' = cần perm setting:console; 'finance_hub' = cần
   * perm finance:hub (TECHNICIAN chỉ giữ finance:read hẹp cho hóa
   * đơn xe, không vào sổ cái trung tâm). */
  readonly constraints?: readonly string[];
}

const SCOPE_AGG = 'aggregate';

const ROUTE_DEFS: Record<string, RouteMirrorDef> = {
  workspace: { scopes: ['*'] },
  profile: { scopes: ['*'] },
  overview: { perms: ['dashboard:read'] },
  'my-center': { perms: ['dashboard:read'], scopes: [SCOPE_AGG] },
  'my-group': { perms: ['investor:read'], scopes: ['investor'] },
  'my-teaching': { perms: ['schedule:read'], scopes: ['instructor'] },
  'my-learning': { perms: ['enrollment:read'], scopes: ['student'] },
  workflow: { perms: ['course:read'] },
  alerts: { perms: ['alert:read', 'student:read'], aggPerms: ['alert:read'], scopes: ['', SCOPE_AGG] },
  violations: { perms: ['student:read'] },
  courses: { perms: ['course:read'] },
  report1: { perms: ['course:read'] },
  students: { perms: ['student:read'] },
  certificates: { perms: ['exam:read'] },
  report2: { perms: ['report:read'] },
  timetable: { perms: ['schedule:read'] },
  cabins: { perms: ['schedule:read'] },
  dat: { perms: ['schedule:read'] },
  exams: { perms: ['exam:read'] },
  candidates: { perms: ['exam:read'] },
  graduation: { perms: ['exam:read'] },
  'graduation-sessions': { perms: ['exam:read'] },
  'graduation-results': { perms: ['exam:read'] },
  teachers: { perms: ['instructor:read'] },
  vehicles: { perms: ['vehicle:read'] },
  maintenance: { perms: ['vehicle:read'] },
  inspections: { perms: ['vehicle:read'] },
  investors: { perms: ['investor:read'] },
  allocation: { perms: ['quota:read'], scopes: ['', SCOPE_AGG] },
  submissions: {
    perms: ['finance:read', 'submission:read'],
    aggPerms: ['owner:finance_detail', 'owner:debt_view', 'board:finance_detail', 'board:debt_view'],
    scopes: ['', SCOPE_AGG, 'investor'],
    constraints: ['finance_hub'],
  },
  finance: { perms: ['finance:read'], scopes: ['', SCOPE_AGG], constraints: ['finance_hub'] },
  reconcile: {
    perms: ['finance:read'],
    aggPerms: ['owner:finance_detail', 'owner:debt_view', 'board:finance_detail', 'board:debt_view'],
    scopes: ['', SCOPE_AGG],
    constraints: ['finance_hub'],
  },
  'finance-alerts': { perms: ['finance:read'], scopes: ['', SCOPE_AGG], constraints: ['finance_hub'] },
  transactions: {
    perms: ['finance:read'],
    aggPerms: ['owner:finance_detail', 'board:finance_detail'],
    scopes: ['', SCOPE_AGG],
    constraints: ['finance_hub'],
  },
  expenses: {
    perms: ['finance:read'],
    aggPerms: ['owner:finance_detail', 'owner:approve_large', 'board:finance_detail'],
    scopes: ['', SCOPE_AGG, 'investor'],
  },
  vouchers: {
    perms: ['finance:read'],
    aggPerms: ['owner:finance_detail', 'owner:approve_large', 'board:finance_detail'],
    scopes: ['', SCOPE_AGG],
    constraints: ['finance_hub'],
  },
  payroll: {
    perms: ['finance:read'],
    aggPerms: ['owner:salary_view', 'owner:finance_detail', 'board:salary_view', 'board:finance_detail'],
    scopes: ['', SCOPE_AGG],
    constraints: ['finance_hub'],
  },
  budgets: { perms: ['finance:read'], scopes: ['', SCOPE_AGG], constraints: ['finance_hub'] },
  'finance-reports': { perms: ['finance:read'], scopes: ['', SCOPE_AGG], constraints: ['finance_hub'] },
  'yard-bookings': {
    perms: ['finance:read', 'yard:book', 'yard:read'],
    aggPerms: ['owner:finance_detail', 'board:finance_detail'],
    scopes: ['', SCOPE_AGG],
  },
  'online-admissions': { perms: ['admission:read'], scopes: [''] },
  'candidate-report': { perms: ['report:read'], scopes: ['', SCOPE_AGG] },
  'data-hub': { perms: ['data:import'] },
  audit: { perms: ['audit:read'] },
  documents: { perms: ['document:read'], scopes: ['', SCOPE_AGG, 'instructor'] },
  regulations: { perms: ['legal:read'], scopes: ['', SCOPE_AGG] },
  evaluations: { perms: ['enrollment:write'] },
  quality: { perms: ['quality:read'], scopes: ['', SCOPE_AGG] },
  settings: { perms: ['setting:read'], scopes: ['', SCOPE_AGG], constraints: ['sys_config'] },
  accounts: { perms: ['user:read'] },
  'org-units': { perms: ['org:read'], scopes: ['', SCOPE_AGG] },
  resolutions: { perms: ['resolution:read'], scopes: ['', SCOPE_AGG] },
  'school-council': { perms: ['resolution:read'], scopes: ['', SCOPE_AGG] },
  tasks: { perms: ['task:read', 'task:update'] },
  governance: { perms: ['dashboard:read', 'resolution:read', 'task:read'], scopes: ['', SCOPE_AGG] },
};

/** Scope kind của role — catalog `scope` (BE) hoặc fallback. */
export function roleScopeKind(role: string | undefined | null): string {
  const def = catalogRoleDefExt(role);
  if (def) return def.scope ?? '';
  return ({ INVESTOR: 'investor', TEACHER: 'instructor', STUDENT: 'student' })[
    role ?? ''
  ] ?? '';
}

/** setting:console — vào trang Cài đặt hệ thống (quyền thật,
 * grant được — baseline SYSTEM_ADMIN/OWNER/DIRECTOR/PRINCIPAL). */
const PERM_SETTING_CONSOLE = 'setting:console';
/** finance:hub — cụm trang sổ cái tài chính trung tâm; finance:read
 * hẹp (hóa đơn xe — TECHNICIAN) không mở hub. */
const PERM_FINANCE_HUB = 'finance:hub';

/**
 * Đánh giá quyền truy cập ROUTE — mirror của BE RouteAuthorized.
 * Dùng cho demo/offline/preview; khi meta sẵn sàng, caller nên đọc
 * `current_user.accessible_routes` thay vì tự đánh giá.
 */
export function routeAccessibleForRole(
  role: string | null | undefined,
  perms: ReadonlySet<string>,
  routeId: string,
): boolean {
  if (!role) return false;
  if (routeId === 'alerts' && isReadOnlyRole(role)) return false;
  const def = ROUTE_DEFS[routeId];
  if (!def) return false;
  const scopeKind = roleScopeKind(role);
  const aggregate = isAggregateOnlyRole(role);
  const scopes = def.scopes;
  if (!scopes) {
    if (scopeKind !== '' || aggregate) return false;
  } else if (!scopes.includes('*')) {
    const kind = scopeKind !== '' ? scopeKind : aggregate ? SCOPE_AGG : '';
    if (!scopes.includes(kind)) return false;
  }
  for (const c of def.constraints ?? []) {
    if (c === 'sys_config' && !perms.has(PERM_SETTING_CONSOLE)) return false;
    // finance_hub chỉ gate tầng nội bộ/aggregate — scoped caller
    // (investor) đã qua Scopes gate; route chấp scope của họ phục
    // vụ bản scoped (submissions), không phải sổ cái trung tâm.
    // Caller vào qua perm chuyên biệt khác của route (submission:read,
    // yard:book...) hoặc quyền aggregate mở rộng thì không cần hub;
    // chỉ caller mà vé duy nhất là finance:read hẹp mới bắt buộc hub.
    if (c === 'finance_hub' && (scopeKind === '' || aggregate)) {
      const viaOther = (def.perms ?? []).some(
        (p) => p !== 'finance:read' && perms.has(p),
      );
      const viaAgg = (def.aggPerms ?? []).some((p) => perms.has(p));
      if (!perms.has(PERM_FINANCE_HUB) && !viaOther && !viaAgg) return false;
    }
  }
  if (aggregate && def.aggPerms?.length) {
    return hasAnyPermission(perms, def.aggPerms);
  }
  return hasAnyPermission(perms, def.perms ?? []);
}

/**
 * [BUG-07 + A03 §9] Trang tài chính row-level — mặc định trả 403
 * với scope AggregateOnly (OWNER) nên ẩn khỏi menu. A03: OWNER
 * được cấp quyền mở rộng tương ứng thì mở lại (BE vẫn enforce
 * từng endpoint — map này chỉ để hiện đúng chức năng đã cấp).
 * Phase 2: danh sách này nay nằm trong `ROUTE_DEFS[].aggPerms`.
 */
export const AGGREGATE_BLOCKED_PAGES: ReadonlySet<string> = new Set(
  Object.keys(ROUTE_DEFS).filter((id) => ROUTE_DEFS[id].aggPerms?.length),
);

/** OWNER (AggregateOnly) bị chặn trang row-level trừ khi giữ một
 * trong các quyền mở rộng khai báo cho trang đó. */
export function aggregateBlockedFor(perms: ReadonlySet<string>, page: string): boolean {
  const overrides = ROUTE_DEFS[page]?.aggPerms;
  return !!overrides && !overrides.some((p) => perms.has(p));
}

/** Roles có DataScope AggregateOnly phía BE (flag `aggregate_only`
 * trong catalog /meta/organization). Static set chỉ còn là fallback
 * khi meta chưa tải (demo/offline/test) — nguồn chính là BE. */
const AGGREGATE_ONLY_FALLBACK: ReadonlySet<string> = new Set([
  'OWNER',
  'BOARD_CHAIRMAN',
  'BOARD_MEMBER',
]);
export function isAggregateOnlyRole(role: string | undefined | null): boolean {
  const def = catalogRoleDef(role);
  if (def) return def.aggregate_only === true;
  return !!role && AGGREGATE_ONLY_FALLBACK.has(role);
}

export function isReadOnlyRole(role: string | undefined | null): boolean {
  return role === 'BOARD_CHAIRMAN' || role === 'BOARD_MEMBER' || role === 'COMPANY_DIRECTOR';
}

/** Role gắn entity (DataScope kind "investor"/"instructor"/
 * "student") — nguồn chính là catalog `scope`; static fallback khi
 * meta chưa tải. */
const ENTITY_SCOPED_FALLBACK: ReadonlySet<string> = new Set([
  'INVESTOR',
  'TEACHER',
  'STUDENT',
]);
export function isEntityScopedRole(role: string | undefined | null): boolean {
  const def = catalogRoleDef(role);
  if (def) return !!def.scope;
  return !!role && ENTITY_SCOPED_FALLBACK.has(role);
}

/** Role cấp trường — `org_level` structural flag (trục DataScope:
 * đọc xuyên campus khi SCHOOL_ATTACHED — cùng lớp aggregate_only,
 * KHÔNG phải role allowlist). Nguồn chính là catalog `org_level`;
 * static fallback khi meta chưa tải. */
const ORG_LEVEL_FALLBACK: ReadonlySet<string> = new Set([
  'BOARD_CHAIRMAN',
  'BOARD_MEMBER',
  'PRINCIPAL',
]);
export function isOrgLevelRole(
  role: string | undefined | null,
): boolean {
  const def = catalogRoleDef(role);
  if (def) return def.org_level === true;
  return !!role && ORG_LEVEL_FALLBACK.has(role);
}

/** Tên collection API của linked entity cho scoped role
 * ('investors'/'instructors'/'students'); '' = không cần link.
 * Nguồn chính là catalog `scope` (BE) — số nhiều theo convention
 * endpoint hiện hữu. */
export function linkedEntityCollection(role: string | undefined | null): string {
  const def = catalogRoleDef(role);
  const scope = def
    ? (def.scope ?? '')
    : (
        { INVESTOR: 'investor', TEACHER: 'instructor', STUDENT: 'student' }[
          role ?? ''
        ] ?? ''
      );
  return scope ? `${scope}s` : '';
}

export function hasPermission(perms: ReadonlySet<string>, perm: string): boolean {
  return perms.has(perm);
}

export function hasAnyPermission(perms: ReadonlySet<string>, required: readonly string[]): boolean {
  return required.length === 0 || required.some((p) => perms.has(p));
}


export function canAccessPage(perms: ReadonlySet<string>, page: string): boolean {
  const required = PAGE_PERMISSIONS[page];
  return !required || hasAnyPermission(perms, required);
}

/** Legacy role maps — fallback    BE page catalog
 * (client-side school menu: school-council, school-admissions  ..).
 *  catalog routes      ROUTE_DEFS
 * (scopes / constraints),     . */
export const PAGE_ROLE_EXCLUDE: Record<string, readonly string[]> = {
  evaluations: ['INVESTOR'],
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

export const PORTAL_ROLE: Record<string, string> = {
  'my-center': 'OWNER',
  'my-group': 'INVESTOR',
  'my-teaching': 'TEACHER',
  'my-learning': 'STUDENT',
};

/** Kiểm tra quyền truy cập trang đầy đủ theo vai trò + quyền hiệu lực
 * (dùng chung cho menu, guard và redirect sau đăng nhập).
 * Phase 2: catalog routes → ROUTE_DEFS mirror (permission + scope +
 * structural constraints); non-catalog school pages → PAGE_PERMISSIONS
 * + legacy role maps. */
export function isPageAccessibleForRole(
  role: string | undefined,
  perms: ReadonlySet<string>,
  page: string,
): boolean {
  // Phase 3-A2 — session thật + meta chưa tải → fail-closed.
  if (mirrorDeniedForSession(role)) return false;
  if (page in ROUTE_DEFS) return routeAccessibleForRole(role, perms, page);
  // Trang ngoài BE page catalog (client-side school menu) — legacy mirror.
  return (
    canAccessPage(perms, page) &&
    !(isAggregateOnlyRole(role) && aggregateBlockedFor(perms, page)) &&
    (!PORTAL_ROLE[page] || PORTAL_ROLE[page] === role ||
      (page === 'my-center' && isAggregateOnlyRole(role))) &&
    !(role != null && PAGE_ROLE_EXCLUDE[page]?.includes(role))
  );
}

export function defaultHomePathForRole(role: string | undefined, model: HtmlMenuModel = 'SCHOOL_ATTACHED'): string {
  const home = model === 'INDEPENDENT' || role === UserRole.OWNER
    ? defaultAdminPage(role)
    : schoolHomeForRole(role);
  return `/${home}`;
}

function schoolHomeForRole(role: string | undefined): string {
  if (!role || !Object.hasOwn(ROLE_PERMISSIONS, role)) return 'workspace';
  const perms = resolvePermissions(role as UserRole, []);
  for (const id of htmlMenuForRole(role, 'SCHOOL_ATTACHED') ?? []) {
    const route = HTML_PAGES[id].routes.find((page) => routeAccessibleForRole(role, perms, page));
    if (route) return route;
  }
  return 'workspace';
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
  BOARD_CHAIRMAN: ['my-center', 'documents', 'org-units', 'resolutions', 'governance'],
  BOARD_MEMBER: ['my-center', 'documents', 'org-units', 'resolutions', 'governance'],
  PRINCIPAL: ['quality', 'evaluations', 'report2', 'org-units', 'resolutions', 'tasks', 'governance'],
  VICE_PRINCIPAL: ['quality', 'regulations', 'org-units', 'resolutions', 'tasks', 'governance'],
  ACADEMIC_DEPARTMENT: ['quality', 'evaluations', 'report2', 'org-units', 'resolutions', 'tasks', 'governance'],
  INSPECTION_STAFF: ['quality', 'report2', 'org-units', 'resolutions', 'tasks', 'governance'],
  ADMISSIONS_STAFF: ['regulations', 'documents', 'alerts', 'org-units', 'resolutions', 'tasks', 'governance'],
  EXAM_STAFF: ['regulations', 'documents', 'report2', 'org-units', 'resolutions', 'tasks', 'governance'],
};

export type AdminRoleUser = {
  role?: string;
  linked_entity_id?: string | null;
  extra_permissions?: readonly string[];
};

/**
 * Phase 3-A2 — fail-closed boundary: mirror tĩnh (ROUTE_DEFS /
 * ROLE_PERMISSIONS / HTML_MENUS) KHÔNG được cấp quyền cho chính
 * tài khoản đang đăng nhập ở môi trường thật khi org-meta chưa tải
 * được. Mirror chỉ còn hợp lệ cho: demo (không session), test, và
 * đánh giá role KHÁC session (preview/công cụ admin).
 * Trả true → caller PHẢI deny thay vì rơi về mirror.
 */
function mirrorDeniedForSession(role: string | undefined): boolean {
  if (!role) return false;
  const session = useAuthStore.getState();
  if (session.status !== 'authenticated' || !session.user) return false;
  return session.user.role === role;
}

export function canAccessUserPage(
  user: AdminRoleUser | null | undefined,
  page: string,
  effectivePerms?: ReadonlySet<string>,
  model: HtmlMenuModel = 'SCHOOL_ATTACHED',
): boolean {
  const role = user?.role;
  if (!role) return false;
  if (page === 'school-council' && model !== 'SCHOOL_ATTACHED') return false;
  // Phase 2 — BE single source of truth: `accessible_routes` là đáp
  // án duy nhất cho chính session hiện tại (role + deployment model
  // phải khớp meta — menu model khác nhau giữa hai loại tổ chức).
  // Phải đánh giá TRƯỚC guard mirror bên dưới: custom role (Phase 6)
  // không có mặt trong ROLE_PERMISSIONS nhưng vẫn được BE cấp route.
  const meta = orgMetaCached();
  const cu = meta?.current_user;
  if (
    cu?.role === role &&
    cu.accessible_routes &&
    meta?.org_model === model
  ) {
    return cu.accessible_routes.includes(page);
  }
  // Phase 3-A2 — production fail-closed: session thật + meta chưa
  // tải → không cấp quyền từ mirror.
  if (mirrorDeniedForSession(role)) return false;
  // Mirror — demo / đánh giá role khác / meta chưa tải. Mirror tĩnh
  // chỉ mô tả built-in role; role không có trong ROLE_PERMISSIONS
  // (custom role) không đánh giá được ở đây → fail-closed.
  if (!Object.hasOwn(ROLE_PERMISSIONS, role)) return false;
  const scoped = isEntityScopedRole(role);
  if (scoped && !user?.linked_entity_id) return false;
  if (page === 'workspace') return true;
  // Ưu tiên quyền BE đã resolve. Demo dùng mirror khi chưa có quyền hiệu lực.
  const perms =
    effectivePerms ?? resolvePermissions(role as UserRole, user?.extra_permissions);
  // Các trang này dùng cùng route guard như catalog của BE, kể cả link mở trực tiếp.
  if (page === 'school-council') {
    return !!htmlMenuForRole(role, model)?.includes('school-council') &&
      routeAccessibleForRole(role, perms, page);
  }
  if (page === 'online-admissions') {
    return model === 'SCHOOL_ATTACHED' &&
      !!htmlMenuForRole(role, model)?.includes('school-admissions') &&
      routeAccessibleForRole(role, perms, page);
  }
  if (page === 'candidate-report') {
    return routeAccessibleForRole(role, perms, page);
  }
  // Existing authorized business deep links are retained; the new school NAV
  // does not itself grant permission. Independent routes retain the old policy.
  const menu = [...(htmlMenuForRole(role, model) ?? []), ...(htmlMenuForRole(role, 'INDEPENDENT') ?? [])];
  const primary = menu.some((id) => (HTML_PAGES[id].routes as readonly string[]).includes(page));
  if (!primary && !ROLE_ADDITIONAL_PAGES[role as UserRole].includes(page)) return false;
  if (!Object.hasOwn(PAGE_PERMISSIONS, page) && page !== 'overview') return false;
  if (model === 'SCHOOL_ATTACHED' && role === 'BOARD_MEMBER' && ['allocation', 'budgets'].includes(page)) return false;
  return isPageAccessibleForRole(role, perms, page);
}

/** Menu item của role mà module thực sự CHƯA TRIỂN KHAI ở baseline
 * → trang placeholder `pending-<item>`. Phase 3-A3: item bị REVOKE
 * quyền → ẨN khỏi menu, KHÔNG phải placeholder — mirror đánh giá
 * trên BASELINE (ROLE_PERMISSIONS) giống PendingItems phía BE.
 * Phase 2: BE trả `pending_items`; mirror fallback khi meta chưa
 * tải (demo/test/eval role khác — fail-closed cho session thật). */
export function unavailableHtmlPage(user: AdminRoleUser | null | undefined, page: string, effectivePerms?: ReadonlySet<string>, model: HtmlMenuModel = 'SCHOOL_ATTACHED'): HtmlPage | undefined {
  if (!page.startsWith('pending-') || !canAccessUserPage(user, 'workspace', effectivePerms, model)) return undefined;
  const id = page.slice('pending-'.length);
  const meta = orgMetaCached();
  const cu = meta?.current_user;
  if (
    cu && cu.role === user?.role &&
    cu.pending_items &&
    (!model || !meta?.org_model || meta.org_model === model)
  ) {
    return cu.pending_items.includes(id) ? (id as HtmlPage) : undefined;
  }
  if (mirrorDeniedForSession(user?.role)) return undefined;
  const menu = htmlMenuForRole(user?.role, model) ?? [];
  if (!menu.includes(id as HtmlPage)) return undefined;
  const routes = HTML_PAGES[id as HtmlPage].routes as readonly string[];
  // Baseline eval — giống BE: item baseline-denied mới là
  // "chưa triển khai"; revoke (effective loss) → ẩn hẳn.
  const basePerms = resolvePermissions(user?.role as UserRole, undefined);
  if (routes.some((route) => routeAccessibleForRole(user?.role, basePerms, route)))
    return undefined;
  // A placeholder for a missing implementation must not advertise a restricted
  // row-level finance module to an aggregate-only account.
  if (isAggregateOnlyRole(user?.role)) {
    if (routes.length && routes.every((route) => aggregateBlockedFor(basePerms, route))) return undefined;
  }
  return id as HtmlPage;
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
  // Phase 2 — trang chủ resolve sẵn từ BE cho user hiện tại.
  const cu = orgMetaCached()?.current_user;
  if (cu && cu.role === role && cu.home) return cu.home;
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
