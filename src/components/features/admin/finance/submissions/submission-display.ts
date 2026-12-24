import type { SubmissionFeeItemInput, SubmissionView, PaymentRequest } from '@/api/models';
import { SLIP_FEES, slipCode } from '@/components/features/admin/settings/fee-table';

/** Các khoản của phiếu theo biểu phí của hạng; số lượng 0 = theo đầu hồ sơ. */
export function slipItems(catalog: { code: string }[], licenseClass?: string): SubmissionFeeItemInput[] {
  if (!licenseClass) return [];
  const codes = new Set(catalog.map((f) => f.code));
  return SLIP_FEES.map(({ key }) => slipCode(key, licenseClass))
    .filter((code) => codes.has(code))
    .map((fee_code) => ({ fee_code, quantity: 0 }));
}

/** Khoản chọn được khi lập phiếu: bỏ biểu phí của hạng khác và bảng lệ phí thi lại. */
export function slipOptions<T extends { code: string }>(catalog: T[], licenseClass?: string): T[] {
  const own = licenseClass ? new Set(SLIP_FEES.map(({ key }) => slipCode(key, licenseClass))) : null;
  return catalog.filter(({ code }) =>
    code.startsWith('PHIEU_') ? !own || own.has(code) : !/^EXAM_(RETAKE|SUPPLEMENT|ABSENT)_/.test(code));
}

export function receivingAccount(method: PaymentRequest['payment_method'], account: string): Pick<PaymentRequest, 'center_account'> {
  return method === 'CASH' ? {} : { center_account: account === 'center' ? true : account === 'other' ? false : null };
}

export function studentNames(view: SubmissionView) {
  return view.students?.map(student => student.full_name?.trim() || 'Hồ sơ đã xoá');
}

export function feeLabel(code: string | undefined, name: string | undefined, catalog: { code: string; name: string }[]) {
  // Tên lưu trên phiếu là tên lúc lập, ưu tiên hơn biểu phí hiện hành.
  const readable = (value?: string) => {
    const text = value?.trim();
    return text && text !== code && !/^[A-Z][A-Z0-9_]*$/.test(text) ? text : undefined;
  };
  return readable(name) ?? readable(catalog.find(row => row.code === code)?.name) ?? 'Khoản khác';
}
