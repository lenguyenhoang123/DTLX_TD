import { missingListLabel } from '@/components/features/admin/alerts-labels';

export const STAGE_LABELS: Record<string, string> = {
  THEORY: 'Lý thuyết',
  CABIN: 'Cabin',
  DAT: 'DAT đường trường',
  PRACTICE_YARD: 'Sa hình',
  GRADUATION: 'Xét tốt nghiệp',
};

export const REPORT1_LABELS: Record<string, { label: string; tone: 'warn' | 'good' | 'muted' }> = {
  SUBMITTED: { label: 'Đã nộp', tone: 'warn' },
  APPROVED: { label: 'Đã duyệt nội bộ', tone: 'good' },
  FILED: { label: 'Đã gửi Sở', tone: 'good' },
};

export const SNAPSHOT_FIELDS: Array<[string, string]> = [
  ['license_class', 'Mã hạng đào tạo'],
  ['gplx_class', 'Hạng GPLX cấp'],
  ['training_days', 'Thời gian đào tạo chuẩn (ngày)'],
  ['duration_months', 'Thời lượng (tháng)'],
  ['total_hours', 'Tổng giờ'],
  ['theory_hours', 'Giờ lý thuyết'],
  ['practice_hours', 'Giờ thực hành'],
  ['cabin_hours', 'Giờ cabin'],
  ['dat_km', 'Km DAT'],
  ['dat_night_hours', 'Giờ DAT ban đêm'],
  ['dat_auto_hours', 'Giờ DAT số tự động'],
  ['passing_score', 'Điểm đạt'],
];

/** Snapshot semantics: `0` is a real value; a missing key means "chưa cấu hình". */

export const missingLabels = (missing?: readonly string[]) => missingListLabel(missing ?? []);
