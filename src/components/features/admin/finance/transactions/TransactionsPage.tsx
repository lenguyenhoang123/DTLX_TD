import { useState } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/shared/Field';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { FormDialog } from '@/components/shared/FormDialog';
import { FinanceRejectionDialog } from '../FinanceRejectionDialog';
import { FinanceRejectionDetails } from '../FinanceRejectionDetails';
import { Loading } from '@/components/shared/Feedback';
import { useServerList } from '@/hooks/use-server-list';
import { useDeepLinkParam } from '@/hooks/use-deep-link';
import {
  hasPermission,
  isAggregateOnlyRole,
  isEntityScopedRole,
} from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { exportTransactions, getGetTransactionQueryKey, useConfirmYardRemittance, useListTransactions, useGetTransaction, useRejectYardRemittance } from '@/api/endpoints/finance/finance';
import type { ExportTransactionsDirection, FinancialTransaction } from '@/api/models';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { fmtDateTime, fmtMoney, PAYMENT_METHODS } from '@/components/features/admin/format';
import { downloadCsv } from '@/components/features/admin/download';
import { panel } from '@/components/features/admin/finance/finance-panel';
import { HistoryDisclosure } from '@/components/features/admin/operations/audit/HistoryDisclosure';

const TX_APPROVAL_STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  APPROVED: { label: 'Đã duyệt', tone: 'good' },
  PAID: { label: 'Đã thanh toán', tone: 'good' },
  PENDING: { label: 'Chờ duyệt', tone: 'warn' },
  REJECTED: { label: 'Không duyệt', tone: 'bad' },
  CANCELLED: { label: 'Đã huỷ', tone: 'muted' },
};

const TX_REF_TYPES: Record<string, string> = {
  vehicle: 'Phương tiện',
  investor: 'Nhà đầu tư',
  exam_candidate: 'Thí sinh sát hạch',
  schedule_participant: 'Học viên tập sân',
  submission: 'Phiếu nộp hồ sơ',
  invoice: 'Hóa đơn phương tiện',
};

const TX_TYPES: Record<string, string> = {
  SUBMISSION: 'Phiếu nộp hồ sơ',
  EXAM_FEE: 'Lệ phí sát hạch',
  GRADUATION_FEE: 'Lệ phí xét TN',
  EXAM_FEE_REMIT: 'Nộp lệ phí cơ quan',
  VEHICLE_INVOICE: 'Hóa đơn xe',
  PRACTICE_FEE: 'Phí tập sân',
  EXPENSE: 'Chi vận hành',
  OTHER_INCOME: 'Thu hoạt động khác',
  SALARY: 'Lương & BHXH',
};

