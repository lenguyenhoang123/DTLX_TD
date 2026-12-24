import type { TransactionListRow } from '@/api/models';

export type LedgerTone = 'good' | 'warn' | 'bad' | 'muted';

export interface LedgerCategoryOption {
  value: string;
  label: string;
}

export interface LedgerCategoryGroup {
  label: 'Thu' | 'Chi' | 'Thu hộ' | 'Nộp hộ';
  options: LedgerCategoryOption[];
}

/**
 * Danh mục đúng như sổ thu chi trả về (transaction_list.go):
 * - `category` do transactionCashFlow đặt: TUITION_SUBMISSION,
 *   SENSOR_YARD/OTHER_INCOME, VEHICLE_INVOICE, các danh mục phiếu chi,
 *   PAYROLL_SALARY;
 * - details.category của phiếu thu/chi;
 * - details.kind của hoá đơn xe (FUEL, REPAIR, MAINTENANCE, PARTS, OTHER);
 * - tx_type khi không có danh mục riêng: EXAM_FEE, GRADUATION_FEE,
 *   PRACTICE_FEE (thu hộ) và EXAM_FEE_REMIT (nộp hộ).
 * Không liệt kê mã chỉ xuất hiện khi details hỏng (SUBMISSION, EXPENSE,
 * SALARY) hay mã không hề được trả (kinds cũ EXAM/RETAKE...).
 */
export const CATEGORY_GROUPS: readonly LedgerCategoryGroup[] = [
  {
    label: 'Thu',
    options: [
      { value: 'TUITION_SUBMISSION', label: 'Thu từ phiếu nộp hồ sơ' },
      { value: 'SENSOR_YARD', label: 'Tập xe sân cảm biến' },
      { value: 'OTHER_INCOME', label: 'Thu hoạt động khác' },
    ],
  },
  {
    label: 'Chi',
    options: [
      { value: 'UTILITIES', label: 'Điện, nước, mặt bằng' },
      { value: 'FACILITY_MAINT', label: 'Bảo trì sân bãi, Cabin, thiết bị' },
      { value: 'SOFTWARE_DAT', label: 'Phần mềm, thiết bị DAT' },
      { value: 'OFFICE_ADMIN', label: 'Văn phòng, hành chính' },
      { value: 'OTHER_EXPENSE', label: 'Chi vận hành khác' },
      { value: 'PAYROLL_SALARY', label: 'Lương và thù lao' },
      { value: 'VEHICLE_INVOICE', label: 'Chi phí xe' },
      { value: 'FUEL', label: 'Xăng dầu' },
      { value: 'REPAIR', label: 'Sửa chữa xe' },
      { value: 'MAINTENANCE', label: 'Bảo dưỡng xe' },
      { value: 'PARTS', label: 'Phụ tùng xe' },
      { value: 'OTHER', label: 'Rửa xe và chi phí khác' },
    ],
  },
  {
    label: 'Thu hộ',
    options: [
      { value: 'EXAM_FEE', label: 'Lệ phí sát hạch' },
      { value: 'GRADUATION_FEE', label: 'Lệ phí xét tốt nghiệp' },
      { value: 'PRACTICE_FEE', label: 'Phí tập sân sát hạch' },
    ],
  },
  {
    label: 'Nộp hộ',
    options: [{ value: 'EXAM_FEE_REMIT', label: 'Nộp lệ phí cơ quan' }, { value: 'YARD_FEE_REMIT', label: 'Nộp phí tập sân' }],
  },
];

/** Nhãn danh mục theo mã; mã lạ hiện "Khoản khác" như trước. */
export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORY_GROUPS.flatMap((group) => group.options.map((option) => [option.value, option.label])),
);

export const categoryLabel = (category?: string) =>
  category ? CATEGORY_LABELS[category] ?? 'Khoản khác' : '—';

export const GROUP_META: Record<string, { label: string; tone: LedgerTone }> = {
  REVENUE: { label: 'Thu', tone: 'good' },
  EXPENSE: { label: 'Chi', tone: 'warn' },
  PASS_THROUGH_IN: { label: 'Thu hộ', tone: 'muted' },
  PASS_THROUGH_OUT: { label: 'Nộp hộ', tone: 'muted' },
};

export const groupLabel = (row: TransactionListRow) =>
  GROUP_META[row.money_group]?.label ?? '—';

export const groupTone = (row: TransactionListRow): LedgerTone =>
  GROUP_META[row.money_group]?.tone ?? 'muted';

export const TX_APPROVAL_STATUS: Record<string, { label: string; tone: LedgerTone }> = {
  APPROVED: { label: 'Đã duyệt', tone: 'good' },
  PAID: { label: 'Đã thanh toán', tone: 'good' },
  PENDING: { label: 'Chờ duyệt', tone: 'warn' },
  REJECTED: { label: 'Không duyệt', tone: 'bad' },
  CANCELLED: { label: 'Đã huỷ', tone: 'muted' },
};

export function paymentLabel(row: TransactionListRow): string {
  const expense = row.direction === 'OUT';
  switch (row.payment_status) {
    case 'PAID':
      return expense ? 'Đã chi' : 'Đã thu';
    case 'PARTIAL':
      return expense ? 'Chi một phần' : 'Thu một phần';
    case 'UNPAID':
      return expense ? 'Chưa chi' : 'Chưa thu';
    case 'PENDING_APPROVAL':
      return 'Chờ duyệt';
    default:
      return TX_APPROVAL_STATUS[row.approval_status ?? '']?.label ?? '—';
  }
}

/**
 * Màu trạng thái: chờ duyệt / chưa thu / chưa chi / một phần là cảnh báo;
 * không duyệt là đỏ; đã huỷ là xám; đã thu, đã chi là xanh.
 */
export function paymentTone(row: TransactionListRow): LedgerTone {
  if (row.approval_status === 'REJECTED') return 'bad';
  if (row.approval_status === 'CANCELLED') return 'muted';
  switch (row.payment_status) {
    case 'PAID':
      return 'good';
    case 'PARTIAL':
    case 'UNPAID':
    case 'PENDING_APPROVAL':
      return 'warn';
    default:
      return row.approval_status === 'APPROVED' || row.approval_status === 'PAID'
        ? 'good'
        : 'muted';
  }
}
