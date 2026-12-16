// V5.4 CN-F03 — nhãn + tone cho trạng thái bảo dưỡng (state do BE
// tính — FE chỉ hiển thị, không suy ra lại).
import type { ReactElement } from 'react';
import { StatusBadge } from '@/components/features/admin/common';

export const MAINT_STATE_LABELS: Record<string, string> = {
  NOT_DUE: 'Chưa đến hạn',
  DUE_SOON: 'Sắp đến hạn',
  DUE: 'Đến hạn',
  OVERDUE: 'Quá hạn',
  INSUFFICIENT_DATA: 'Chưa đủ dữ liệu',
};

const STATE_TONE: Record<string, 'good' | 'warn' | 'bad' | 'muted'> = {
  NOT_DUE: 'good',
  DUE_SOON: 'warn',
  DUE: 'warn',
  OVERDUE: 'bad',
  INSUFFICIENT_DATA: 'muted',
};

export function maintStateBadge(state?: string): ReactElement {
  const s = state ?? '';
  const known = Object.hasOwn(MAINT_STATE_LABELS, s);
  // State lạ (BE mới hơn FE) → hiển thị "Chưa đủ dữ liệu" muted,
  // không bao giờ render nhầm như xe an toàn.
  return (
    <StatusBadge
      label={MAINT_STATE_LABELS[known ? s : 'INSUFFICIENT_DATA']}
      tone={known ? STATE_TONE[s] : 'muted'}
    />
  );
}

export const ODOMETER_SOURCE_LABELS: Record<string, string> = {
  MANUAL: 'Cập nhật thủ công',
  BULK: 'Cập nhật hàng loạt',
  CORRECTION: 'Hiệu chỉnh',
};

export function fmtKm(v?: number | null): string {
  if (v == null) return '—';
  return `${v.toLocaleString('vi-VN')} km`;
}
