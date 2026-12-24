import type { SubmissionListResponseTotals } from '@/api/models';
import { fmtMoney } from '@/components/features/admin/format';

export function SubmissionTotals({ totals }: { totals?: SubmissionListResponseTotals }) {
  return <>
      <dl className="mb-3 grid grid-cols-4 gap-3">
        {[
          ['Số phiếu', totals?.count?.toLocaleString('vi-VN')],
          ['Tổng phải nộp', totals?.amount == null ? undefined : fmtMoney(totals.amount)],
          ['Đã nhận', totals?.paid_amount == null ? undefined : fmtMoney(totals.paid_amount)],
          ['Còn phải thu', totals?.outstanding == null ? undefined : fmtMoney(totals.outstanding)],
        ].map(([label, value]) => <div className="rounded-md border p-3" key={label}><dt>{label}</dt><dd className="text-lg font-semibold">{value ?? 'Chưa có dữ liệu'}</dd></div>)}
      </dl>
      {totals && totals.outside_account_count > 0 && <p role="alert" className="mb-3 rounded-md bg-warning-soft p-3 text-sm">{totals.outside_account_count} phiếu có tiền chuyển vào tài khoản không phải của trung tâm. Đề nghị nhà đầu tư chuyển vào tài khoản trung tâm để đối chiếu.</p>}
  </>;
}
