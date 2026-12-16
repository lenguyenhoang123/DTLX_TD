import type { InvoiceView } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';

export const INVOICE_KINDS: Record<string, string> = {
  FUEL: 'Xăng dầu',
  REPAIR: 'Sửa chữa',
  MAINTENANCE: 'Bảo dưỡng',
  PARTS: 'Phụ tùng',
  OTHER: 'Rửa xe & khác',
};

export const INVOICE_STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  PENDING: { label: 'Chờ duyệt', tone: 'warn' },
  APPROVED: { label: 'Đã duyệt', tone: 'good' },
  REJECTED: { label: 'Từ chối', tone: 'bad' },
  CANCELLED: { label: 'Đã huỷ', tone: 'muted' },
};

export const PAYERS: Record<string, string> = {
  CENTER: 'Trung tâm',
  INVESTOR: 'Nhà đầu tư',
  INSTRUCTOR_ADVANCE: 'GV ứng trước',
};

export function approvalBadge(s?: string) {
  const meta = (s && INVOICE_STATUS[s]) || { label: s || '—', tone: 'muted' as const };
  return <StatusBadge label={meta.label} tone={meta.tone} />;
}
// A03 §8 — tầng duyệt theo spending.limits; BE chỉ fill khi
// approval_status=PENDING. "" + tier_configured=false = thiếu
// cấu hình → approve trả CONFIGURATION_REQUIRED.

const TIER_LABELS: Record<string, { label: string; tone: 'warn' | 'bad' | 'muted' }> = {
  DIRECTOR: { label: 'Chờ GĐ duyệt', tone: 'warn' },
  PRINCIPAL: { label: 'Chờ Hiệu trưởng duyệt', tone: 'warn' },
  OWNER: { label: 'Cần CSH duyệt', tone: 'bad' },
  BOARD_CHAIRMAN: { label: 'Cần Chủ tịch HĐ duyệt', tone: 'bad' },
  BLOCKED: { label: 'Vượt trần duyệt', tone: 'bad' },
};

// Nhãn ngắn trên nút duyệt theo tầng (CN-G03 §10).
export const TIER_APPROVE_LABEL: Record<string, string> = {
  DIRECTOR: 'Duyệt',
  PRINCIPAL: 'Duyệt (HT)',
  OWNER: 'Duyệt (CSH)',
  BOARD_CHAIRMAN: 'Duyệt (CT HĐ)',
};

export function tierBadge(r: InvoiceView) {
  if (r.approval_status !== 'PENDING') return null;
  if (r.tier_configured === false)
    return <StatusBadge label="Chưa cấu hình hạn mức duyệt" tone="warn" />;
  const t = TIER_LABELS[r.required_tier ?? ''];
  return t ? <StatusBadge label={t.label} tone={t.tone} /> : null;
}
