import { useId, useState } from 'react';
import { useListStudents } from '@/api/endpoints/students/students';
import {
  useGetEnrollmentProgress,
  useListEnrollments,
} from '@/api/endpoints/enrollments/enrollments';
import { useListSubmissions } from '@/api/endpoints/finance/finance';
import type { Student, SubmissionView } from '@/api/models';
import { useAuthStore } from '@/stores/auth';
import { FormDialog } from '@/components/shared/FormDialog';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Button } from '@/components/ui/button';
import { useServerList } from '@/hooks/use-server-list';
import { getErrorMessage } from '@/utils/error';
import { DomainsTable } from './ProgressDomains';
import { EnrollmentDocumentsPanel } from './EnrollmentDocumentsPanel';
import { SubmissionCreateDialog, SubmissionDetailDialog } from './BillingPages';
import { fmtDate, fmtMoney, WORKFLOW_STEPS } from './format';

import { canReadPortalScope, type investorSubmissionAvailability, type PortalScope } from './portal-scope';

function EnrollmentProgress({ id }: { id: string }) {
  const progress = useGetEnrollmentProgress(id);
  if (progress.isPending) return <Loading />;
  if (progress.isError)
    return (
      <p role="alert" className="text-sm text-destructive">
        {getErrorMessage(progress.error)}
      </p>
    );
  return (
    <div className="overflow-x-auto">
      <DomainsTable domains={progress.data?.data?.domains} />
    </div>
  );
}

function StudentEnrollments({ scope, student }: { scope: PortalScope; student: Student }) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const query = useListEnrollments(
    {
      student_id: student.id,
      ...(scope.role === 'INVESTOR'
        ? { investor_id: scope.entityId }
        : { instructor_id: scope.entityId }),
      page,
      per_page: 10,
    },
    { query: { enabled: !!student.id && !!scope.entityId } },
  );
  if (query.isPending) return <Loading />;
  if (query.isError)
    return (
      <p role="alert" className="text-sm text-destructive">
        {getErrorMessage(query.error)}
      </p>
    );
  const rows = query.data?.data ?? [];
  return (
    <div className="space-y-3">
      {!rows.length && <EmptyState title="Chưa có ghi danh trong phạm vi phụ trách" />}
      {rows.map(
        (row) =>
          row.id && (
            <article key={row.id} className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">
                Khóa:{' '}
                {row.course_code
                  ? `${row.course_code}${row.course_name ? ` — ${row.course_name}` : ''}`
                  : (row.course_id ?? '—')}
              </p>
              <p className="text-sm">
                Bước {row.workflow_step ?? '—'} —{' '}
                {WORKFLOW_STEPS[(row.workflow_step ?? 0) - 1] ?? 'Chưa xác định'}
              </p>
              <Button
                variant="outline"

                onClick={() => setSelected(selected === row.id ? null : row.id!)}
                aria-expanded={selected === row.id}
              >
                {selected === row.id
                  ? 'Ẩn chi tiết'
                  : scope.role === 'TEACHER'
                    ? 'Tiến độ & giấy tờ'
                    : 'Xem tiến độ đào tạo'}
              </Button>
              {selected === row.id && (
                <div className="space-y-4">
                  <EnrollmentProgress id={row.id} />
                  {scope.role === 'TEACHER' && <EnrollmentDocumentsPanel enrollment={row} />}
                </div>
              )}
            </article>
          ),
      )}
      {(query.data?.meta?.total_pages ?? 1) > 1 && (
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            disabled={page <= 1}
            onClick={() => {
              setSelected(null);
              setPage(page - 1);
            }}
          >
            Trang trước
          </Button>
          <span className="text-sm">
            {page}/{query.data?.meta?.total_pages}
          </span>
          <Button
            variant="outline"
            disabled={page >= (query.data?.meta?.total_pages ?? 1)}
            onClick={() => {
              setSelected(null);
              setPage(page + 1);
            }}
          >
            Trang sau
          </Button>
        </div>
      )}
    </div>
  );
}

