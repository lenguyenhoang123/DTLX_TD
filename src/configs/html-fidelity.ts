/** Exact effective V4 NAV from index(2).html L769–807, L1442–1445, L1495–1496.
 * Menu metadata only. Never grants any API permission. */
export const HTML_ROLE_ORDER = [
  'BOARD_CHAIRMAN',
  'BOARD_MEMBER',
  'COMPANY_DIRECTOR',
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
  // V5.1 SCHOOL_ATTACHED roles (BE baseline — active khi
  // org.model = SCHOOL_ATTACHED).
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'ACADEMIC_DEPARTMENT',
  'INSPECTION_STAFF',
  'ADMISSIONS_STAFF',
  'EXAM_STAFF',
] as const;
export type HtmlRole = (typeof HTML_ROLE_ORDER)[number];

export const HTML_PAGES = {
  hdqt: { label: 'Tổng quan HĐQT', routes: ['my-center'], source: '1327–1341' },
  overview: { label: 'Tổng quan', routes: ['overview'], source: '363–378' },
  workflow: { label: 'Quy trình khoá học', routes: ['workflow'], source: '1123–1134' },
  alerts: { label: 'Cảnh báo hồ sơ', routes: ['alerts', 'violations'], source: '1135–1147' },
  courses: { label: 'Khoá học – báo cáo 1', routes: ['courses', 'report1'], source: '1203–1224' },
  students: { label: 'Học viên', routes: ['students'], source: '1148–1200' },
  certificates: {
    label: 'Chứng chỉ, thẻ học viên',
    routes: ['certificates', 'report2'],
    source: '1447–1474',
  },
  cabins: { label: 'Thời khoá biểu', routes: ['cabins', 'dat'], source: '1498–1545' },
  exams: {
    label: 'Kỳ sát hạch',
    routes: ['exams', 'candidates', 'graduation', 'graduation-sessions', 'graduation-results'],
    source: '1227–1273',
  },
  'yard-bookings': {
    label: 'Giờ tập sân sát hạch',
    routes: ['yard-bookings'],
    source: '1276–1289',
  },
  teachers: { label: 'Giáo viên', routes: ['teachers'], source: '1377–1389' },
  vehicles: { label: 'Xe tập lái', routes: ['vehicles'], source: '381–406' },
  maintenance: { label: 'Bảo dưỡng phương tiện', routes: ['maintenance'], source: 'CN-F03' },
  inspections: {
    label: 'Xét xe – giấy phép tập lái',
    routes: ['inspections'],
    source: '1364–1376',
  },
  investors: { label: 'Nhà đầu tư', routes: ['investors'], source: '426–430' },
  allocation: { label: 'Phân bổ lưu lượng', routes: ['allocation'], source: '433–443' },
  submissions: { label: 'Phiếu nộp hồ sơ', routes: ['submissions'], source: '1294–1325' },
  finance: {
    label: 'Tài chính',
    routes: ['finance', 'reconcile', 'finance-alerts'],
    source: '724–736',
  },
  transactions: { label: 'Sổ thu chi', routes: ['transactions', 'expenses'], source: '737–757' },
  payroll: { label: 'Lương và bảo hiểm', routes: ['payroll'], source: '631–642' },
  budgets: { label: 'Ngân sách', routes: ['budgets'], source: '643–650' },
  approvals: { label: 'Duyệt chi', routes: ['vouchers'], source: '1342–1349' },
  reports: {
    label: 'Báo cáo',
    routes: ['finance-reports', 'candidate-report'],
    source: '1350–1360, CN-C15',
  },
  imports: { label: 'Nhập và kết nối dữ liệu', routes: ['data-hub'], source: '478–487, 1616–1632' },
  audit: { label: 'Nhật ký', routes: ['audit'], source: '1038–1049' },
  documents: {
    label: 'Giáo án, tài liệu',
    routes: ['documents', 'regulations'],
    source: '1478–1493',
  },
  'my-group': { label: 'Nhóm của tôi', routes: ['my-group'], source: '1392–1403' },
  'my-teaching': { label: 'Hôm nay', routes: ['my-teaching'], source: '1404–1412' },
  'my-learning': {
    label: 'Tiến độ của tôi',
    routes: ['my-learning'],
    source: '1413–1425',
  },
  settings: { label: 'Cài đặt', routes: ['settings'], source: '1426–1441' },
  accounts: { label: 'Tài khoản và phân quyền', routes: ['accounts'], source: '1073–1095' },
  // V5.5 — Governance & cơ cấu tổ chức (CN-B01…B06). Route bị chặn bởi
  // effective permissions thì item trỏ pending- placeholder.
  governance: { label: 'Điều hành trung tâm', routes: ['governance'], source: 'CN-B01/CN-B03' },
  'org-units': { label: 'Cơ cấu tổ chức', routes: ['org-units'], source: 'CN-B02' },
  resolutions: { label: 'Nghị quyết', routes: ['resolutions'], source: 'CN-B04' },
  tasks: { label: 'Giao việc', routes: ['tasks'], source: 'CN-B06' },
  // SCHOOL_ATTACHED effective NAV (customer index.html, final NAV patches).
  'school-council': { label: 'Hội đồng trường', routes: ['school-council'], source: 'CN-B04' },
  'school-management': { label: 'Ban Giám hiệu', routes: ['tasks'], source: 'CN-B06' },
  'school-governance': { label: 'Điều hành Trung tâm ĐTLX', routes: ['governance'], source: 'CN-B01' },
  'school-board-finance': { label: 'Tổng quan tài chính', routes: ['my-center'], source: 'CN-B05' },
  'school-finance-overview': { label: 'Tổng quan tài chính', routes: ['finance'], source: 'CN-B05' },
  'school-candidate-report': { label: 'Báo cáo thí sinh', routes: ['candidate-report'], source: 'CN-C15' },
  'school-reports': { label: 'Báo cáo', routes: ['finance-reports'], source: 'CN-G06' },
  'school-admissions': { label: 'Hồ sơ online', routes: ['online-admissions'], source: 'CN-C01/C02/C03' },
  'school-legal': { label: 'Văn bản & giải đáp', routes: ['regulations'], source: 'CN-I05' },
  'school-maintenance': { label: 'Bảo dưỡng xe', routes: ['maintenance'], source: 'CN-F03' },
  'school-partners': { label: 'Đối tác xe hợp đồng', routes: ['investors'], source: 'CN-F05' },
} as const satisfies Record<string, { label: string; routes: readonly string[]; source: string }>;

