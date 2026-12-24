import type { EditLedgerVoucherBody, TransactionListRow } from '@/api/models';

export interface LedgerEditDraft {
  category: string;
  counterparty: string;
  description: string;
  investor_id: string;
  course_id: string;
  amount: string;
}

/**
 * Giá trị ban đầu của hộp Sửa. Ô Đối tượng lấy đúng details.counterparty:
 * row.counterparty có thể là chuỗi ghép "mã · tên" của nhà đầu tư liên kết
 * (transaction_list.go), nạp chuỗi đó rồi lưu ngược sẽ biến nó thành đối
 * tượng thật.
 */
export function ledgerEditDraft(row: TransactionListRow): LedgerEditDraft {
  const counterparty = row.details?.counterparty;
  return {
    category: row.category ?? '',
    counterparty: typeof counterparty === 'string' ? counterparty : '',
    description: row.description ?? '',
    investor_id: row.investor_id ?? '',
    course_id: row.course_id ?? '',
    amount: String(row.amount ?? ''),
  };
}

/** Chỉ gửi các trường người dùng đã đổi so với lúc mở hộp Sửa. */
export function ledgerEditChanges(
  initial: LedgerEditDraft,
  draft: LedgerEditDraft,
): EditLedgerVoucherBody {
  const changes: EditLedgerVoucherBody = {};
  if (draft.category !== initial.category) changes.category = draft.category;
  if (draft.counterparty !== initial.counterparty) changes.counterparty = draft.counterparty;
  if (draft.description !== initial.description) changes.description = draft.description;
  if (draft.investor_id !== initial.investor_id) changes.investor_id = draft.investor_id;
  if (draft.course_id !== initial.course_id) changes.course_id = draft.course_id;
  if (draft.amount !== initial.amount) changes.amount = Number(draft.amount);
  return changes;
}

/** Đủ điều kiện lưu: có phiên bản, có lý do, số tiền hợp lệ, không xung đột, có thay đổi. */
export function ledgerEditReady(input: {
  hasMatch: boolean;
  reason: string;
  amount: number;
  conflict: boolean;
  changeCount: number;
}): boolean {
  return (
    input.hasMatch &&
    !!input.reason.trim() &&
    Number.isSafeInteger(input.amount) &&
    input.amount > 0 &&
    !input.conflict &&
    input.changeCount > 0
  );
}

export const LEDGER_VERSION_CONFLICT =
  'Khoản thu chi đã thay đổi. Hãy tải lại trước khi sửa.';

export function ledgerEditError(status: number | undefined, fallback: string): string {
  return status === 409 ? LEDGER_VERSION_CONFLICT : fallback;
}
