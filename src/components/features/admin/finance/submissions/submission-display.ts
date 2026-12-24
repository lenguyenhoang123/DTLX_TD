import type { SubmissionView, PaymentRequest } from '@/api/models';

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