export type HtmlPage = keyof typeof HTML_PAGES;
const board = [
  'hdqt',
  'allocation',
  'transactions',
  'budgets',
  'payroll',
  'approvals',
  'reports',
] as const;
export const LEGACY_HTML_MENUS: Readonly<Record<HtmlRole, readonly HtmlPage[]>> = {
  BOARD_CHAIRMAN: [...board, 'governance', 'org-units', 'resolutions'],
  BOARD_MEMBER: ['hdqt', 'allocation', 'budgets', 'reports', 'governance', 'org-units', 'resolutions'],
  COMPANY_DIRECTOR: board,
  DIRECTOR: [
    'overview',
    'workflow',
    'alerts',
    'courses',
    'students',
    'certificates',
    'cabins',
    'exams',
    'yard-bookings',
    'teachers',
    'vehicles',
    'maintenance',
    'inspections',
    'investors',
    'allocation',
    'submissions',
    'finance',
    'transactions',
    'approvals',
    'budgets',
    'reports',
    'imports',
    'audit',
    'documents',
    'governance',
    'org-units',
    'resolutions',
    'tasks',
  ],
  TRAINING_DIRECTOR: [
    'overview',
    'workflow',
    'alerts',
    'courses',
    'students',
    'certificates',
    'cabins',
    'exams',
    'yard-bookings',
    'teachers',
    'vehicles',
    'maintenance',
    'allocation',
    'imports',
    'documents',
    'governance',
    'org-units',
    'resolutions',
    'tasks',
  ],
  DOCUMENT_STAFF: [
    'workflow',
    'alerts',
    'students',
    'courses',
    'certificates',
    'exams',
    'submissions',
    'imports',
    'documents',
    'org-units',
    'resolutions',
    'tasks',
  ],
  ACCOUNTANT: [
    'finance',
    'transactions',
    'submissions',
    'exams',
    'yard-bookings',
    'payroll',
    'budgets',
    'approvals',
    'reports',
    'org-units',
    'resolutions',
    'tasks',
  ],
  ADMIN_STAFF: ['alerts', 'students', 'exams', 'org-units', 'resolutions', 'tasks'],
  TECHNICIAN: ['inspections', 'vehicles', 'maintenance', 'teachers', 'yard-bookings', 'imports', 'cabins', 'org-units', 'resolutions', 'tasks'],
  TEACHER_LEADER: [
    'teachers',
    'students',
    'certificates',
    'cabins',
    'exams',
    'yard-bookings',
    'documents',
    'org-units',
    'resolutions',
    'tasks',
  ],
  INVESTOR: ['my-group'],
  TEACHER: ['my-teaching', 'documents'],
  STUDENT: ['my-learning'],
  // SYSTEM_ADMIN: toàn bộ menu nghiệp vụ + hệ thống (không gồm hdqt
  // chưa có route và các cổng my-* scope theo linked_entity).
  SYSTEM_ADMIN: [
    'overview',
    'workflow',
    'alerts',
    'courses',
    'students',
    'certificates',
    'cabins',
    'exams',
    'yard-bookings',
    'teachers',
    'vehicles',
    'maintenance',
    'inspections',
    'investors',
    'allocation',
    'submissions',
    'finance',
    'transactions',
    'payroll',
    'budgets',
    'approvals',
    'reports',
    'imports',
    'audit',
    'documents',
    'settings',
    'accounts',
    'governance',
    'org-units',
    'resolutions',
    'tasks',
  ],
  // ---- V5.1 SCHOOL_ATTACHED (baseline internal/shared/role.go) ----
  // Hiệu trưởng: đọc toàn bộ + ký báo cáo; finance chỉ xem.
  PRINCIPAL: [
    'overview',
    'workflow',
    'alerts',
    'courses',
    'students',
    'certificates',
    'cabins',
    'exams',
    'yard-bookings',
    'teachers',
    'vehicles',
    'maintenance',
    'inspections',
    'investors',
    'allocation',
    'submissions',
    'finance',
    'approvals',
    'reports',
    'audit',
    'documents',
    'settings',
    'accounts',
    'governance',
    'org-units',
    'resolutions',
    'tasks',
  ],
  // Phó Hiệu trưởng: theo dõi một cơ sở — đọc, không ghi.
  VICE_PRINCIPAL: [
    'overview',
    'workflow',
    'alerts',
    'courses',
    'students',
    'certificates',
    'cabins',
    'exams',
    'teachers',
    'vehicles',
    'maintenance',
    'allocation',
    'documents',
    'governance',
    'org-units',
    'resolutions',
    'tasks',
  ],
  // Phòng Đào tạo: chương trình, khoá, lịch, tiến độ.
  ACADEMIC_DEPARTMENT: [
    'overview',
    'workflow',
    'alerts',
    'courses',
    'students',
    'cabins',
    'exams',
    'teachers',
    'allocation',
    'documents',
    'governance',
    'org-units',
    'resolutions',
    'tasks',
  ],
  // Thanh tra–Khảo thí–BĐCL: giám sát chất lượng, nhật ký, vi phạm.
  INSPECTION_STAFF: [
    'overview',
    'alerts',
    'courses',
    'students',
    'certificates',
    'exams',
    'documents',
    'audit',
    'governance',
    'org-units',
    'resolutions',
    'tasks',
  ],
  // Tuyển sinh: tiếp nhận / xem xét hồ sơ online (trong trang Học viên).
  ADMISSIONS_STAFF: [
    'workflow',
    'alerts',
    'courses',
    'students',
    'allocation',
    'submissions',
    'documents',
    'org-units',
    'resolutions',
    'tasks',
  ],
  // Bộ phận thi & sát hạch: kỳ thi, thí sinh, kết quả, thi lại.
  EXAM_STAFF: [
    'overview',
    'alerts',
    'courses',
    'students',
    'certificates',
    'exams',
    'submissions',
    'documents',
    'governance',
    'org-units',
    'resolutions',
    'tasks',
  ],
};

