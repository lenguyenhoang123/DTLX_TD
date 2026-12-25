import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { LedgerActions, LedgerEdit, LedgerProof } from './LedgerActions';
import { CATEGORY_GROUPS, TX_APPROVAL_STATUS, categoryLabel, groupLabel, groupTone, paymentLabel, paymentTone } from './ledger-meta';
import { ledgerCsv } from './ledger-export';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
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
import { exportTransactions, getGetTransactionQueryKey, useConfirmYardRemittance, useApprovalPreview, listTransactions, useListTransactions, useGetTransaction, useRejectYardRemittance } from '@/api/endpoints/finance/finance';
import type { ExportTransactionsDirection, FinancialTransaction, ListTransactionsParams, TransactionListRow } from '@/api/models';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { fmtDate, fmtDateTime, fmtMoney, PAYMENT_METHODS } from '@/components/features/admin/format';
import { downloadCsv } from '@/components/features/admin/download';
import { pendingRuleText } from '@/components/features/admin/finance/approval-rule';
import { panel } from '@/components/features/admin/finance/finance-panel';
import { HistoryDisclosure } from '@/components/features/admin/operations/audit/HistoryDisclosure';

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
  YARD_FEE_REMIT: 'Nộp phí tập sân cho nơi sát hạch',
  VEHICLE_INVOICE: 'Hóa đơn xe',
  PRACTICE_FEE: 'Phí tập sân',
  EXPENSE: 'Chi vận hành',
  OTHER_INCOME: 'Thu hoạt động khác',
  SALARY: 'Lương & BHXH',
};

const LEDGER_HEADERS = ['Ngày', 'Loại', 'Danh mục', 'Đối tượng', 'Ghi chú', 'Số tiền', 'Trạng thái', 'Chứng từ'];