export function ScopedStudents({ scope }: { scope: PortalScope }) {
  const user = useAuthStore((s) => s.user);
  const permissions = useAuthStore((s) => s.permissions);
  const allowed = canReadPortalScope(user, scope, permissions, ['student:read', 'enrollment:read']);
  const list = useServerList({ perPage: 10 });
  const [student, setStudent] = useState<Student | null>(null);
  // The server list is scoped to the authenticated investor/teacher. Never fetch an unscoped fallback.
  const query = useListStudents(list.params, { query: { enabled: allowed } });
  if (!allowed) return null;
  const columns: ServerColumn<Student>[] = [
    { id: 'code', header: 'Mã học viên', cell: (s) => s.code ?? '—' },
    { id: 'name', header: 'Họ tên', cell: (s) => s.full_name ?? '—' },
    {
      id: 'actions',
      header: 'Tiến độ',
      cell: (s) => (
        <Button variant="outline" disabled={!s.id} onClick={() => setStudent(s)}>
          Xem ghi danh
        </Button>
      ),
    },
  ];
  return (
    <>
      <ServerTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        rowKey={(s) => s.id ?? s.code ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm học viên..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        perPage={list.perPage}
        onPage={list.setPage}
        onPerPage={list.setPageSize}
      />
      {student && (
        <FormDialog
          open
          onOpenChange={(open) => {
            if (!open) setStudent(null);
          }}
          title={student.full_name ?? 'Tiến độ học viên'}
          description="Chỉ hiển thị ghi danh thuộc phạm vi của tài khoản."
        >
          <StudentEnrollments key={student.id} scope={scope} student={student} />
        </FormDialog>
      )}
    </>
  );
}

const money = (value?: number) => (value == null ? '—' : fmtMoney(value));

const SUBMISSION_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chưa thu',
  PARTIAL: 'Thu một phần',
  PAID: 'Đã thu đủ',
  APPROVED: 'Đã duyệt',
  CANCELLED: 'Đã hủy',
};

const submissionColumns: ServerColumn<SubmissionView>[] = [
  { id: 'date', header: 'Ngày lập', cell: (s) => fmtDate(s.created_at) },
  {
    id: 'status',
    header: 'Trạng thái',
    cell: (s) =>
      s.approval_status
        ? (SUBMISSION_STATUS_LABELS[s.approval_status] ?? s.approval_status)
        : '—',
  },
  { id: 'amount', header: 'Phải nộp', cell: (s) => money(s.amount) },
  { id: 'paid', header: 'Đã nộp', cell: (s) => money(s.paid_amount) },
  { id: 'debt', header: 'Còn lại', cell: (s) => money(s.outstanding) },
];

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

export function ScopedSubmissions({
  investorId,
  availability,
}: {
  investorId: string;
  availability: ReturnType<typeof investorSubmissionAvailability>;
}) {
  const user = useAuthStore((s) => s.user);
  const permissions = useAuthStore((s) => s.permissions);
  const [detail, setDetail] = useState<SubmissionView | null>(null);
  const allowed = canReadPortalScope(
    user,
    { role: 'INVESTOR', entityId: investorId },
    permissions,
    ['finance:read'],
  );
  const list = useServerList({ perPage: 10 });
  const query = useListSubmissions(
    { ...list.params, investor_id: investorId },
    { query: { enabled: allowed } },
  );
  if (!allowed) return null;
  return (
    <>
      <ServerTable
        toolbar={permissions.has('finance:write')
          ? <ScopedSubmissionButton availability={availability} label="Lập phiếu nộp" />
          : undefined}
        columns={[
          ...submissionColumns,
          {
            id: 'detail',
            header: 'Chi tiết',
            cell: (s) => (
              <Button variant="outline" disabled={!s.id} onClick={() => setDetail(s)}>
                Xem phiếu
              </Button>
            ),
          },
        ]}
        data={query.data?.data}
        meta={query.data?.meta}
        rowKey={(s) => s.id ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm phiếu nộp..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        perPage={list.perPage}
        onPage={list.setPage}
        onPerPage={list.setPageSize}
      />
      {detail && <SubmissionDetailDialog submission={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
