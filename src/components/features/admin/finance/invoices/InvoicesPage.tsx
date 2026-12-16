import { useState } from 'react';
import { Download, Eye, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { hasPermission } from '@/auth/permissions';
import { useServerList } from '@/hooks/use-server-list';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { exportInvoices, getListInvoicesQueryKey, useApproveInvoice, useRejectInvoice, usePayInvoice, useListInvoices } from '@/api/endpoints/finance/finance';
import { useListVehicles } from '@/api/endpoints/vehicles/vehicles';
import type { InvoiceView } from '@/api/models';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { downloadCsv } from '@/components/features/admin/download';
import { panel, detailsOf } from '@/components/features/admin/finance/billing-shared';
import { INVOICE_KINDS, INVOICE_STATUS, TIER_APPROVE_LABEL, approvalBadge, tierBadge } from '@/components/features/admin/finance/invoices/invoice-meta';
import { PaymentFormDialog } from '@/components/features/admin/finance/payments/PaymentFormDialog';
import { InvoiceCreateDialog } from '@/components/features/admin/finance/invoices/InvoiceCreateDialog';
import { InvoiceDetailDialog } from '@/components/features/admin/finance/invoices/InvoiceDetailDialog';

export function InvoicesPage() {
  const list = useServerList<{ kind?: string; status?: string; vehicle_id?: string; from?: string; to?: string }>({
    perPage: 10,
    sort: 'created_at',
    order: 'desc',
  });
  const perms = useAuthStore((s) => s.permissions);
  const query = useListInvoices(list.params);
  const vehicles = useListVehicles(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'vehicle:read') } },
  );
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<InvoiceView | null>(null);
  const [paying, setPaying] = useState<InvoiceView | null>(null);
  const [rejecting, setRejecting] = useState<InvoiceView | null>(null);
  const [approving, setApproving] = useState<InvoiceView | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const approve = useApproveInvoice();
  const reject = useRejectInvoice();
  const pay = usePayInvoice();
  // CN-G03 §10 — can_approve/can_reject/can_pay đến từ BE response
  // (tầng thẩm quyền + SoD đã tính server-side); FE không tự suy
  // thẩm quyền từ role label.
  const canExport = hasPermission(perms, 'data:export');

  const columns: ServerColumn<InvoiceView>[] = [
    {
      id: 'date',
      header: 'Ngày HĐ',
      sortKey: 'created_at',
      cell: (r) => fmtDate(String(detailsOf(r).invoice_date ?? r.created_at ?? '')),
    },
    {
      id: 'no',
      header: 'Số HĐ / NCC',
      cell: (r) => {
        const d = detailsOf(r);
        return (
          <span>
            <b>{String(d.invoice_no ?? '—')}</b>
            <span className="block text-xs text-muted-foreground">
              {String(d.supplier ?? '')}
            </span>
          </span>
        );
      },
    },
    { id: 'vehicle', header: 'Xe', cell: (r) => r.plate_number ?? '—' },
    {
      id: 'kind',
      header: 'Loại',
      cell: (r) => INVOICE_KINDS[String(detailsOf(r).kind ?? '')] ?? '—',
    },
    {
      id: 'amount',
      header: 'Số tiền',
      sortKey: 'amount',
      cell: (r) => <span className="whitespace-nowrap font-medium">{fmtMoney(r.amount)}</span>,
    },
    {
      id: 'paid',
      header: 'Đã chi',
      cell: (r) => <span className="whitespace-nowrap">{fmtMoney(r.paid_amount)}</span>,
    },
    {
      id: 'left',
      header: 'Còn phải chi',
      cell: (r) => (
        <span
          className={`whitespace-nowrap ${(r.outstanding ?? 0) > 0 ? 'font-medium text-amber-700' : ''}`}
        >
          {fmtMoney(r.outstanding)}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Duyệt',
      cell: (r) => (
        <span className="flex flex-wrap items-center gap-1">
          {approvalBadge(r.approval_status)}
          {tierBadge(r)}
        </span>
      ),
    },
    {
      id: 'act',
      header: 'Thao tác',
      cell: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setDetail(r)}>
            <Eye size={14} /> Chi tiết
          </Button>
          {r.can_approve && (
            <Button
              variant="success"
              size="sm"
              disabled={approve.isPending || reject.isPending}
              onClick={() => setApproving(r)}
            >
              {TIER_APPROVE_LABEL[r.required_tier ?? ''] ?? 'Duyệt'}
            </Button>
          )}
          {r.can_reject && (
            <Button
              variant="destructive"
              size="sm"
              disabled={approve.isPending || reject.isPending}
              onClick={() => {
                setRejectReason('');
                setRejecting(r);
              }}
            >
              Từ chối
            </Button>
          )}
          {r.can_pay && (
            <Button variant="outline" onClick={() => setPaying(r)}>
              Thực chi
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Hóa đơn phương tiện</h2>
          <p className="text-xs text-muted-foreground">
            5 nhóm: xăng dầu · sửa chữa · bảo dưỡng · phụ tùng · rửa xe &amp; khác. Duyệt ≠ thực
            chi.
          </p>
        </div>
        <div className="flex gap-2">
          {canExport && (
            <Button
              variant="outline"

              onClick={async () => {
                try {
                  const csv = await exportInvoices({
                    kind: list.filters.kind,
                    status: list.filters.status,
                    vehicle_id: list.filters.vehicle_id,
                  });
                  downloadCsv(csv, 'hoa-don-phuong-tien.csv');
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
              <Plus size={14} /> Ghi hóa đơn
            </Button>
          </Can>
        </div>
      </div>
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
        searchPlaceholder="Tìm số HĐ, nhà cung cấp..."
        toolbar={
          <>
            <Select
              value={list.filters.kind ?? ''}
              onChange={(e) => list.setFilter('kind', e.target.value || undefined)}
            >
              <option value="">Mọi loại</option>
              {Object.entries(INVOICE_KINDS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || undefined)}
            >
              <option value="">Mọi trạng thái</option>
              {Object.entries(INVOICE_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.vehicle_id ?? ''}
              onChange={(e) => list.setFilter('vehicle_id', e.target.value || undefined)}
            >
              <option value="">Mọi xe</option>
              {(vehicles.data?.data ?? []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate_number}
                </option>
              ))}
            </Select>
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
      {creating && <InvoiceCreateDialog onClose={() => setCreating(false)} />}
      {detail && <InvoiceDetailDialog invoice={detail} onClose={() => setDetail(null)} />}
      <PaymentFormDialog
        open={!!paying}
        onClose={() => setPaying(null)}
        title={`Ghi thực chi — còn phải chi ${fmtMoney(paying?.outstanding)}`}
        hint="Chỉ hóa đơn ĐÃ DUYỆT mới được chi; chi nhiều lần tới hết số tiền hóa đơn."
        onSubmit={async (v) => {
          if (!paying?.id) return;
          await pay.mutateAsync({
            id: paying.id,
            data: v,
          });
          toast.success('Đã ghi thực chi');
          void queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        }}
      />
      <ConfirmDialog
        open={!!approving}
        onOpenChange={(o) => {
          if (!o) setApproving(null);
        }}
        title="Duyệt hóa đơn?"
        confirmLabel="Duyệt hóa đơn"
        tone="success"
        pending={approve.isPending}
        description={`Hóa đơn ${String(approving ? (detailsOf(approving).invoice_no ?? '—') : '—')} · Xe ${approving?.plate_number ?? '—'} · Số tiền ${fmtMoney(approving?.amount)}. Duyệt không đồng nghĩa đã thực chi.`}
        onConfirm={async () => {
          if (
            !approving?.id ||
            approve.isPending ||
            !approving?.can_approve ||
            approving.approval_status !== 'PENDING'
          )
            return;
          try {
            await approve.mutateAsync({ id: approving.id });
            toast.success('Đã duyệt hóa đơn');
            void queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
            setApproving(null);
          } catch (err) {
            toast.error(getErrorMessage(err));
          }
        }}
      />
      <FormDialog
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        pending={reject.isPending}
        title="Từ chối hóa đơn"
      >
        <Field label="Lý do từ chối">
          <Input
            value={rejectReason}
            maxLength={300}
            onChange={(e) => setRejectReason(e.target.value)}
          />
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" disabled={reject.isPending} onClick={() => setRejecting(null)}>
            Đóng
          </Button>
          <Button
            variant="destructive"
            loading={reject.isPending}
            onClick={async () => {
              if (!rejecting?.id) return;
              try {
                await reject.mutateAsync({
                  id: rejecting.id,
                  data: { reason: rejectReason || undefined },
                });
                toast.success('Đã từ chối hóa đơn');
                void queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
                setRejecting(null);
                setRejectReason('');
              } catch (err) {
                toast.error(getErrorMessage(err));
              }
            }}
          >
            Từ chối
          </Button>
        </div>
      </FormDialog>
    </div>
  );
}

// ============================ Tập sân ============================
