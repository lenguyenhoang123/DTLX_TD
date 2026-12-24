import type { ApprovalPreview200Data } from '@/api/models';
import { fmtMoney } from '@/components/features/admin/format';

type Preview = Pick<NonNullable<ApprovalPreview200Data>, 'tiers' | 'accountant_limit' | 'configured'>;

/** Khoản chi kế toán lập phải chờ duyệt từ đâu; chưa có dữ liệu thì để trống. */
export function pendingRuleText(preview?: Preview | null): string {
  if (!preview?.configured) return '';
  return preview.accountant_limit == null
    ? 'Mọi khoản chi do kế toán lập phải được duyệt trước khi chi.'
    : `Khoản chi trên ${fmtMoney(preview.accountant_limit)} do kế toán lập phải được duyệt trước khi chi.`;
}

/** Ai duyệt đến mức nào. Hạn mức là số tiền tối đa cấp đó được duyệt. */
export function approverRuleText(preview?: Preview | null): string {
  if (!preview?.configured) return '';
  const director = preview.tiers.find((tier) => tier.role === 'DIRECTOR')?.limit;
  const top = preview.tiers.some((tier) => tier.role === 'PRINCIPAL') ? 'Hiệu trưởng (chủ tài khoản)' : 'Chủ sở hữu';
  return director == null
    ? `Khoản chi chờ duyệt do ${top} duyệt.`
    : `Đến ${fmtMoney(director)} do Giám đốc Trung tâm duyệt, trên mức đó do ${top} duyệt.`;
}