// Ordered customer navigation. This is presentation metadata, never a permission grant.
// Shared business routes remain available under their existing authorization rules.
export const SCHOOL_HTML_MENUS = {
  BOARD_CHAIRMAN: ['school-council', 'org-units', 'school-board-finance', 'school-candidate-report', 'school-reports', 'allocation', 'budgets'],
  BOARD_MEMBER: ['school-council', 'org-units', 'school-board-finance', 'school-candidate-report', 'school-reports'],
  PRINCIPAL: ['school-management', 'school-governance', 'school-council', 'org-units', 'overview', 'approvals', 'school-finance-overview', 'school-candidate-report', 'school-reports', 'school-admissions', 'courses', 'cabins', 'exams', 'inspections', 'allocation', 'budgets', 'audit', 'school-legal'],
  VICE_PRINCIPAL: ['school-management', 'school-governance', 'org-units', 'overview', 'workflow', 'alerts', 'school-admissions', 'courses', 'cabins', 'students', 'school-candidate-report', 'exams', 'yard-bookings', 'inspections', 'allocation', 'approvals', 'school-legal'],
  ACADEMIC_DEPARTMENT: ['org-units', 'workflow', 'courses', 'cabins', 'school-candidate-report', 'exams', 'school-legal'],
  ACCOUNTANT: ['finance', 'transactions', 'submissions', 'exams', 'yard-bookings', 'payroll', 'budgets', 'approvals', 'school-reports'],
  INSPECTION_STAFF: ['org-units', 'exams', 'school-candidate-report', 'alerts', 'workflow', 'audit', 'school-legal'],
  DIRECTOR: ['school-governance', 'org-units', 'overview', 'workflow', 'alerts', 'school-admissions', 'courses', 'cabins', 'students', 'school-candidate-report', 'exams', 'yard-bookings', 'teachers', 'vehicles', 'school-maintenance', 'inspections', 'school-partners', 'allocation', 'submissions', 'finance', 'transactions', 'approvals', 'budgets', 'school-reports', 'imports', 'audit', 'school-legal'],
  TRAINING_DIRECTOR: ['school-governance', 'workflow', 'alerts', 'school-admissions', 'courses', 'cabins', 'students', 'school-candidate-report', 'exams', 'yard-bookings', 'teachers', 'vehicles', 'school-maintenance', 'allocation', 'imports', 'school-legal'],
  ADMISSIONS_STAFF: ['school-admissions', 'students', 'submissions', 'school-candidate-report', 'allocation', 'school-legal'],
  DOCUMENT_STAFF: ['workflow', 'alerts', 'school-admissions', 'students', 'school-candidate-report', 'courses', 'cabins', 'exams', 'submissions', 'imports', 'school-legal'],
  TEACHER_LEADER: ['teachers', 'cabins', 'students', 'school-candidate-report', 'exams', 'yard-bookings', 'school-legal'],
  TECHNICIAN: ['inspections', 'vehicles', 'school-maintenance', 'cabins', 'teachers', 'yard-bookings', 'imports', 'school-legal'],
  EXAM_STAFF: ['exams', 'yard-bookings', 'cabins', 'school-candidate-report', 'alerts', 'students', 'school-legal'],
  ADMIN_STAFF: ['alerts', 'school-admissions', 'students', 'cabins', 'exams', 'school-legal'],
  INVESTOR: ['my-group'],
  TEACHER: ['my-teaching'],
  STUDENT: ['my-learning'],
  SYSTEM_ADMIN: ['org-units', 'settings', 'accounts', 'audit', 'imports', 'school-legal'],
} as const satisfies Record<Exclude<HtmlRole, 'COMPANY_DIRECTOR'>, readonly HtmlPage[]>;

