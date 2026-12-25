/**
 * Danh sách trang gọi API thật (phase-2 integration).
 *
 * [BUG-02] Trong Demo Mode tập này PHẢI rỗng — không trang nào được
 * chạm API kể cả khi trình duyệt đang giữ phiên đăng nhập thật.
 * Tách ra module thuần để unit-test được quy tắc đó.
 */
export const REAL_PAGE_IDS: readonly string[] = [
  'alerts',
  'settings',
  'accounts',
  'investors',
  'vehicles',
  'teachers',
  'courses',
  'allocation',
  'students',
  'online-admissions',
  'report1',
  'workflow',
  'timetable',
  'cabins',
  'dat',
  'graduation',
  'graduation-sessions',
  'graduation-results',
  'report2',
  'certificates',
  'exams',
  'candidates',
  'overview',
  'finance',
  'submissions',
  'expenses',
  'transactions',
  'reconcile',
  'finance-alerts',
  'yard-bookings',
  'documents',
  'regulations',
  'evaluations',
  'quality',
  'my-center',
  'my-group',
  'my-teaching',
  'my-learning',
  // BC-07 §3 — feature completion.
  'inspections',
  'violations',
  'audit',
  // V5.4 — bảo dưỡng phương tiện (CN-F03).
  'maintenance',
  // V4 Operational Flow extensions
  'vouchers',
  'payroll',
  'budgets',
  'finance-reports',
  'data-hub',
  // V5.5 — Governance & configurable RBAC (CN-B01/B02/B04/B06/I02).
  'org-units',
  'resolutions',
  'school-council',
  'tasks',
  'governance',
  // V5.6 — báo cáo thí sinh (CN-C15, 5 tabs + phiếu in).
  'candidate-report',
];

const EMPTY: ReadonlySet<string> = new Set();

export function realPages(demoMode: boolean): ReadonlySet<string> {
  return demoMode ? EMPTY : new Set(REAL_PAGE_IDS);
}
