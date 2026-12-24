import { ScheduleScheduleType, type Schedule } from '@/api/models';

// CN-D03 — 8 loại buổi của thời khoá biểu, theo thứ tự trong đặc tả.
export const SCHEDULE_TYPE_LABELS = {
  THEORY: 'Lý thuyết',
  PRACTICE_YARD: 'Thực hành sa hình',
  DAT: 'Đường trường',
  MOTORBIKE_YARD: 'Mô tô trong hình',
  CABIN: 'Cabin',
  REVIEW: 'Ôn tập',
  GRADUATION_TEST: 'Kiểm tra tốt nghiệp',
  OTHER: 'Khác',
} as const satisfies Record<ScheduleScheduleType, string>;

export const SCHEDULE_TYPES = Object.keys(SCHEDULE_TYPE_LABELS) as ScheduleScheduleType[];

/** Màu theo loại lịch, đúng bảng màu của mẫu khách. */
export const EVENT_COLORS = {
  'Lý thuyết': '#2563EB',
  'Thực hành sa hình': '#16A34A',
  'Đường trường': '#D97706',
  'Mô tô trong hình': '#DB2777',
  Cabin: '#7C3AED',
  'Ôn tập': '#0D9488',
  'Kiểm tra tốt nghiệp': '#9333EA',
  Khác: '#64748B',
  DAT: '#0891B2',
  'Giờ tập sân': '#EA580C',
  'Sát hạch': '#DC2626',
  'Khoá học': '#475569',
} as const;
export type EventKind = keyof typeof EVENT_COLORS;

/**
 * Giờ tập sân (đăng ký có thu phí) và lượt chạy DAT của đợt lịch dùng chung
 * mã loại với buổi sa hình, buổi đường trường nên phải phân biệt thêm.
 */
export function scheduleTypeLabel(
  s: Pick<Schedule, 'schedule_type' | 'meta' | 'plan_id'>,
): EventKind {
  if (s.meta && 'yard' in s.meta) return 'Giờ tập sân';
  if (s.schedule_type === 'DAT' && (s.plan_id || s.meta?.generated)) return 'DAT';
  return s.schedule_type ? (SCHEDULE_TYPE_LABELS[s.schedule_type] ?? 'Khác') : 'Khác';
}

const VN = 'Asia/Ho_Chi_Minh';
/** Ngày YYYY-MM-DD của một thời điểm, theo giờ Việt Nam. */
export const vnDay = (value: string | number | Date) =>
  new Date(value).toLocaleDateString('en-CA', { timeZone: VN });
/** Giờ HH:mm của một thời điểm, theo giờ Việt Nam. */
export const vnTime = (value?: string | null) =>
  value
    ? new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: VN })
    : '';
export const vnInstant = (day: string, time: string) =>
  new Date(`${day}T${time}+07:00`).toISOString();

/** Cộng ngày trên chuỗi YYYY-MM-DD. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