export const HTML_MENUS: Readonly<Record<HtmlRole, readonly HtmlPage[]>> = {
  ...LEGACY_HTML_MENUS,
  ...SCHOOL_HTML_MENUS,
};

export type HtmlMenuModel = 'INDEPENDENT' | 'SCHOOL_ATTACHED';

// Word V5, §5: model membership is separate from the unified DEV
// runtime's authorization registry. Never infer a role from a username.
export const SCHOOL_ONLY_ROLES = [
  'BOARD_CHAIRMAN','BOARD_MEMBER','PRINCIPAL','VICE_PRINCIPAL',
  'ACADEMIC_DEPARTMENT','INSPECTION_STAFF','ADMISSIONS_STAFF','EXAM_STAFF',
] as const;
export const INDEPENDENT_CUSTOMER_ROLES = [
  'SYSTEM_ADMIN','OWNER','DIRECTOR','TRAINING_DIRECTOR','DOCUMENT_STAFF',
  'ACCOUNTANT','ADMIN_STAFF','TECHNICIAN','TEACHER_LEADER','INVESTOR','TEACHER','STUDENT',
] as const;

export function customerRolesForModel(model: HtmlMenuModel): readonly string[] {
  return model === 'SCHOOL_ATTACHED' ? Object.keys(SCHOOL_HTML_MENUS) : INDEPENDENT_CUSTOMER_ROLES;
}

/** Presentation only. A school-only role in unified DEV gets the school
 * reference menu. The actual server org.model and effective permissions
 * are not changed; a mismatch is shown in the shell. Shared roles follow
 * the real deployment model, and existing OWNER keeps its own legacy UI.
 */
export function customerMenuModel(role: string | undefined, deployment: HtmlMenuModel): HtmlMenuModel {
  if (role && (SCHOOL_ONLY_ROLES as readonly string[]).includes(role)) return 'SCHOOL_ATTACHED';
  if (role === 'OWNER') return 'INDEPENDENT';
  return deployment;
}

