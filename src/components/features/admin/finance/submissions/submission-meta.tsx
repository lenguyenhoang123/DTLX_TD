import type { SubmissionView } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';

export const SUBMISSION_STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  PENDING: { label: 'Chưa thanh toán', tone: 'warn' },
  PARTIAL: { label: 'Thanh toán một phần', tone: 'warn' },
  PAID: { label: 'Đã thanh toán', tone: 'good' },
  CANCELLED: { label: 'Đã huỷ', tone: 'muted' },
};

const SUBMISSION_APPROVAL_STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  PENDING: { label: 'Chờ duyệt', tone: 'warn' },
  APPROVED: { label: 'Đã duyệt', tone: 'good' },
  REJECTED: { label: 'Từ chối', tone: 'bad' },
  CANCELLED: { label: 'Đã huỷ', tone: 'muted' },
};

export function submissionBadge(s?: string) {
  const meta = (s && SUBMISSION_STATUS[s]) || { label: s || '—', tone: 'muted' as const };
  return <StatusBadge label={meta.label} tone={meta.tone} />;
}

/** Nhãn chữ của trạng thái duyệt, dùng cho bản in (không có React). */
export function submissionApprovalLabel(s?: string): string {
  return (s && SUBMISSION_APPROVAL_STATUS[s]?.label) || 'Chưa cập nhật';
}

export function submissionApprovalBadge(s?: string) {
  const meta = (s && SUBMISSION_APPROVAL_STATUS[s]) || { label: 'Chưa cập nhật', tone: 'muted' as const };
  return <StatusBadge label={meta.label} tone={meta.tone} />;
}

export type SubmissionExt = SubmissionView;
