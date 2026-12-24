export const OWNERSHIP_LABELS: Record<string, string> = {
  CENTER: 'Xe trung tâm',
  INVESTOR: 'Xe nhà đầu tư',
  RENTED: 'Xe thuê',
};
export const VEHICLE_STATUS_LABELS: Record<
  string,
  { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }
> = {
  ACTIVE: { label: 'Hoạt động', tone: 'good' },
  MAINTENANCE: { label: 'Bảo trì', tone: 'warn' },
  INACTIVE: { label: 'Ngừng', tone: 'bad' },
};
export const LICENSE_CLASSES = ['A1', 'A', 'B', 'B tự động', 'C1', 'C', 'D1', 'D2', 'D', 'BE', 'C1E', 'CE', 'DE'];
// Typed DAT vocabulary (BC-01 §6) — mirror DatStatus enum; giá trị
// legacy free-text đọc nguyên trạng (không ép về enum).
export const DAT_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  MOUNTED_UNCHECKED: 'Đã gắn chưa kiểm tra',
  NOT_MOUNTED: 'Chưa gắn',
  NOT_TRANSMITTING: 'Chưa truyền',
  LOCKED: 'Đã khóa',
};
export const datStatusLabel = (s?: string | null) => (s ? (DAT_STATUS_LABELS[s] ?? s) : '—');

// ---------- Hạn giấy tờ ----------
/** Mọi phép tính ngày của trang xe theo giờ Việt Nam. */
export const VEHICLE_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/** Hôm nay dạng YYYY-MM-DD theo giờ Việt Nam (không dùng toISOString). */
export function vnToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: VEHICLE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Số ngày còn lại tới mốc YYYY-MM-DD (âm = đã quá hạn), so theo ngày
 * lịch Việt Nam; null khi không có hoặc không hợp lệ.
 */
export function daysRemaining(date?: string | null, today: string = vnToday()): number | null {
  if (!date) return null;
  const due = date.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return null;
  const a = Date.parse(`${due}T00:00:00Z`);
  const b = Date.parse(`${today}T00:00:00Z`);
  return Number.isFinite(a - b) ? Math.round((a - b) / 86_400_000) : null;
}

export type ExpiryTone = 'expired' | 'soon' | 'valid';

/** Mức màu theo số ngày còn lại và ngưỡng cảnh báo đang cấu hình. */
export function expiryTone(days: number | null, warnDays: number): ExpiryTone | null {
  if (days === null) return null;
  if (days < 0) return 'expired';
  if (days <= warnDays) return 'soon';
  return 'valid';
}

/** Lớp màu lấy từ biến giao diện chung (destructive/warning/success). */
export const EXPIRY_TONE_CLASS: Record<ExpiryTone, string> = {
  expired: 'text-destructive',
  soon: 'text-warning',
  valid: 'text-success',
};

/** Nhãn cột "Còn lại" của giấy phép xe. */
export function remainingLabel(days: number | null): string {
  if (days === null) return '—';
  if (days < 0) return `Quá hạn ${-days} ngày`;
  return `${days} ngày`;
}

/**
 * Định dạng ngày YYYY-MM-DD theo lịch Việt Nam (dd/mm/yyyy) mà không
 * đổi ngày vì múi giờ máy người dùng.
 */
export function fmtVnDate(date?: string | null): string {
  if (!date) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : date;
}

// ---------- Inspection ----------
// 5 trạng thái theo tài liệu hướng dẫn [D] tr.15, mirror
// internal/modules/resource/model.go (InspectionStepConHan…DaCap).
// Step 5 hợp lệ trong DB nhưng chưa có tên nghiệp vụ — không hiển thị.

export const INSPECTION_STEPS: readonly { value: number; label: string }[] = [
  { value: 0, label: 'Còn hạn' },
  { value: 1, label: 'Chờ chủ xe nộp giấy tờ' },
  { value: 2, label: 'Đã nộp đủ – chờ đăng ký Sở' },
  { value: 3, label: 'Đã đăng ký Sở – chờ cấp' },
  { value: 4, label: 'Đã cấp giấy phép' },
];

export function inspectionStepLabel(step: number | undefined): string {
  const found = INSPECTION_STEPS.find((s) => s.value === step);
  return found ? found.label : `${step ?? 0}/5`;
}
