// V5.5 — Governance meta: nhãn + tone cho cơ cấu tổ chức (CN-B02),
// nghị quyết (CN-B04) và giao việc (CN-B06). Trạng thái do BE quyết
// định — FE chỉ render, không suy ra lại.
import type { ReactElement } from 'react';
import { StatusBadge } from '@/components/features/admin/common';

export const ORG_KIND_LABELS: Record<string, string> = {
  BOARD: 'Hội đồng trường',
  EXECUTIVE: 'Ban Giám hiệu / Ban GĐ trung tâm',
  DEPARTMENT: 'Phòng ban',
  CENTER: 'Trung tâm ĐTLX',
  SUBUNIT: 'Bộ phận trực thuộc',
};

export const ORG_KIND_ORDER: readonly string[] = [
  'BOARD',
  'EXECUTIVE',
  'CENTER',
  'DEPARTMENT',
  'SUBUNIT',
];

export const RACI_LABELS: Record<string, string> = {
  '': 'Thành viên',
  R: 'Responsible — Thực hiện',
  A: 'Accountable — Chịu trách nhiệm',
  C: 'Consulted — Tham vấn',
  I: 'Informed — Được thông báo',
};

export const RACI_SHORT: Record<string, string> = {
  '': '—',
  R: 'R',
  A: 'A',
  C: 'C',
  I: 'I',
};

export const RESOLUTION_STATUS_LABELS: Record<string, string> = {
  ISSUED: 'Đã ban hành',
  IN_PROGRESS: 'Đang thực hiện',
  DONE: 'Hoàn thành',
  CANCELLED: 'Đã huỷ',
};

const RESOLUTION_TONE: Record<string, 'good' | 'warn' | 'bad' | 'muted'> = {
  ISSUED: 'muted',
  IN_PROGRESS: 'warn',
  DONE: 'good',
  CANCELLED: 'muted',
};

export function resolutionStatusBadge(
  status: string | undefined,
  overdue?: boolean,
): ReactElement {
  if (status !== 'DONE' && status !== 'CANCELLED' && overdue)
    return <StatusBadge label="Quá hạn" tone="bad" />;
  const s = status ?? '';
  const known = Object.hasOwn(RESOLUTION_STATUS_LABELS, s);
  return (
    <StatusBadge
      label={RESOLUTION_STATUS_LABELS[known ? s : 'ISSUED']}
      tone={known ? RESOLUTION_TONE[s] : 'muted'}
    />
  );
}

export const TASK_STATUS_LABELS: Record<string, string> = {
  ASSIGNED: 'Đã giao',
  IN_PROGRESS: 'Đang làm',
  DONE: 'Hoàn thành',
  CANCELLED: 'Đã huỷ',
};

const TASK_TONE: Record<string, 'good' | 'warn' | 'bad' | 'muted'> = {
  ASSIGNED: 'muted',
  IN_PROGRESS: 'warn',
  DONE: 'good',
  CANCELLED: 'muted',
};

export function taskStatusBadge(
  status: string | undefined,
  overdue?: boolean,
): ReactElement {
  if (status !== 'DONE' && status !== 'CANCELLED' && overdue)
    return <StatusBadge label="Quá hạn" tone="bad" />;
  const s = status ?? '';
  const known = Object.hasOwn(TASK_STATUS_LABELS, s);
  return (
    <StatusBadge
      label={TASK_STATUS_LABELS[known ? s : 'ASSIGNED']}
      tone={known ? TASK_TONE[s] : 'muted'}
    />
  );
}

/** Đếm key trong map counts của BE (map[string]int → generated unknown). */
export function countOf(counts: unknown, key: string): number {
  const v = (counts as Record<string, unknown> | null | undefined)?.[key];
  return typeof v === 'number' ? v : 0;
}
