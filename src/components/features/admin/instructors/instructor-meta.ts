export const INSTRUCTOR_TYPE_LABELS: Record<string, string> = {
  THEORY: 'Lý thuyết',
  PRACTICE: 'Thực hành',
  BOTH: 'Lý thuyết + Thực hành',
};
export const EMPLOYMENT_LABELS: Record<string, string> = {
  OFFICIAL: 'Cơ hữu',
  CONTRACT: 'Hợp đồng',
  PARTTIME: 'Bán thời gian',
};
export const INSTRUCTOR_STATUS_LABELS: Record<string, { label: string; tone: 'good' | 'bad' | 'muted' }> =
  {
    ACTIVE: { label: 'Đang dạy', tone: 'good' },
    PAUSED: { label: 'Tạm nghỉ', tone: 'muted' },
    INACTIVE: { label: 'Đã nghỉ', tone: 'bad' },
  };
export { LICENSE_CLASSES } from '../vehicles/vehicle-meta';
