import { useId, useState } from 'react';
import { useListSubmissions } from '@/api/endpoints/finance/finance';
import type { SubmissionView } from '@/api/models';
import { useAuthStore } from '@/stores/auth';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Button } from '@/components/ui/button';
import { useServerList } from '@/hooks/use-server-list';
import { SubmissionCreateDialog, SubmissionDetailDialog } from './BillingPages';
import { detailsOf } from './finance/billing-shared';
import { submissionBadge } from './finance/submissions/submission-meta';
import { SubmissionTotals } from './finance/submissions/SubmissionTotals';
import { fmtDate, fmtMoney } from './format';
import type { investorSubmissionAvailability } from './portal-scope';

export function ScopedSubmissionButton({
  availability,
  label,
}: {
  availability: ReturnType<typeof investorSubmissionAvailability>;
  label: string;
}) {
  const canWrite = useAuthStore((s) => s.permissions.has('finance:write'));
  const [creating, setCreating] = useState(false);
  const reasonId = useId();
  const { courses, reason } = availability;
  if (!canWrite) return null;
  return (
    <div className="space-y-1">
      <Button disabled={!!reason} aria-describedby={reason ? reasonId : undefined}
        onClick={() => setCreating(true)}>
        {label}
      </Button>
      {reason && <p id={reasonId} className="text-sm text-muted-foreground">{reason}</p>}
      {creating && <SubmissionCreateDialog scopedCourses={courses} onClose={() => setCreating(false)} />}
    </div>
  );
}

/** Phiếu nộp hồ sơ của một nhóm, chỉ xem. */
export function ScopedSubmissions({ investorId }: { investorId: string }) {
  const allowed = useAuthStore((s) => s.permissions.has('finance:read'));
  const [detail, setDetail] = useState<SubmissionView | null>(null);
  const list = useServerList({ perPage: 10, sort: 'created_at', order: 'desc' });
  const query = useListSubmissions({ ...list.params, investor_id: investorId }, { query: { enabled: allowed } });
  if (!allowed) return null;
  const columns: ServerColumn<SubmissionView>[] = [
    { id: 'no', header: 'Số phiếu', cell: (s) => <b>{s.submission_no || '—'}</b> },
    { id: 'date', header: 'Ngày', cell: (s) => fmtDate(s.created_at) },
    { id: 'investor', header: 'Nhà đầu tư', cell: (s) => s.investor_name || s.investor_code || '—' },
    { id: 'course', header: 'Khoá', cell: (s) => detailsOf(s).course_code ?? '—' },
    { id: 'students', header: 'Học viên', cell: (s) => detailsOf(s).enrollment_ids?.length ?? 0 },
    { id: 'amount', header: 'Phải nộp', cell: (s) => fmtMoney(s.amount) },
    { id: 'paid', header: 'Đã nhận', cell: (s) => fmtMoney(s.paid_amount) },
    {
      id: 'status',
      header: 'Tình trạng',
      cell: (s) => <>{submissionBadge(s.approval_status)}{s.has_outside_account && <small className="block text-destructive">Ngoài tài khoản TT</small>}</>,
    },
    { id: 'detail', header: '', label: 'Chi tiết', cell: (s) => <Button variant="outline" size="sm" disabled={!s.id} onClick={() => setDetail(s)}>Xem</Button> },
  ];
  return (
    <div>
      <SubmissionTotals totals={query.isError ? undefined : query.data?.totals} />
      <ServerTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        rowKey={(s) => s.id ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm số phiếu, khoá..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        perPage={list.perPage}
        onPage={list.setPage}
        onPerPage={list.setPageSize}
      />
      {detail && <SubmissionDetailDialog submission={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
