export const INSTRUCTOR_TYPE_LABELS: Record<string, string> = {
  THEORY: 'Lý thuyết',
  PRACTICE: 'Thực hành',
  BOTH: 'Lý thuyết + Thực hành',
};
export const EMPLOYMENT_LABELS: Record<string, string> = {
  OFFICIAL: 'Chính thức',
  CONTRACT: 'Hợp đồng',
  PARTTIME: 'Bán thời gian',
};
export const INSTRUCTOR_STATUS_LABELS: Record<string, { label: string; tone: 'good' | 'bad' | 'muted' }> =
  {
    ACTIVE: { label: 'Đang làm', tone: 'good' },
    INACTIVE: { label: 'Đã nghỉ', tone: 'bad' },
  };
export const LICENSE_CLASSES = ['B', 'B1', 'C', 'C1', 'CE', 'D', 'D1', 'D2', 'DE', 'E', 'F'];