export function TransactionsPage() {
  const list = useServerList<{
    tx_type?: string;
    direction?: string;
    payment_method?: string;
    status?: string;
    from?: string;
    to?: string;
  }>({ perPage: 15, sort: 'created_at', order: 'desc' });
  const query = useListTransactions(list.params);
  const canExport = hasPermission(useAuthStore((s) => s.permissions), 'data:export');
  // A03 §13 — kế toán xác nhận khoản GV khai báo nộp tập sân
  // (PRACTICE_FEE approval_status=PENDING → thực thu). GV khai
  // báo KHÔNG phải bằng chứng thực nhận.
  const perms = useAuthStore((s) => s.permissions);
  const actorRole = useAuthStore((s) => s.user?.role);
  const canConfirm = hasPermission(perms, 'finance:write') &&
    !isEntityScopedRole(actorRole) && !isAggregateOnlyRole(actorRole);
  const confirmRemit = useConfirmYardRemittance();
  const rejectRemit = useRejectYardRemittance();
  const [rejecting, setRejecting] = useState<FinancialTransaction | null>(null);
  const [viewingId, setViewingId] = useState('');
  useDeepLinkParam('transaction', setViewingId);
  const txDetail = useGetTransaction(viewingId, { query: { enabled: !!viewingId } });
  const tx = txDetail.data?.data;
  const invalidate = () => {
    void query.refetch();
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/practice-yard/summary'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/alerts'] });
  };
  const onConfirm = async (r: FinancialTransaction) => {
    if (!r.id) return;
    try {
      await confirmRemit.mutateAsync({ id: r.id });
      toast.success('Đã xác nhận trung tâm thực nhận khoản nộp');
      invalidate();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };
  const isPendingRemit = (r: FinancialTransaction) =>
    r.tx_type === 'PRACTICE_FEE' && r.approval_status === 'PENDING';

  const columns: ServerColumn<FinancialTransaction>[] = [
    {
      id: 'created',
      header: 'Thời điểm',
      sortKey: 'created_at',
      cell: (r) => fmtDateTime(r.created_at),
    },
    {
      id: 'type',
      header: 'Loại',
      cell: (r) => TX_TYPES[r.tx_type ?? ''] ?? r.tx_type ?? '—',
    },
    {
      id: 'dir',
      header: 'Chiều',
      cell: (r) =>
        r.direction === 'IN' ? (
          <StatusBadge label="Thu" tone="good" />
        ) : (
          <StatusBadge label="Chi" tone="warn" />
        ),
    },
    {
      id: 'amount',
      header: 'Số tiền',
      sortKey: 'amount',
      cell: (r) => <span className="whitespace-nowrap font-medium">{fmtMoney(r.amount)}</span>,
    },
    {
      id: 'method',
      header: 'Phương thức',
      cell: (r) => PAYMENT_METHODS[r.payment_method ?? ''] ?? r.payment_method ?? '—',
    },
    { id: 'by', header: 'Người nộp/chi', cell: (r) => r.paid_by ?? '—' },
    {
      id: 'approval',
      header: 'Trạng thái',
      cell: (r) => {
        if (!r.approval_status) return '—';
        const st = TX_APPROVAL_STATUS[r.approval_status] ?? {
          label: r.approval_status,
          tone: 'muted' as const,
        };
        return <StatusBadge label={st.label} tone={st.tone} />;
      },
    },
    {
      id: 'ref',
      header: 'Nguồn tham chiếu',
      cell: (r) => {
        const key = `${r.ref_type ?? ''}`.toLowerCase();
        return <span className="whitespace-nowrap">{TX_REF_TYPES[key] ?? (key || '—')}</span>;
      },
    },
    { id: 'actions', header: 'Thao tác', cell: (r) => <Button variant="outline" size="sm" disabled={!r.id} onClick={() => setViewingId(r.id ?? '')}>Xem chi tiết</Button> },
    ...(canConfirm
      ? [
          {
            id: 'act',
            header: 'Xác nhận nộp',
            cell: (r: FinancialTransaction) =>
              isPendingRemit(r) ? (
                <div className="flex gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={confirmRemit.isPending}
                    onClick={() => void onConfirm(r)}
                  >
                    Xác nhận thực nhận
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setRejecting(r);
                    }}
                  >
                    Không duyệt
                  </Button>
                </div>
              ) : null,
          } satisfies ServerColumn<FinancialTransaction>,
        ]
      : []),
  ];

  return (
    <div className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Sổ cái giao dịch</h2>
          <p className="text-xs text-muted-foreground">
            Tổng hợp toàn bộ khoản thu, chi chính thức phát sinh từ các phân hệ.
          </p>
        </div>
        {canExport && (
          <Button
            variant="outline"

            onClick={async () => {
              try {
                const csv = await exportTransactions({
                  tx_type: list.filters.tx_type,
                  direction: list.filters.direction as ExportTransactionsDirection,
                  from: list.filters.from,
                  to: list.filters.to,
                });
                downloadCsv(csv, 'so-cai-giao-dich.csv');
              } catch (err) {
                toast.error(getErrorMessage(err));
              }
            }}
          >
            <Download size={14} /> CSV
          </Button>
        )}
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
        toolbar={
          <>
            <Select
              value={list.filters.tx_type ?? ''}
              onChange={(e) => list.setFilter('tx_type', e.target.value || undefined)}
            >
              <option value="">Mọi loại</option>
              {Object.entries(TX_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.direction ?? ''}
              onChange={(e) => list.setFilter('direction', e.target.value || undefined)}
            >
              <option value="">Thu + chi</option>
              <option value="IN">Khoản thu</option>
              <option value="OUT">Khoản chi</option>
            </Select>
            <Select
              value={list.filters.payment_method ?? ''}
              onChange={(e) => list.setFilter('payment_method', e.target.value || undefined)}
            >
              <option value="">Mọi phương thức</option>
              {Object.entries(PAYMENT_METHODS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || undefined)}
            >
              <option value="">Mọi trạng thái duyệt</option>
              <option value="PENDING">Chờ xác nhận/duyệt</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="REJECTED">Đã từ chối</option>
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
      <FormDialog open={!!viewingId} onOpenChange={(o) => !o && setViewingId('')} title="Chi tiết giao dịch">
        {txDetail.isPending ? <Loading label="Đang tải giao dịch..." /> : txDetail.isError || !tx ? (
          <p role="alert" className="text-sm text-destructive">{getErrorMessage(txDetail.error ?? new Error('Không có dữ liệu giao dịch.'))}</p>
        ) : <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <DetailRow label="Loại">{TX_TYPES[tx.tx_type ?? ''] ?? tx.tx_type}</DetailRow>
          <DetailRow label="Chiều">{tx.direction === 'IN' ? 'Thu' : 'Chi'}</DetailRow>
          <DetailRow label="Số tiền">{fmtMoney(tx.amount)}</DetailRow>
          <DetailRow label="Phương thức">{PAYMENT_METHODS[tx.payment_method ?? ''] ?? tx.payment_method ?? '—'}</DetailRow>
          <DetailRow label="Người nộp/chi">{tx.paid_by ?? '—'}</DetailRow>
          <DetailRow label="Trạng thái duyệt">{TX_APPROVAL_STATUS[tx.approval_status ?? '']?.label ?? tx.approval_status ?? '—'}</DetailRow>
          <DetailRow label="Nguồn phát sinh">{tx.ref_type ?? '—'}</DetailRow>
          <DetailRow label="Thời điểm">{fmtDateTime(tx.created_at)}</DetailRow>
          {tx.approval_status === 'REJECTED' && (
            <div className="sm:col-span-2"><FinanceRejectionDetails transaction={tx} /></div>
          )}
          <div className="sm:col-span-2">
            <HistoryDisclosure entityType="financial_transactions" entityId={tx.id} />
          </div>
        </div>}
      </FormDialog>
      {rejecting?.id && (
        <FinanceRejectionDialog
          title="Không duyệt khoản khai báo nộp"
          description="Giáo viên phải khai báo lại khoản nộp này."
          pending={rejectRemit.isPending}
          onClose={() => setRejecting(null)}
          onReject={async (reason) => {
            await rejectRemit.mutateAsync({ id: rejecting.id!, data: { reason } });
            toast.success('Đã ghi nhận không duyệt khoản khai báo nộp');
            setRejecting(null);
            void queryClient.invalidateQueries({ queryKey: getGetTransactionQueryKey(rejecting.id) });
            invalidate();
          }}
        />
      )}
    </div>
  );
}

// ============================ Đối soát tài chính ============================
