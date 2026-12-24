import { SubmissionTotals } from './SubmissionTotals';
import { SubmissionPaymentDialog } from './SubmissionPaymentDialog';
import { useState } from 'react';
import { Download, Eye, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Input, Select } from '@/components/shared/Field';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { hasPermission } from '@/auth/permissions';
import { useServerList } from '@/hooks/use-server-list';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { exportSubmissions, getListSubmissionsQueryKey, uploadSubmissionProof, useCancelSubmission, usePaySubmission, useRefundSubmission, useListSubmissions } from '@/api/endpoints/finance/finance';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import type { SubmissionView } from '@/api/models';
import { fmtDateTime, fmtMoney } from '@/components/features/admin/format';
import { downloadCsv } from '@/components/features/admin/download';
import { panel, detailsOf } from '@/components/features/admin/finance/billing-shared';
import { SUBMISSION_STATUS, submissionBadge, type SubmissionExt } from '@/components/features/admin/finance/submissions/submission-meta';
import { PaymentFormDialog } from '@/components/features/admin/finance/payments/PaymentFormDialog';
import { recordWithProof } from '@/components/features/admin/finance/payments/payment-proof';
import { SubmissionCreateDialog } from '@/components/features/admin/finance/submissions/SubmissionCreateDialog';
import { SubmissionDetailDialog } from '@/components/features/admin/finance/submissions/SubmissionDetailDialog';