export function TransactionsPage({ voucherPath, submissionPath }: { voucherPath?: string; submissionPath?: string }) {
  const currentYear = new Date().getFullYear();
  const recentYears = Array.from({ length: 6 }, (_, index) => currentYear - index);
  const list = useServerList<ListTransactionsParams>({ perPage: 10, sort: 'created_at', order: 'desc', filters: { year: currentYear } });
  const query = useListTransactions(list.params);
  const preview = useApprovalPreview({ amount: '1' }, { query: { retry: false } });
  const pendingRule = pendingRuleText(preview.data?.data);
  const totals = query.data?.totals;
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
  const [editing, setEditing] = useState<TransactionListRow | null>(null);
  useDeepLinkParam('transaction', setViewingId);
  const txDetail = useGetTransaction(viewingId, { query: { enabled: !!viewingId } });
  const tx = txDetail.data?.data;
  const detailRow = query.data?.data?.find((row) => row.id === viewingId);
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
  // Đủ chỗ cho các nút trên một hàng hay phải gộp Sửa vào hộp Chi tiết.
  const denseActions = (r: TransactionListRow) =>
    1 + (r.can_settle ? 1 : 0) + (r.can_edit ? 1 : 0) + (canConfirm && isPendingRemit(r) ? 2 : 0) +
      (!r.can_edit && r.edit_page ? 1 : 0) > 3;

  const columns: ServerColumn<TransactionListRow>[] = [
    { id: 'created', header: 'Ngày', sortKey: 'created_at', cell: (r) => fmtDate(r.created_at) },
    { id: 'type', header: 'Loại', cell: (r) => <StatusBadge label={groupLabel(r)} tone={groupTone(r)} /> },
    { id: 'category', header: 'Danh mục', cell: (r) => categoryLabel(r.category) },
    { id: 'counterparty', header: 'Đối tượng', cell: (r) => r.counterparty || '—' },
    { id: 'description', header: 'Ghi chú', cell: (r) => <span className="line-clamp-2 w-36" title={r.description}>{r.description || '—'}</span> },
    { id: 'amount', header: 'Số tiền', sortKey: 'amount', cell: (r) => <span className="block whitespace-nowrap text-right font-medium">{fmtMoney(r.amount)}</span> },
    { id: 'status', header: 'Trạng thái', cell: (r) => <StatusBadge label={paymentLabel(r)} tone={paymentTone(r)} /> },
    { id: 'proof', header: 'Chứng từ', cell: (r) => r.has_proof ? <LedgerProof row={r} /> : '—' },
    { id: 'ledger-actions', header: 'Thao tác', cell: (r) => <div className="flex w-44 flex-wrap items-center gap-1">
      <Button variant="outline" size="sm" className="px-2" disabled={!r.id} onClick={() => setViewingId(r.id ?? '')}>Chi tiết</Button>
      <LedgerActions row={r} onChanged={invalidate} hideEdit={denseActions(r)} />
      {canConfirm && isPendingRemit(r) && <>
        <Button variant="outline" size="sm" className="px-2" disabled={confirmRemit.isPending} onClick={() => void onConfirm(r)}>Xác nhận thực nhận</Button>
        <Button variant="outline" size="sm" className="px-2" onClick={() => setRejecting(r)}>Không duyệt</Button>
      </>}
    </div> },
  ];

  const copyRows = async () => {
    const result: TransactionListRow[] = [];
    let page = 1;
    let pages = 1;
    do {
      const response = await listTransactions({ ...list.params, page, per_page: 100 });
      result.push(...(response.data ?? []));
      pages = response.meta?.total_pages ?? 1;
      page += 1;
    } while (page <= pages);
    return result.map((r) => [fmtDate(r.created_at), groupLabel(r), categoryLabel(r.category), r.counterparty, r.description, fmtMoney(r.amount), paymentLabel(r), r.has_proof ? 'Có' : '—']);
  };
  const year = list.filters.year ?? currentYear;
  const month = list.filters.month;
  const monthText = String(month ?? 1).padStart(2, '0');
  const periodFrom = `${year}-${monthText}-01`;
  const periodTo = month ? `${year}-${monthText}-${new Date(year, month, 0).getDate()}` : `${year}-12-31`;
  const dateFrom = list.filters.from && list.filters.from > periodFrom ? list.filters.from : periodFrom;
  const dateTo = list.filters.to && list.filters.to < periodTo ? list.filters.to : periodTo;

  return (
    <div className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Sổ thu chi</h2>
          <p className="text-xs text-muted-foreground">
            Mọi khoản thu, chi.{pendingRule && ` ${pendingRule}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {submissionPath && <Button variant="outline" asChild><Link to={submissionPath}>Phiếu nộp hồ sơ</Link></Button>}
          {canConfirm && voucherPath && (
            <>
              <Button variant="outline" asChild><Link to={`${voucherPath}?new=IN`}>Thêm khoản thu</Link></Button>
              <Button asChild><Link to={`${voucherPath}?new=OUT`}>Thêm khoản chi</Link></Button>
            </>
          )}
          {canExport && <CopyTableButton label="Sao chép bảng" scope="filtered" headers={columns.slice(0, 8).map((c) => String(c.header))} rows={copyRows} />}
        {canExport && (
          <Button
            variant="outline"
            onClick={async () => {
              try {
                const csv = await ledgerCsv({
                  filters: list.filters,
                  search: list.search,
                  headers: LEDGER_HEADERS,
                  filteredRows: copyRows,
                  apiCsv: () => exportTransactions({
                    tx_type: list.filters.tx_type,
                    direction: list.filters.direction as ExportTransactionsDirection,
                    status: list.filters.status,
                    payment_method: list.filters.payment_method,
                    from: dateFrom,
                    to: dateTo,
                  }),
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
      </div>
      {totals && <p className="mb-3 text-sm">{query.data?.meta?.total ?? 0} khoản · Thu {fmtMoney(totals.revenue)} · Chi {fmtMoney(totals.expense)} · Chênh lệch {fmtMoney(totals.net)} · Thu hộ {fmtMoney(totals.pass_through_in)} · Nộp hộ {fmtMoney(totals.pass_through_out)}</p>}
      <div role="group" aria-label="Bộ lọc nhanh" className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <div data-filter="year" className="min-w-0">
          <Field label="Năm">
            <Select aria-label="Năm" value={year} onChange={(e) => list.setFilter('year', Number(e.target.value))}>
              {recentYears.map((value) => <option key={value} value={value}>{value}</option>)}
            </Select>
          </Field>
        </div>
        <div data-filter="month" className="min-w-0">
          <Field label="Tháng">
            <Select aria-label="Tháng" value={month ?? ''} onChange={(e) => list.setFilter('month', Number(e.target.value) || undefined)}>
              <option value="">Cả năm</option>{Array.from({length: 12}, (_, index) => index + 1).map((value) => <option key={value} value={value}>Tháng {value}</option>)}
            </Select>
          </Field>
        </div>
        <div data-filter="group" className="min-w-0">
          <Field label="Loại">
            <Select aria-label="Loại" value={list.filters.money_group ?? ''} onChange={(e) => list.setFilter('money_group', (e.target.value || undefined) as ListTransactionsParams['money_group'])}>
              <option value="">Tất cả</option><option value="REVENUE">Doanh thu</option><option value="EXPENSE">Chi phí</option><option value="PASS_THROUGH_IN">Thu hộ</option><option value="PASS_THROUGH_OUT">Nộp hộ</option>
            </Select>
          </Field>
        </div>
        <div data-filter="category" className="min-w-0">
          <Field label="Danh mục">
            <Select aria-label="Danh mục" value={list.filters.category ?? ''} onChange={(e) => list.setFilter('category', e.target.value || undefined)}>
              <option value="">Mọi danh mục</option>
              {CATEGORY_GROUPS.map((group) => <optgroup key={group.label} label={group.label}>
                {group.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </optgroup>)}
            </Select>
          </Field>
        </div>
        <div data-filter="payment" className="min-w-0">
          <Field label="Trạng thái thanh toán">
            <Select aria-label="Trạng thái thanh toán" value={list.filters.payment_status ?? ''} onChange={(e) => list.setFilter('payment_status', (e.target.value || undefined) as ListTransactionsParams['payment_status'])}>
              <option value="">Mọi trạng thái thanh toán</option><option value="PAID">Đã thu / chi</option><option value="PARTIAL">Thu / chi một phần</option><option value="UNPAID">Chưa thu / chi</option><option value="PENDING_APPROVAL">Chờ duyệt</option>
            </Select>
          </Field>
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
        searchPlaceholder="Ghi chú, đối tượng"
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        toolbar={
          <>
            <Select
              aria-label="Loại nghiệp vụ"
              value={list.filters.tx_type ?? ''}
              onChange={(e) => list.setFilter('tx_type', (e.target.value || undefined) as ListTransactionsParams['tx_type'])}
            >
              <option value="">Mọi loại</option>
              {Object.entries(TX_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Chiều"
              value={list.filters.direction ?? ''}
              onChange={(e) => list.setFilter('direction', (e.target.value || undefined) as ListTransactionsParams['direction'])}
            >
              <option value="">Thu + chi</option>
              <option value="IN">Khoản thu</option>
              <option value="OUT">Khoản chi</option>
            </Select>
            <Select
              aria-label="Phương thức"
              value={list.filters.payment_method ?? ''}
              onChange={(e) => list.setFilter('payment_method', (e.target.value || undefined) as ListTransactionsParams['payment_method'])}
            >
              <option value="">Mọi phương thức</option>
              {Object.entries(PAYMENT_METHODS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Trạng thái duyệt"
              value={list.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || undefined)}
            >
              <option value="">Mọi trạng thái duyệt</option>
              <option value="PENDING">Chờ xác nhận/duyệt</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="REJECTED">Đã từ chối</option>
            </Select>
            <Input
              aria-label="Từ ngày"
              type="date"
              className="w-36"
              value={list.filters.from ?? ''}
              onChange={(e) => list.setFilter('from', e.target.value || undefined)}
            />
            <Input
              aria-label="Đến ngày"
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
      <FormDialog
        open={!!viewingId}
        onOpenChange={(o) => !o && setViewingId('')}
        title="Chi tiết giao dịch"
        footer={detailRow?.can_edit && denseActions(detailRow) ? <Button variant="outline" onClick={() => { setEditing(detailRow); setViewingId(''); }}>Sửa</Button> : undefined}
      >
        {txDetail.isPending ? <Loading label="Đang tải giao dịch..." /> : txDetail.isError || !tx ? (
          <p role="alert" className="text-sm text-destructive">{getErrorMessage(txDetail.error ?? new Error('Không có dữ liệu giao dịch.'))}</p>
        ) : <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <DetailRow label="Loại">{TX_TYPES[tx.tx_type ?? ''] ?? 'Khoản khác'}</DetailRow>
          <DetailRow label="Chiều">{tx.direction === 'IN' ? 'Thu' : 'Chi'}</DetailRow>
          <DetailRow label="Danh mục">{categoryLabel(detailRow?.category ?? String(tx.details?.category ?? ''))}</DetailRow>
          <DetailRow label="Đối tượng">{detailRow?.counterparty || String(tx.details?.counterparty ?? '—')}</DetailRow>
          <DetailRow label="Nhà đầu tư">{detailRow?.investor_name || '—'}</DetailRow>
          <DetailRow label="Khóa học">{detailRow?.course_code || '—'}</DetailRow>
          <DetailRow label="Ghi chú">{detailRow?.description || String(tx.details?.description ?? tx.details?.note ?? '—')}</DetailRow>
          <DetailRow label="Số tiền">{fmtMoney(tx.amount)}</DetailRow>
          <DetailRow label="Phương thức">{PAYMENT_METHODS[tx.payment_method ?? ''] ?? '—'}</DetailRow>
          <DetailRow label="Người nộp/chi">{tx.paid_by ?? '—'}</DetailRow>
          <DetailRow label="Trạng thái duyệt">{TX_APPROVAL_STATUS[tx.approval_status ?? '']?.label ?? '—'}</DetailRow>
          <DetailRow label="Nguồn phát sinh">{TX_REF_TYPES[tx.ref_type ?? ''] ?? '—'}</DetailRow>
          <DetailRow label="Thời điểm">{fmtDateTime(tx.created_at)}</DetailRow>
          {tx.approval_status === 'REJECTED' && (
            <div className="sm:col-span-2"><FinanceRejectionDetails transaction={tx} /></div>
          )}
          <div className="sm:col-span-2">
            <HistoryDisclosure entityType="financial_transactions" entityId={tx.id} version={tx.version} />
          </div>
        </div>}
      </FormDialog>
      {editing?.id && <LedgerEdit row={editing} id={editing.id} onClose={() => setEditing(null)} onChanged={invalidate} />}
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
