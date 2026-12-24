import type { CreateVoucherBody } from '@/api/models';

export const VOUCHER_CATEGORIES: Record<string, { label: string; dir: 'IN' | 'OUT' }> = {
  UTILITIES: { label: 'Điện, nước, mặt bằng', dir: 'OUT' },
  FACILITY_MAINT: { label: 'Bảo trì sân bãi, Cabin, thiết bị', dir: 'OUT' },
  SOFTWARE_DAT: { label: 'Phần mềm, thiết bị DAT', dir: 'OUT' },
  OFFICE_ADMIN: { label: 'Văn phòng, hành chính', dir: 'OUT' },
  OTHER_EXPENSE: { label: 'Chi vận hành khác', dir: 'OUT' },
  SENSOR_YARD: { label: 'Tập xe sân cảm biến', dir: 'IN' },
  OTHER_INCOME: { label: 'Thu hoạt động khác', dir: 'IN' },
};

export const VOUCHER_STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  PENDING: { label: 'Chờ duyệt', tone: 'warn' },
  APPROVED: { label: 'Đã duyệt', tone: 'good' },
  PAID: { label: 'Đã thu/chi', tone: 'good' },
  REJECTED: { label: 'Không duyệt', tone: 'bad' },
  CANCELLED: { label: 'Đã huỷ', tone: 'muted' },
};

/** Nhãn danh mục: mã lạ hiện "Khoản khác", không in mã thô. */
export function voucherCategoryLabel(code?: string | null): string {
  return (code && VOUCHER_CATEGORIES[code]?.label) || 'Khoản khác';
}

/** Các khoản lập ở trang riêng để không tính trùng tiền trong phiếu vận hành. */
export const VOUCHER_FORM_NOTE = 'Lương, lệ phí thi, phiếu nộp hồ sơ lập ở trang riêng';

export interface VoucherDraft {
  direction: 'IN' | 'OUT';
  category: string;
  voucherNo: string;
  voucherDate: string;
  counterparty: string;
  amount: number;
  paymentMethod: string;
  paidBy: string;
  description: string;
  investorId: string;
  courseId: string;
  collected: boolean;
  payImmediately: boolean;
}

/**
 * Thân request lập phiếu. `collected` chỉ có với phiếu thu (API không có
 * trường này cho khoản chi); khoản chi giữ cách cũ với pay_immediately.
 */
export function voucherCreateBody(d: VoucherDraft): CreateVoucherBody {
  return {
    direction: d.direction,
    category: d.category,
    voucher_no: d.voucherNo.trim() || undefined,
    voucher_date: d.voucherDate || undefined,
    counterparty: d.counterparty.trim() || undefined,
    amount: d.amount,
    payment_method: d.paymentMethod,
    paid_by: d.paidBy.trim() || undefined,
    description: d.description.trim(),
    ...(d.investorId ? { investor_id: d.investorId } : {}),
    ...(d.courseId ? { course_id: d.courseId } : {}),
    ...(d.direction === 'IN' ? { collected: d.collected } : {}),
    pay_immediately: d.payImmediately,
  };
}
