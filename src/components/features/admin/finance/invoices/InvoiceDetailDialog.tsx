import { FinanceRejectionDetails } from '../FinanceRejectionDetails';
import { useRef } from 'react';
import { Camera, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/FormDialog';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { getListInvoicesQueryKey, useGetInvoice, useInvoiceFileUrl, useUploadInvoiceFile } from '@/api/endpoints/finance/finance';
import type { InvoiceView } from '@/api/models';
import { DetailRow } from '@/components/features/admin/common';
import { fmtDate, fmtMoney, PAYMENT_METHODS } from '@/components/features/admin/format';
import { validateAndPrepareDocumentFile } from '@/components/features/admin/upload';
import { INVOICE_KINDS, PAYERS, approvalBadge, tierBadge } from '@/components/features/admin/finance/invoices/invoice-meta';
import { detailsOf } from '@/components/features/admin/finance/billing-shared';
import { HistoryDisclosure } from '@/components/features/admin/operations/audit/HistoryDisclosure';

const APPROVAL_ROLE_LABELS: Readonly<Record<string, string>> = {
  OWNER: 'Chủ sở hữu',
  DIRECTOR: 'Giám đốc trung tâm',
  BOARD_CHAIRMAN: 'Chủ tịch Hội đồng trường',
  COMPANY_DIRECTOR: 'Giám đốc công ty',
  PRINCIPAL: 'Hiệu trưởng',
  VICE_PRINCIPAL: 'Phó Hiệu trưởng phụ trách đào tạo lái xe',
};

export function InvoiceDetailDialog({
  invoice: selected,
  onClose,
}: {
  invoice: InvoiceView | null;
  onClose: () => void;
}) {
  const detail = useGetInvoice(selected?.id ?? '', { query: { enabled: !!selected?.id } });
  const invoice = detail.data?.data;
  const d = invoice ? detailsOf(invoice) : {};
  const payments = (d.payments ?? []) as { amount?: number; paid_at?: string; payment_method?: string; reference?: string; paid_by?: string; note?: string }[];
  // A03 §8 — vết duyệt hai tầng (actor/tier/action/at).
  const approvals = (d.approvals ?? []) as { actor_id?: string; role?: string; tier?: string; action?: string; at?: string }[];
  const fileKey = d.file_key ? String(d.file_key) : '';
  const fileUrl = useInvoiceFileUrl(invoice?.id ?? '', { query: { enabled: !!invoice?.id && !!fileKey } });
  const upload = useUploadInvoiceFile();
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const canWrite = hasPermission(useAuthStore((s) => s.permissions), 'finance:write');
  const onPickFile = async (f: File | null) => {
    if (!f || !invoice?.id) return;
    const result = await validateAndPrepareDocumentFile(f);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    try {
      await upload.mutateAsync({ id: invoice.id, data: { file: result.file } });
      toast.success('Đã tải chứng từ');
      void queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
      void detail.refetch();
      void fileUrl.refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };
  return (
    <FormDialog
      open={!!selected}
      onOpenChange={(o) => !o && onClose()}
      pending={upload.isPending}
      title={`Hóa đơn ${d.invoice_no ?? ''} — ${invoice?.plate_number ?? ''}`}
      className="max-w-3xl"
    >
      {detail.isPending && <p role="status" className="text-sm">Đang tải hóa đơn...</p>}
      {detail.isError && <p role="alert" className="text-sm text-destructive">{getErrorMessage(detail.error)}</p>}
      {invoice && !detail.isError && (
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-x-4">
            <DetailRow label="Loại">{INVOICE_KINDS[String(d.kind ?? '')] ?? '—'}</DetailRow>
            <DetailRow label="Trạng thái duyệt">
              <span className="flex flex-wrap items-center gap-1">
                {approvalBadge(invoice.approval_status)}
                {tierBadge(invoice)}
              </span>
            </DetailRow>
            <DetailRow label="Nhà cung cấp">{String(d.supplier ?? '—')}</DetailRow>
            <DetailRow label="Ngày hóa đơn">{fmtDate(String(d.invoice_date ?? ''))}</DetailRow>
            <DetailRow label="Người chi">{PAYERS[String(d.payer ?? '')] ?? '—'}</DetailRow>
            <DetailRow label="Phương thức">
              {PAYMENT_METHODS[invoice.payment_method ?? ''] ?? '—'}
            </DetailRow>
            {d.liters != null && <DetailRow label="Số lít">{String(d.liters)}</DetailRow>}
            {d.tax_amount != null && (
              <DetailRow label="Thuế">{fmtMoney(d.tax_amount as number)}</DetailRow>
            )}
            <DetailRow label="Số tiền">{fmtMoney(invoice.amount)}</DetailRow>
            <DetailRow label="Đã thực chi">{fmtMoney(invoice.paid_amount)}</DetailRow>
            <DetailRow label="Còn phải chi">
              <span className={(invoice.outstanding ?? 0) > 0 ? 'font-semibold text-warning' : ''}>
                {fmtMoney(invoice.outstanding)}
              </span>
            </DetailRow>
            {invoice.approval_status === 'REJECTED' && (
              <div className="col-span-2"><FinanceRejectionDetails transaction={invoice} /></div>
            )}
            <DetailRow label="Chứng từ">
              {fileKey ? (
                fileUrl.data?.data?.url ? (
                  <a
                    className="text-primary underline"
                    href={fileUrl.data.data.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Xem file đính kèm
                  </a>
                ) : (
                  'Đã đính kèm'
                )
              ) : (
                <span className="ops-badge">Thiếu ảnh/file hóa đơn</span>
              )}
            </DetailRow>
          </div>
          {canWrite && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => {
                  void onPickFile(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  void onPickFile(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
              <Button variant="outline" onClick={() => fileRef.current?.click()}>
                <Upload size={14} /> {fileKey ? 'Thay chứng từ' : 'Tải ảnh/tệp'}
              </Button>
              <Button variant="outline" onClick={() => cameraRef.current?.click()}>
                <Camera size={14} /> Chụp trực tiếp
              </Button>
            </div>
          )}
          {!!approvals.length && (
            <div>
              <p className="mb-1 font-medium">Vết phê duyệt (hai tầng)</p>
              <div className="ops-mini-table">
                <table>
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-1">Thời điểm</th>
                    <th className="p-1">Tầng</th>
                    <th className="p-1">Vai trò</th>
                    <th className="p-1">Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {approvals.map((a, i) => (
                    <tr key={i} className="border-b last:border-none">
                      <td className="p-1">{fmtDate(a.at)}</td>
                      <td className="p-1">
                        {a.tier === 'BOARD_CHAIRMAN' ? 'Cấp duyệt cũ' : APPROVAL_ROLE_LABELS[a.tier ?? ''] ?? '—'}
                      </td>
                      <td className="p-1">{APPROVAL_ROLE_LABELS[a.role ?? ''] ?? '—'}</td>
                      <td className="p-1">
                        {a.action === 'APPROVED' ? 'Đã duyệt' : 'Đã từ chối'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                </table>
              </div>
            </div>
          )}
          <div>
            <p className="mb-1 font-medium">Lịch sử thực chi</p>
            {payments.length ? (
              <div className="ops-mini-table">
                <table>
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-1">Ngày</th>
                    <th className="p-1 text-right">Số tiền</th>
                    <th className="p-1">Phương thức</th>
                    <th className="p-1">Tham chiếu</th>
                    <th className="p-1">Người chi</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p, i) => (
                    <tr key={i} className="border-b last:border-none">
                      <td className="p-1">{fmtDate(p.paid_at)}</td>
                      <td className="p-1 text-right">{fmtMoney(p.amount)}</td>
                      <td className="p-1">{PAYMENT_METHODS[p.payment_method ?? ''] ?? '—'}</td>
                      <td className="p-1">{p.reference ?? '—'}</td>
                      <td className="p-1">{p.paid_by ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Chưa ghi thực chi — duyệt không đồng nghĩa đã trả tiền.
              </p>
            )}
          </div>
          <HistoryDisclosure entityType="financial_transactions" entityId={invoice.id} version={invoice.version} />
        </div>
      )}
    </FormDialog>
  );
}
