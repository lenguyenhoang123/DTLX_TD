/**
 * Từ một dòng nhật ký mở ĐÚNG hồ sơ bị tác động: mỗi loại dữ liệu ánh xạ
 * sang trang nghiệp vụ và tham số truy vấn mà trang đó đọc để mở chi tiết.
 */
export interface AuditRecordTarget {
  page: string;
  param: string;
}

const TARGETS: Record<string, AuditRecordTarget> = {
  students: { page: 'students', param: 'student' },
  enrollments: { page: 'students', param: 'enrollment' },
  instructors: { page: 'teachers', param: 'instructor' },
  vehicles: { page: 'vehicles', param: 'vehicle' },
  courses: { page: 'courses', param: 'course' },
  investors: { page: 'investors', param: 'investor' },
  exam_sessions: { page: 'exams', param: 'session' },
  financial_transactions: { page: 'transactions', param: 'transaction' },
};

/** Trang + tham số mở hồ sơ; loại dữ liệu chưa hỗ trợ thì undefined. */
export function auditRecordTarget(entityType?: string | null): AuditRecordTarget | undefined {
  const key = (entityType ?? '').trim();
  return key ? TARGETS[key] : undefined;
}

/** Đường dẫn mở hồ sơ (chưa kiểm tra quyền); thiếu mã thì undefined. */
export function auditRecordPath(
  entityType?: string | null,
  entityId?: string | null,
  path: (page: string) => string = (page) => `/${page}`,
): string | undefined {
  const target = auditRecordTarget(entityType);
  if (!target || !entityId) return undefined;
  return `${path(target.page)}?${target.param}=${encodeURIComponent(entityId)}`;
}