export function SubmissionsPage() {
  const list = useServerList<{ status?: string; investor_id?: string; from?: string; to?: string }>({
    perPage: 10,
    sort: 'created_at',
    order: 'desc',
  });
  const perms = useAuthStore((s) => s.permissions);
  const query = useListSubmissions(list.params);
  const investors = useListInvestors(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'investor:read') } },
  );
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<SubmissionView | null>(null);
  const [paying, setPaying] = useState<SubmissionView | null>(null);
  const [refunding, setRefunding] = useState<SubmissionExt | null>(null);
  const [cancelling, setCancelling] = useState<SubmissionView | null>(null);
  const pay = usePaySubmission();
  const refund = useRefundSubmission();
  const cancel = useCancelSubmission();
  const canWrite = hasPermission(useAuthStore((s) => s.permissions), 'finance:write');
  const canExport = hasPermission(useAuthStore((s) => s.permissions), 'data:export');

  const totals = query.isError ? undefined : query.data?.totals;

  const columns: ServerColumn<SubmissionView>[] = [
    { id: 'submission_no', header: 'Số phiếu', cell: r => <strong>{r.submission_no || '—'}</strong> },
    {
      id: 'created',
      header: 'Ngày lập',
      sortKey: 'created_at',
      cell: (r) => fmtDateTime(r.created_at),
    },
    {
      id: 'investor',
      header: 'Nhà đầu tư',
      cell: (r) => `${r.investor_code ?? ''} ${r.investor_name ?? ''}`.trim() || '—',
    },
    {
      id: 'course',
      header: 'Khóa / số hồ sơ',
      cell: (r) => {
        const d = detailsOf(r);
        return `${d.course_code ?? '—'} · ${(d.enrollment_ids ?? []).length} hồ sơ`;
      },
    },
    { id: 'amount', header: 'Phải thu', sortKey: 'amount', cell: (r) => fmtMoney(r.amount) },
    { id: 'paid', header: 'Đã thu', cell: (r) => fmtMoney(r.paid_amount) },
    {
      id: 'debt',
      header: 'Còn nợ / Thu dư',
      cell: (r) => {
        const over = (r as SubmissionExt).overpaid_amount ?? 0;
        return (
          <div>
            <span className={(r.outstanding ?? 0) > 0 ? 'font-medium text-warning' : ''}>
              {fmtMoney(r.outstanding)}
            </span>
            {over > 0 && (
              <div className="text-xs font-medium text-sky-700">Thu dư: {fmtMoney(over)}</div>
            )}
          </div>
        );
      },
    },
    { id: 'status', header: 'Trạng thái', cell: (r) => <div>{submissionBadge(r.approval_status)}{r.has_outside_account && <span className="block text-xs text-destructive">Ngoài tài khoản TT</span>}</div> },
    {
      id: 'actions',
      header: 'Thao tác',
      cell: (r) => {
        const over = (r as SubmissionExt).overpaid_amount ?? 0;
        return (
          <div className="flex flex-wrap gap-1">
            <Button variant="outline" size="sm" onClick={() => setDetail(r)}>
              <Eye size={14} /> Chi tiết
            </Button>
            {canWrite && r.approval_status !== 'CANCELLED' && (r.outstanding ?? 0) > 0 && (
              <Button variant="outline" size="sm" onClick={() => setPaying(r)}>
                Ghi thu
              </Button>
            )}
            {canWrite && r.approval_status !== 'CANCELLED' && over > 0 && (
              <Button variant="outline" size="sm" onClick={() => setRefunding(r as SubmissionExt)}>
                Hoàn dư
              </Button>
            )}
            {canWrite && r.approval_status !== 'CANCELLED' && (
              <Button variant="outline" size="sm" onClick={() => setCancelling(r)}>
                Huỷ
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Phiếu nộp hồ sơ nhà đầu tư</h2>
          <p className="text-xs text-muted-foreground">
            Phân biệt phải thu / thực thu / công nợ — một phiếu có thể thanh toán nhiều lần.
          </p>
        </div>
        <div className="flex gap-2">
          {canExport && (
            <Button
              variant="outline"

              onClick={async () => {
                try {
                  const csv = await exportSubmissions({
                    status: list.filters.status,
                    from: list.filters.from,
                    to: list.filters.to,
                  });
                  downloadCsv(csv, 'phieu-nop-ho-so.csv');
                } catch (err) {
                  toast.error(getErrorMessage(err));
                }
              }}
            >
              <Download size={14} /> CSV
            </Button>
          )}
          <Can permission="finance:write">
            <Button onClick={() => setCreating(true)}>
              <Plus size={14} /> Lập phiếu
            </Button>
          </Can>
        </div>
      </div>
      <SubmissionTotals totals={totals} />
      <ServerTable
        data={query.data?.data ?? []}
        meta={query.data?.meta}
        columns={columns}
        rowKey={(r) => r.id ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo số phiếu, mã nhà đầu tư, khóa…"
        toolbar={
          <>
            <Select
              value={list.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || undefined)}
            >
              <option value="">Mọi trạng thái</option>
              {Object.entries(SUBMISSION_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.investor_id ?? ''}
              onChange={(e) => list.setFilter('investor_id', e.target.value || undefined)}
            >
              <option value="">Mọi nhà đầu tư</option>
              {(investors.data?.data ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.code}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              className="w-36"
              value={list.filters.from ?? ''}
              onChange={(e) => list.setFilter('from', e.target.value || undefined)}
            />
            <Input
              type="date"
              className="w-36"
              value={list.filters.to ?? ''}
              onChange={(e) => list.setFilter('to', e.target.value || undefined)}
            />
          </>
        }
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
      />
      {creating && <SubmissionCreateDialog onClose={() => setCreating(false)} />}
      {detail && (
        <SubmissionDetailDialog
          submission={detail}
          onClose={() => setDetail(null)}
          onPay={(s) => {
            setDetail(null);
            setPaying(s);
          }}
          onRefund={(s) => {
            setDetail(null);
            setRefunding(s);
          }}
        />
      )}
      {paying && (
        <SubmissionPaymentDialog
          open={!!paying}
          onClose={() => setPaying(null)}
          title={`Ghi nhận thanh toán — còn nợ ${fmtMoney(paying?.outstanding)}`}
          hint="Ghi nhiều lần tới hết số phải thu; tích chọn 'Cho phép thu vượt' nếu NĐT chuyển dư."
          showAllowOverpay

          defaultAmount={paying.outstanding && paying.outstanding > 0 ? paying.outstanding : undefined}
          onSubmit={async (v, proof) => {
            if (!paying?.id) return;
            const id = paying.id;
            // Hai bước: tải chứng từ lấy file_key → đính vào entry.
            // Tải lỗi thì ném ra, KHÔNG ghi nhận tiền.
            await recordWithProof(
              proof,
              async (file) => (await uploadSubmissionProof(id, { file })).data?.file_key,
              async (proofKey) => {
                await pay.mutateAsync({ id, data: { ...v, proof_key: proofKey } });
              },
            );
            toast.success('Đã ghi nhận thanh toán');
            void queryClient.invalidateQueries({ queryKey: getListSubmissionsQueryKey() });
          }}
        />
      )}
      {refunding && (
        <PaymentFormDialog
          open={!!refunding}
          onClose={() => setRefunding(null)}
          title={`Hoàn tiền thu dư — tối đa ${fmtMoney(refunding.overpaid_amount)}`}
          hint="Ghi nhận phiếu chi hoàn lại khoản thu dư trên phiếu nộp hồ sơ."
          showProof
          defaultAmount={refunding.overpaid_amount}
          onSubmit={async (v, proof) => {
            if (!refunding.id) return;
            const id = refunding.id;
            // Hoàn tiền cũng giữ ảnh chứng từ; upload lỗi thì không ghi.
            await recordWithProof(
              proof,
              async (file) => (await uploadSubmissionProof(id, { file })).data?.file_key,
              async (proofKey) => {
                await refund.mutateAsync({ id, data: { ...v, proof_key: proofKey } });
              },
            );
            toast.success('Đã hoàn tiền thu dư');
            void queryClient.invalidateQueries({ queryKey: getListSubmissionsQueryKey() });
          }}
        />
      )}
      <ConfirmDialog
        confirmLabel="Hủy phiếu"
        tone="destructive"
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        title="Huỷ phiếu nộp hồ sơ?"
        description={`Phiếu ${cancelling?.investor_code ?? ''} — ${fmtMoney(cancelling?.amount)} sẽ bị huỷ; lịch sử thanh toán giữ nguyên.`}
        pending={cancel.isPending}
        onConfirm={async () => {
          if (!cancelling?.id) return;
          try {
            await cancel.mutateAsync({ id: cancelling.id });
            toast.success('Đã huỷ phiếu');
            void queryClient.invalidateQueries({ queryKey: getListSubmissionsQueryKey() });
          } catch (err) {
            toast.error(getErrorMessage(err));
          }
          setCancelling(null);
        }}
      />
    </div>
  );
}

// ============================ Hóa đơn phương tiện ============================