export function htmlMenuForRole(role?: string, model: HtmlMenuModel = 'SCHOOL_ATTACHED'): readonly HtmlPage[] | undefined {
  const menus = model === 'INDEPENDENT' ? LEGACY_HTML_MENUS : HTML_MENUS;
  return role && Object.hasOwn(menus, role) ? menus[role as HtmlRole] : undefined;
}
export function permittedHtmlNavigation(
  role: string | undefined,
  canOpen: (route: string) => boolean,
  model: HtmlMenuModel = 'SCHOOL_ATTACHED',
) {
  return (htmlMenuForRole(role, model) ?? []).map((id) => ({
    id,
    label: HTML_PAGES[id].label,
    routes: (HTML_PAGES[id].routes as readonly string[]).filter(canOpen),
  }));
}
export function htmlPageForRoute(role: string | undefined, route: string, model: HtmlMenuModel = 'SCHOOL_ATTACHED'): HtmlPage | undefined {
  return htmlMenuForRole(role, model)?.find((page) =>
    (HTML_PAGES[page].routes as readonly string[]).includes(route),
  );
}
export const HTML_GAPS: Partial<Record<HtmlPage, string>> = {
  'school-council': 'Trang Hội đồng trường riêng, bảng nghị quyết nằm bên trong; còn thiếu KPI API và nghiệm thu giao diện, quyền thực tế.',
  'school-management': 'Dùng phân hệ giao việc; cần đối chiếu nghiệp vụ Ban Giám hiệu.',
  'school-governance': 'Dùng dashboard quản trị hiện có; cần nghiệm thu KPI và liên kết theo CN-B01.',
  'school-admissions': 'Dùng danh sách hồ sơ online hiện có; cần kiểm thử xét duyệt, ghi danh và Data Scope.',
  'school-board-finance': 'Dữ liệu tổng hợp; quyền tài chính chi tiết cần xác nhận.',
  'school-finance-overview': 'Dùng tổng quan tài chính hiện có, chưa nghiệm thu toàn bộ KPI theo CN-B05.',
  'school-candidate-report': 'Dùng báo cáo thí sinh hiện có; cần kiểm thử năm tab, xuất dữ liệu và phạm vi.',
  'school-reports': 'Dùng báo cáo tài chính hiện có; chưa nghiệm thu xuất báo cáo theo quyền.',
  'school-legal': 'Dùng trang quy định hiện có; cần đối chiếu văn bản và giải đáp CN-I05.',
  hdqt: 'Dashboard tài chính tổng hợp đã hoạt động; xem chi tiết row-level cần extra_permissions board:*.',
  finance:
    'Dashboard tổng hợp hiện có; ngân sách, lương và công nợ theo mẫu HĐQT còn thiếu hợp đồng API.',
  transactions: 'API sổ cái hiện hành chủ yếu đọc; thêm/sửa/xoá thu chi tự do chưa được xác nhận.',
  payroll: 'A07 có màn hình và API client mở rộng; cần xác nhận hợp đồng BE và kiểm thử thực tế.',
  budgets: 'A07 có màn hình ngân sách; cần xác nhận hợp đồng BE và kiểm thử thực tế.',
  approvals: 'A07 có duyệt phiếu chi; phân quyền HĐQT/GĐ công ty và API BE cần xác nhận.',
  reports:
    'Có báo cáo/xuất tài chính hiện hành nhưng chưa có hợp đồng đầy đủ cho báo cáo HĐQT theo tháng/quý/năm.',
  imports:
    'Import xe, lý thuyết, DAT, C08 đã có ở phân hệ tương ứng theo quyền; import GV, tích hợp trực tiếp Sở/Cục/BA GPS/Cabin chưa đủ.',
  certificates:
    'API chứng chỉ hiện có; in hàng loạt, ảnh thẻ đường trường và hồ sơ học tổng hợp cần mẫu/dữ liệu chính thức.',
  'my-group': 'Cảnh báo chi tiết và danh sách sát hạch/SBD/lệ phí của nhóm thiếu quyền/API scoped.',
  'my-teaching':
    'Xe, hạn giấy phép, kỳ sát hạch của HV và thẻ đường trường cần dữ liệu scoped; không gọi API ngoài quyền.',
  'my-learning':
    'Tiến độ, lịch và kết quả từ API scoped; thông tin liên hệ trung tâm cần nguồn được cấp quyền.',
};