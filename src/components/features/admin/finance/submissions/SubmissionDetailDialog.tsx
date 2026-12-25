import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/FormDialog';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { submissionProofUrl, useGetSubmission } from '@/api/endpoints/finance/finance';
import type { SubmissionView } from '@/api/models';
import { DetailRow } from '@/components/features/admin/common';
import { fmtDate, fmtDateTime, fmtMoney, PAYMENT_METHODS } from '@/components/features/admin/format';
import { printPages } from '@/lib/print';
import { feeLabel, studentNames } from './submission-display';
import { useFeeCatalog } from './useFeeCatalog';
import { submissionBadge, type SubmissionExt } from '@/components/features/admin/finance/submissions/submission-meta';
import { detailsOf } from '@/components/features/admin/finance/billing-shared';
import { submissionReceiptHtml } from '@/components/features/admin/finance/submissions/submission-print';
import { HistoryDisclosure } from '@/components/features/admin/operations/audit/HistoryDisclosure';

export function SubmissionDetailDialog({
  submission,
  onClose,
  onPay,
  onRefund,
}: {
  submission: SubmissionView | null;
  onClose: () => void;
  onPay?: (s: SubmissionView) => void;
  onRefund?: (s: SubmissionExt) => void;
}) {
  const id = submission?.id;
  const q = useGetSubmission(id ?? '', { query: { enabled: !!id } });
  const view = q.data?.data as SubmissionExt | undefined;
  const d = view?.details ? detailsOf(view as { details?: Record<string, unknown> }) : {};
  const canWrite = hasPermission(useAuthStore((s) => s.permissions), 'finance:write');
  const catalog = useFeeCatalog(!!id);
  const names = view ? studentNames(view) : undefined;
  const count = names?.length ?? d.enrollment_ids?.length ?? 0;
  const fees = d.fee_items?.length ? d.fee_items : [{ fee_code: undefined, fee_name: 'Phí nộp hồ sơ', unit_amount: d.fee_per_student, quantity: count, total_amount: view?.amount }];
  const outstanding = view?.outstanding ?? 0;
  const overpaid = view?.overpaid_amount ?? 0;
  const refunded = view?.refunded_amount ?? 0;
  // Mở chứng từ qua URL ngắn hạn do máy chủ ký; key phải thuộc phiếu này.
  const openProof = async (key: string) => {
    if (!view?.id) return;
    try {
      const res = await submissionProofUrl(view.id, { key });
      const url = res.data?.url;
      if (!url) {
        toast.error('Không mở được chứng từ.');
        return;
      }
      window.open(url, '_blank', 'noopener');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };
  const proofCell = (key?: string) =>
    key ? (
      <button
        type="button"
        className="text-primary underline"
        onClick={() => void openProof(key)}
      >
        Xem chứng từ
      </button>
    ) : (
      '—'
    );
  return (
    <FormDialog
      open={!!submission}
      onOpenChange={(o) => !o && onClose()}
      title={`Phiếu nộp ${view?.submission_no ?? submission?.submission_no ?? ''} — ${view?.investor_name ?? ''}`}
      className="max-w-5xl"
    >
      {q.isPending && <p className="p-2 text-sm">Đang tải...</p>}
      {q.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(q.error)}
        </p>
      )}
      {view && !q.isError && (
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-x-4">
            <DetailRow label="Ngày lập">{fmtDateTime(view.created_at)}</DetailRow>
            <DetailRow label="Trạng thái">{submissionBadge(view.approval_status)}</DetailRow>
            <DetailRow label="Khóa học">{String(d.course_code ?? '—')}</DetailRow>
            <DetailRow label="Số hồ sơ">{count}</DetailRow>
            <DetailRow label="Tổng phải thu">{fmtMoney(view.amount)}</DetailRow>
            <DetailRow label="Đã thu ròng">{fmtMoney(view.paid_amount)}</DetailRow>
            <DetailRow label="Còn nợ">
              <span className={outstanding > 0 ? 'font-semibold text-warning' : ''}>
                {fmtMoney(outstanding)}
              </span>
            </DetailRow>
            {overpaid > 0 && (
              <DetailRow label="Thu dư (chờ hoàn)">
                <span className="font-semibold text-sky-700">{fmtMoney(overpaid)}</span>
              </DetailRow>
            )}
            {refunded > 0 && (
              <DetailRow label="Đã hoàn tiền dư">{fmtMoney(refunded)}</DetailRow>
            )}
            {d.fee_per_student != null && !d.fee_items?.length && (
              <DetailRow label="Đơn giá/hồ sơ">{fmtMoney(d.fee_per_student)}</DetailRow>
            )}
          </div>
          <div className="ops-mini-table">
            <table>
              <thead><tr><th>Khoản (mỗi học viên)</th><th className="!text-right">Đơn giá</th><th className="!text-right">× {count} học viên</th></tr></thead>
              <tbody>{fees.map((fee, i) => <tr key={i}>
                <td>{feeLabel(fee.fee_code, fee.fee_name, catalog)}{fee.quantity != null && fee.quantity !== count && <small> × {fee.quantity}</small>}</td>
                <td className="text-right">{fmtMoney(fee.unit_amount)}</td><td className="text-right">{fmtMoney(fee.total_amount)}</td>
              </tr>)}</tbody>
              <tfoot><tr><th colSpan={2}>Tổng phải nộp</th><td className="text-right font-bold">{fmtMoney(view.amount)}</td></tr></tfoot>
            </table>
          </div>
          {names && names.length > 0 && <p><strong>Học viên:</strong> {names.join(', ')}</p>}
          <p>Phải nộp {fmtMoney(view.amount)} · đã nhận {fmtMoney(view.paid_amount)} · chênh lệch {fmtMoney((view.paid_amount ?? 0) - (view.amount ?? 0))}</p>
          <div>
            <p className="mb-1 font-medium">Lịch sử thanh toán</p>
            {(d.payments ?? []).length ? (
              <div className="ops-mini-table">
                <table>
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-1">Ngày</th>
                    <th className="p-1 !text-right">Số tiền</th>
                    <th className="p-1">Phương thức</th>
                    <th className="p-1">Tài khoản nhận</th>
                    <th className="p-1">Tham chiếu</th>
                    <th className="p-1">Người nộp</th>
                    <th className="p-1">Chứng từ</th>
                  </tr>
                </thead>
                <tbody>
                  {(d.payments ?? []).map((p, i) => (
                    <tr key={i} className="border-b last:border-none">
                      <td className="p-1">{fmtDate(p.paid_at)}</td>
                      <td className="p-1 text-right">{fmtMoney(p.amount)}</td>
                      <td className="p-1">{PAYMENT_METHODS[p.payment_method ?? ''] ?? '—'}</td>
                      <td className="p-1">{p.payment_method === 'CASH' ? '—' : p.center_account === true ? 'Tài khoản trung tâm' : p.center_account === false ? <span className="font-medium text-destructive">Không phải tài khoản trung tâm</span> : 'Chưa xác nhận'}</td>
                      <td className="p-1">{p.reference ?? '—'}</td>
                      <td className="p-1">{p.paid_by ?? '—'}</td>
                      <td className="p-1">{proofCell(p.proof_key)}</td>
                    </tr>
                  ))}
                </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Chưa ghi nhận khoản thanh toán nào.</p>
            )}
          </div>
          {(d.refunds ?? []).length > 0 && (
            <div>
              <p className="mb-1 font-medium">Lịch sử hoàn tiền thu dư</p>
              <div className="ops-mini-table">
                <table>
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-1">Ngày</th>
                    <th className="p-1 !text-right">Số tiền hoàn</th>
                    <th className="p-1">Phương thức</th>
                    <th className="p-1">Tham chiếu</th>
                    <th className="p-1">Người nhận</th>
                    <th className="p-1">Chứng từ</th>
                  </tr>
                </thead>
                <tbody>
                  {(d.refunds ?? []).map((p, i) => (
                    <tr key={i} className="border-b last:border-none">
                      <td className="p-1">{fmtDate(p.paid_at)}</td>
                      <td className="p-1 text-right text-rose-700">-{fmtMoney(p.amount)}</td>
                      <td className="p-1">{PAYMENT_METHODS[p.payment_method ?? ''] ?? '—'}</td>
                      <td className="p-1">{p.reference ?? '—'}</td>
                      <td className="p-1">{p.paid_by ?? '—'}</td>
                      <td className="p-1">{proofCell(p.proof_key)}</td>
                    </tr>
                  ))}
                </tbody>
                </table>
              </div>
            </div>
          )}
          <HistoryDisclosure
            entityType="financial_transactions"
            entityId={view.id}
            version={view.version}
          />
          <div className="flex justify-end gap-2">
            {/* ORM-064 — in phiếu nộp (bản in nội bộ; phôi phiếu thu
                chính thức chờ khách hàng cung cấp). */}
            <Button
              variant="outline"
              onClick={() => void printPages(submissionReceiptHtml(view, d, catalog))}
            >
              In phiếu
            </Button>
            {onRefund && canWrite && view.approval_status !== 'CANCELLED' && overpaid > 0 && (
              <Button variant="outline" onClick={() => onRefund(view)}>
                Hoàn tiền thu dư
              </Button>
            )}
            {onPay && canWrite && view.approval_status !== 'CANCELLED' && (
              <Button onClick={() => view && onPay(view as SubmissionView)}>
                {outstanding > 0 ? 'Ghi nhận thanh toán' : 'Ghi thu bổ sung'}
              </Button>
            )}
          </div>
        </div>
      )}
    </FormDialog>
  );
}

/** Bản in phiếu nộp hồ sơ — HTML nội bộ, không phải phôi phiếu thu. */
