import { useState } from 'react';
import { FileSpreadsheet, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { Field, Input, Select } from '@/components/shared/Field';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { useServerList } from '@/hooks/use-server-list';
import { hasPermission, isAggregateOnlyRole } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { ContactInfo } from '@/components/features/admin/enrollments/ContactInfo';
import { SESSION_STATUS } from '@/components/features/admin/examination/exam-meta';
import { useListStudentAlerts } from '@/api/endpoints/alerts/alerts';
import { useListExamSessions } from '@/api/endpoints/examination/examination';
import { workflowStepLabel } from '@/lib/workflow-steps';
import { downloadBlob } from '@/components/features/admin/download';
import { useCourseOptions } from '@/components/features/admin/documents/useCourseOptions';
import { LICENSE_CLASSES } from '@/components/features/admin/documents/document-helpers';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import {
  exportCandidates,
  listCandidates,
  useCard,
  useExamResults,
  useExamResultTotals,
  useListCandidates,
  useProgress,
  useProgressByCourse,
  useSummary,
} from '@/api/endpoints/reports/reports';
import type {
  ExamResults200DataItem,
  ExamResultsParams,
  ExamResultTotalsParams,
  ListCandidates200DataItem,
  ListCandidatesParams,
  Progress200DataItem,
  ProgressByCourseParams,
  ProgressParams,
  SummaryParams,
} from '@/api/models';
import { CandidateCardEmpty, CandidateCardView } from './CandidateCard';
import { PassRateByCourse } from './PassRateByCourse';
import {
  CANDIDATE_SOURCES,
  RESULT_STATUS,
  panel,
  partLabel,
} from './report-meta';
import {
  AGE_LABELS,
  FIRST_ATTEMPT_LABELS,
  missingText,
  ONLINE_STATUS_LABELS,
  OUTCOMES,
  outcomeText,
  partScore,
  percent,
  ratio,
} from './report-rows';

// ---------------- shared filter bar ----------------

interface FilterSpec {
  key: string;
  label: string;
  kind: 'text' | 'select';
  options?: { value: string; label: string }[];
  placeholder?: string;
}

function useCommonOptions() {
  const perms = useAuthStore((s) => s.permissions);
  const courseOptions = useCourseOptions(hasPermission(perms, 'course:read'));
  const investors = useListInvestors(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'investor:read') } },
  );
  return {
    course: courseOptions.map((c) => ({ value: c.id, label: c.label })),
    license_class: LICENSE_CLASSES.map((c) => ({ value: c, label: c })),
    source: Object.entries(CANDIDATE_SOURCES).map(([value, label]) => ({ value, label })),
    result_status: Object.entries(RESULT_STATUS).map(([value, v]) => ({
      value,
      label: v.label,
    })),
    investor: (investors.data?.data ?? []).map((i) => ({
      value: i.id!,
      label: i.full_name ?? i.code ?? i.id!,
    })),
    workflow_step: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({
      value: String(n),
      label: workflowStepLabel(n),
    })),
  };
}

function FilterBar({
  specs,
  list,
}: {
  specs: FilterSpec[];
  list: ReturnType<typeof useServerList<Record<string, string | undefined>>>;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      {specs.map((f) => (
        <Field key={f.key} label={f.label}>
          {f.kind === 'select' ? (
            <Select
              value={list.filters[f.key] ?? ''}
              onChange={(e) =>
                list.setFilter(f.key, e.target.value || undefined)
              }
            >
              <option value="">Tất cả</option>
              {(f.options ?? []).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              value={list.filters[f.key] ?? ''}
              placeholder={f.placeholder}
              onChange={(e) =>
                list.setFilter(f.key, e.target.value || undefined)
              }
            />
          )}
        </Field>
      ))}
    </div>
  );
}

// ---------------- Tab: Danh sách tổng hợp ----------------

function CandidateListTab({ onPickCard }: { onPickCard: (studentId: string) => void }) {
  const list = useServerList<Record<string, string | undefined>>({
    perPage: 10,
    sort: 'e.created_at',
    order: 'desc',
    preferenceKey: 'candidate-report',
  });
  const options = useCommonOptions();
  const q = useListCandidates(list.params as ListCandidatesParams);
  const perms = useAuthStore((s) => s.permissions);
  const canExport = hasPermission(perms, 'data:export');
  const canCard = hasPermission(perms, 'student:read');
  const [exporting, setExporting] = useState(false);

  const onExport = async () => {
    setExporting(true);
    try {
      const blob = await exportCandidates(list.params as ListCandidatesParams);
      downloadBlob(blob, `bao-cao-thi-sinh.xlsx`);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  const money = hasPermission(perms, 'finance:read');
  const alerts = useListStudentAlerts(undefined, { query: { enabled: hasPermission(perms, 'alert:read'), retry: false } });
  const alertCounts = alerts.data?.data?.student_counts;
  const columns: ServerColumn<ListCandidates200DataItem>[] = [
    {
      id: 'student',
      header: 'Thí sinh',
      sortKey: 's.full_name',
      cell: (r) => (
        <div>
          <b>{r.full_name ?? '—'}</b>
          <p className="text-xs text-muted-foreground">
            {[r.student_code, r.date_of_birth ? fmtDate(r.date_of_birth) : r.birth_year].filter(Boolean).join(' · ')}
          </p>
        </div>
      ),
    },
    {
      id: 'course',
      header: 'Khoá',
      sortKey: 'co.code',
      cell: (r) => (
        <div>
          {r.course_name || r.course_code}
          <p className="text-xs text-muted-foreground">{[r.license_class, r.campus_code].filter(Boolean).join(' · ')}</p>
        </div>
      ),
    },
    {
      id: 'inv',
      header: 'Nhà đầu tư',
      cell: (r) => (
        <div>
          {r.investor_name ?? '—'}
          <p className="text-xs text-muted-foreground">{CANDIDATE_SOURCES[r.source] ?? '—'}</p>
        </div>
      ),
    },
    { id: 'step', header: 'Bước', sortKey: 'e.workflow_step', cell: (r) => workflowStepLabel(r.workflow_step) },
    {
      id: 'training',
      header: 'LT, cabin, DAT',
      cell: (r) => (
        <div className="whitespace-nowrap text-xs leading-5">
          <div>LT {ratio(r.theory_hours, r.theory_required)} giờ</div>
          <div>Cabin {ratio(r.cabin_hours, r.cabin_required)} giờ</div>
          <div>DAT {ratio(r.dat_km, r.dat_km_required)} km</div>
        </div>
      ),
    },
    {
      id: 'graduation',
      header: 'Tốt nghiệp',
      cell: (r) =>
        r.graduation_result ? (
          <StatusBadge label={r.graduation_result === 'PASS' ? 'Đạt' : 'Chưa đạt'} tone={r.graduation_result === 'PASS' ? 'good' : 'bad'} />
        ) : '—',
    },
    {
      id: 'attempts',
      header: 'Lần thi',
      cell: (r) => (r.exam_attempts == null ? '—' : <span className="whitespace-nowrap">{r.exam_attempts}{r.exam_absences ? `, vắng ${r.exam_absences}` : ''}</span>),
    },
    {
      id: 'outcome',
      header: 'Kết quả',
      cell: (r) =>
        r.outcome ? (
          <div>
            <StatusBadge label={OUTCOMES[r.outcome]?.label ?? '—'} tone={OUTCOMES[r.outcome]?.tone ?? 'muted'} />
            {!!r.parts_remaining?.length && <p className="mt-1 text-xs text-muted-foreground">{r.parts_remaining.map(partLabel).join(', ')}</p>}
          </div>
        ) : '—',
    },
    ...(money
      ? [{ id: 'fee', header: 'Nợ phí', cell: (r: ListCandidates200DataItem) => (r.fee_due ? <b className="whitespace-nowrap text-warning">{fmtMoney(r.fee_due)}</b> : r.fee_due === 0 ? '0đ' : '—') }]
      : []),
    ...(alertCounts
      ? [{ id: 'alerts', header: 'Cảnh báo', cell: (r: ListCandidates200DataItem) => (alertCounts[r.student_id] ? <StatusBadge label={String(alertCounts[r.student_id])} tone="warn" /> : '') }]
      : []),
    ...(canCard
      ? [{ id: 'card', header: 'Phiếu', cell: (r: ListCandidates200DataItem) => <Button variant="outline" size="sm" className="px-2" onClick={() => onPickCard(r.student_id)}>Phiếu</Button> }]
      : []),
  ];
  // Sao chép toàn bộ kết quả lọc, không chỉ trang đang xem.
  const copyRows = async () => {
    const all: ListCandidates200DataItem[] = [];
    for (let page = 1; ; page += 1) {
      const response = await listCandidates({ ...(list.params as ListCandidatesParams), page, per_page: 100 });
      all.push(...(response.data ?? []));
      if (page >= Number((response.meta as { total_pages?: number } | undefined)?.total_pages ?? 1)) break;
    }
    return all.map((r) => [
      r.student_code ?? '', r.full_name ?? '', r.date_of_birth ? fmtDate(r.date_of_birth) : (r.birth_year ?? ''),
      r.license_class ?? '', r.course_name || r.course_code || '', r.investor_name ?? '', CANDIDATE_SOURCES[r.source] ?? '',
      workflowStepLabel(r.workflow_step), ratio(r.theory_hours, r.theory_required), ratio(r.cabin_hours, r.cabin_required),
      ratio(r.dat_km, r.dat_km_required),
      r.graduation_result ? (r.graduation_result === 'PASS' ? 'Đạt' : 'Chưa đạt') : '',
      r.exam_attempts ?? '', r.exam_absences ?? '', r.outcome ? outcomeText(r) : '', r.fee_due ?? '', alertCounts?.[r.student_id] ?? '',
    ]);
  };

  return (
    <div className="space-y-3">
      <FilterBar
        list={list}
        specs={[
          { key: 'course_id', label: 'Khoá học', kind: 'select', options: options.course },
          { key: 'license_class', label: 'Hạng', kind: 'select', options: options.license_class },
          { key: 'campus_code', label: 'Cơ sở', kind: 'text', placeholder: 'Mã cơ sở' },
          { key: 'source', label: 'Nguồn hồ sơ', kind: 'select', options: options.source },
          { key: 'investor_id', label: 'Nhà đầu tư', kind: 'select', options: options.investor },
          {
            key: 'workflow_step',
            label: 'Bước quy trình',
            kind: 'select',
            options: options.workflow_step,
          },
        ]}
      />
      <div className="flex flex-wrap gap-2">
        {canExport && (
          <Button variant="outline" size="sm" disabled={exporting} onClick={onExport}>
            <FileSpreadsheet size={14} /> {exporting ? 'Đang xuất...' : 'Xuất Excel'}
          </Button>
        )}
        <CopyTableButton
          label="Sao chép danh sách"
          scope="filtered"
          headers={['Mã', 'Họ tên', 'Ngày sinh', 'Hạng', 'Khoá', 'Nhà đầu tư', 'Nguồn', 'Bước', 'LT (giờ)', 'Cabin (giờ)', 'DAT (km)', 'Tốt nghiệp', 'Số lần thi', 'Vắng', 'Kết quả', 'Lệ phí còn nợ', 'Cảnh báo']}
          rows={copyRows}
        />
      </div>
      <ServerTable
        data={q.data?.data}
        meta={q.data?.meta}
        columns={columns}
        rowKey={(r) => r.enrollment_id}
        isPending={q.isPending}
        isError={q.isError}
        error={q.error}
        onRetry={() => q.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo tên, mã HV, SĐT..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        onResetFilters={list.resetFilters}
        preferenceKey="candidate-report"
      />
    </div>
  );
}

// ---------------- Tab: Kết quả sát hạch ----------------

const RESULT_PARTS = ['LT', 'SH', 'DT'];

function ExamResultsTab({ onPickCard }: { onPickCard: (studentId: string) => void }) {
  const sessions = useListExamSessions({ session_type: 'OFFICIAL_EXAM', per_page: 100, sort: 'exam_date', order: 'desc' });
  const all = sessions.data?.data ?? [];
  // Mở sẵn kỳ đã chốt gần nhất; chưa có thì kỳ mới nhất.
  const fallback = (all.find((s) => s.status === 'CONFIRMED') ?? all[0])?.id;
  const list = useServerList<Record<string, string | undefined>>({
    perPage: 20,
    sort: 'xc.sbd',
    order: 'asc',
    preferenceKey: 'candidate-results',
  });
  const options = useCommonOptions();
  const sessionId = list.filters.session_id ?? fallback;
  const params = { ...list.params, session_id: sessionId } as ExamResultsParams;
  const q = useExamResults(params, { query: { enabled: !!sessionId } });
  const totals = useExamResultTotals(params as ExamResultTotalsParams, { query: { enabled: !!sessionId } }).data?.data;
  const canCard = hasPermission(useAuthStore((s) => s.permissions), 'student:read');
  const extraParts = (totals?.by_part ?? []).map((p) => p.part).filter((part) => !RESULT_PARTS.includes(part));
  const parts = [...RESULT_PARTS, ...extraParts];

  const columns: ServerColumn<ExamResults200DataItem>[] = [
    { id: 'sbd', header: 'SBD', sortKey: 'xc.sbd', cell: (r) => <span className="font-mono">{r.sbd || '—'}</span> },
    {
      id: 'student',
      header: 'Thí sinh',
      sortKey: 's.code',
      cell: (r) => (
        <div>
          <b>{r.full_name ?? '—'}</b>
          <p className="text-xs text-muted-foreground">{r.student_code}</p>
        </div>
      ),
    },
    { id: 'course', header: 'Khoá', sortKey: 'co.code', cell: (r) => r.course_code ?? '—' },
    { id: 'cls', header: 'Hạng', cell: (r) => r.license_class ?? '—' },
    { id: 'parts', header: 'Nội dung', cell: (r) => (r.exam_parts ?? []).map(partLabel).join(', ') || '—' },
    ...parts.map((part) => ({
      id: `part-${part}`,
      header: partLabel(part),
      cell: (r: ExamResults200DataItem) => {
        const view = partScore(r, part);
        return view.tone ? <StatusBadge label={view.text} tone={view.tone} /> : <span className="text-muted-foreground">{view.text}</span>;
      },
    })),
    {
      id: 'result',
      header: 'Kết quả',
      cell: (r) => <StatusBadge label={RESULT_STATUS[r.result_status ?? 'NOT_TAKEN']?.label ?? '—'} tone={RESULT_STATUS[r.result_status ?? 'NOT_TAKEN']?.tone ?? 'muted'} />,
    },
    ...(canCard
      ? [{ id: 'card', header: 'Phiếu', cell: (r: ExamResults200DataItem) => <Button variant="outline" size="sm" className="px-2" onClick={() => onPickCard(r.student_id)}>Phiếu</Button> }]
      : []),
  ];
  const tiles: [string, string][] = totals
    ? [
        ['Đăng ký', String(totals.registered)],
        ['Vắng', String(totals.absent)],
        ['Dự thi', String(totals.taken)],
        ['Đạt cả kỳ', `${totals.passed_all} · ${percent(totals.passed_all, totals.taken)}`],
        ...(totals.by_part ?? []).map((p): [string, string] => [`${partLabel(p.part)} đạt`, `${p.passed}/${p.taken} · ${percent(p.passed, p.taken)}`]),
      ]
    : [];

  if (sessions.isPending) return <Loading label="Đang tải kỳ sát hạch..." />;
  if (sessions.isSuccess && !all.length) return <EmptyState title="Chưa có kỳ sát hạch" />;
  return (
    <div className="space-y-3">
      <Field label="Kỳ sát hạch" className="max-w-md">
        <Select aria-label="Kỳ sát hạch" value={sessionId ?? ''} onChange={(e) => list.setFilter('session_id', e.target.value || undefined)}>
          {all.map((s) => (
            <option key={s.id} value={s.id}>
              {[s.code, s.exam_date && fmtDate(s.exam_date), SESSION_STATUS[s.status ?? '']].filter(Boolean).join(' · ')}
            </option>
          ))}
        </Select>
      </Field>
      <FilterBar
        list={list}
        specs={[
          { key: 'course_id', label: 'Khoá học', kind: 'select', options: options.course },
          { key: 'license_class', label: 'Hạng', kind: 'select', options: options.license_class },
          { key: 'investor_id', label: 'Nhà đầu tư', kind: 'select', options: options.investor },
          { key: 'source', label: 'Nguồn hồ sơ', kind: 'select', options: options.source },
          { key: 'result_status', label: 'Kết quả', kind: 'select', options: options.result_status },
        ]}
      />
      {!!tiles.length && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
          {tiles.map(([label, value]) => (
            <div key={label} className="rounded-md border bg-card p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-lg font-semibold">{value}</p>
            </div>
          ))}
        </div>
      )}
      <ServerTable
        data={q.data?.data}
        meta={q.data?.meta}
        columns={columns}
        rowKey={(r) => r.candidate_id}
        isPending={q.isPending}
        isError={q.isError || sessions.isError}
        error={q.error ?? sessions.error}
        onRetry={() => q.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo tên, mã học viên..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        onResetFilters={list.resetFilters}
      />
    </div>
  );
}

// ---------------- Tab: Tiến độ đào tạo ----------------

const doneCell = (count: number, total: number) => (
  <span className="whitespace-nowrap">{count} <small className="text-muted-foreground">({percent(count, total)})</small></span>
);

function ProgressTab({ onPickCard }: { onPickCard: (studentId: string) => void }) {
  const list = useServerList<Record<string, string | undefined>>({
    perPage: 10,
    sort: 'co.code',
    order: 'asc',
    preferenceKey: 'candidate-progress',
  });
  const options = useCommonOptions();
  const canCard = hasPermission(useAuthStore((s) => s.permissions), 'student:read');
  const q = useProgress({ ...list.params, not_ready: 'true' } as ProgressParams);
  const courses = useProgressByCourse({ ...list.filters, search: list.search || undefined } as ProgressByCourseParams);

  const columns: ServerColumn<Progress200DataItem>[] = [
    {
      id: 'student',
      header: 'Thí sinh',
      sortKey: 's.code',
      cell: (r) => (
        <div>
          <b>{r.full_name ?? '—'}</b>
          <p className="text-xs text-muted-foreground">{r.student_code}</p>
        </div>
      ),
    },
    { id: 'course', header: 'Khoá', sortKey: 'co.code', cell: (r) => r.course_name || r.course_code },
    { id: 'step', header: 'Bước', sortKey: 'e.workflow_step', cell: (r) => workflowStepLabel(r.workflow_step) },
    {
      id: 'contact',
      header: 'Đầu mối',
      cell: (r) => <ContactInfo contact={r.contact_name ? { full_name: r.contact_name, phone: r.contact_phone } : undefined} />,
    },
    {
      id: 'missing',
      header: 'Còn thiếu',
      cell: (r) => <ul className="text-sm text-warning">{missingText(r.missing).map((text) => <li key={text}>{text}</li>)}</ul>,
    },
    ...(canCard
      ? [{ id: 'card', header: 'Phiếu', cell: (r: Progress200DataItem) => <Button variant="outline" size="sm" className="px-2" onClick={() => onPickCard(r.student_id)}>Phiếu</Button> }]
      : []),
  ];

  return (
    <div className="space-y-4">
      <FilterBar
        list={list}
        specs={[
          { key: 'course_id', label: 'Khoá học', kind: 'select', options: options.course },
          { key: 'license_class', label: 'Hạng', kind: 'select', options: options.license_class },
          { key: 'investor_id', label: 'Nhà đầu tư', kind: 'select', options: options.investor },
          { key: 'source', label: 'Nguồn hồ sơ', kind: 'select', options: options.source },
          { key: 'workflow_step', label: 'Bước quy trình', kind: 'select', options: options.workflow_step },
        ]}
      />
      <section className={panel}>
        <h2 className="mb-3 text-base font-semibold">Theo khoá</h2>
        {courses.isPending ? <Loading label="Đang tính tiến độ theo khoá..." /> : courses.isError ? (
          <p role="alert" className="text-sm text-destructive">{getErrorMessage(courses.error)}</p>
        ) : !courses.data?.data?.length ? <p className="text-sm text-muted-foreground">Không có dữ liệu.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted">
                <tr>
                  {['Khoá', 'Hạng', 'Khai giảng', 'Số HV', 'Đủ LT', 'Đủ cabin', 'Đủ DAT', 'Đạt tốt nghiệp', 'Đang thi lại', 'Đạt sát hạch'].map((label) => (
                    <th key={label} className="whitespace-nowrap p-2">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {courses.data.data.map((c) => (
                  <tr key={c.course_id} className="border-t">
                    <td className="p-2 font-semibold">{c.course_name || c.course_code}</td>
                    <td className="p-2">{c.license_class}</td>
                    <td className="p-2">{fmtDate(c.start_date)}</td>
                    <td className="p-2">{c.total}</td>
                    {[c.theory_done, c.cabin_done, c.dat_done, c.graduated, c.retaking, c.passed].map((count, index) => (
                      <td key={index} className="p-2">{doneCell(count, c.total)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <h2 className="text-base font-semibold">Thí sinh chưa đủ điều kiện tốt nghiệp ({Number((q.data?.meta as { total?: number } | undefined)?.total ?? 0)})</h2>
      <ServerTable
        data={q.data?.data}
        meta={q.data?.meta}
        columns={columns}
        rowKey={(r) => r.enrollment_id}
        isPending={q.isPending}
        isError={q.isError}
        error={q.error}
        onRetry={() => q.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo tên, mã học viên..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        onResetFilters={list.resetFilters}
      />
    </div>
  );
}

// ---------------- Tab: Thống kê ----------------

function Breakdown({ title, rows, labels }: {
  title: string;
  rows?: { key: string; label?: string; count: number }[] | null;
  labels?: Record<string, string> | ((key: string) => string);
}) {
  const total = (rows ?? []).reduce((sum, row) => sum + row.count, 0);
  const name = (row: { key: string; label?: string }) =>
    (typeof labels === 'function' ? labels(row.key) : labels?.[row.key]) ?? (row.label || 'Khác');
  return (
    <div className={panel}>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {rows?.length ? (
        <ul className="space-y-2 text-sm">
          {rows.map((row) => (
            <li key={row.key}>
              <div className="flex justify-between gap-3">
                <span>{name(row)}</span>
                <span className="whitespace-nowrap"><b>{row.count}</b> · {percent(row.count, total)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${total ? (row.count / total) * 100 : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Không có dữ liệu.</p>
      )}
    </div>
  );
}

function SummaryTab({ aggregate }: { aggregate: boolean }) {
  const list = useServerList<Record<string, string | undefined>>({ perPage: 10, preferenceKey: 'candidate-summary' });
  const options = useCommonOptions();
  const q = useSummary(list.filters as SummaryParams);
  const d = q.data?.data;
  if (q.isPending) return <Loading label="Đang tải thống kê..." />;
  if (q.isError)
    return (
      <div role="alert" className={panel}>
        <p>{getErrorMessage(q.error)}</p>
        <Button className="mt-2" onClick={() => q.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  if (!d) return <EmptyState title="Chưa có dữ liệu thống kê" />;
  const kpis: { label: string; value: number; tone: 'good' | 'bad' | 'warn' | 'muted' }[] = [
    { label: 'Tổng học viên', value: d.total_students, tone: 'muted' },
    { label: 'Tổng ghi danh', value: d.total_enrollments, tone: 'muted' },
    { label: 'Đã tốt nghiệp', value: d.graduated_count, tone: 'good' },
    { label: 'ĐK sát hạch', value: d.exam_registered, tone: 'muted' },
    { label: 'Dự thi', value: d.exam_sat, tone: 'muted' },
    { label: 'Vắng thi', value: d.exam_absent, tone: 'warn' },
    { label: 'Đạt', value: d.exam_pass, tone: 'good' },
    { label: 'Không đạt', value: d.exam_fail, tone: 'bad' },
  ];
  return (
    <div className="space-y-4">
      <FilterBar
        list={list}
        specs={[
          { key: 'course_id', label: 'Khoá học', kind: 'select', options: options.course },
          { key: 'license_class', label: 'Hạng', kind: 'select', options: options.license_class },
          ...(aggregate ? [] : [{ key: 'investor_id', label: 'Nhà đầu tư', kind: 'select' as const, options: options.investor }]),
          { key: 'source', label: 'Nguồn hồ sơ', kind: 'select', options: options.source },
        ]}
      />
      <div className={panel}>
        <div className="flex flex-wrap gap-2">
          {kpis.map((k) => (
            <StatusBadge key={k.label} label={`${k.label}: ${k.value}`} tone={k.tone} />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Tỷ lệ đạt tính trên số thí sinh thực tế dự thi, không tính người vắng. Các bảng dưới đây theo bộ lọc đang chọn; riêng hồ
          sơ online tính trên mọi hồ sơ đã nộp.
        </p>
      </div>
      <PassRateByCourse rows={d.pass_by_course} total={d.pass_total} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Breakdown title="Theo hạng" rows={d.by_class} />
        <Breakdown title="Theo khoá" rows={d.by_course} />
        {!aggregate && <Breakdown title="Theo nhà đầu tư" rows={d.by_investor} labels={{ NONE: 'Không qua nhà đầu tư' }} />}
        <Breakdown title="Theo bước quy trình" rows={[...(d.by_step ?? [])].sort((a, b) => Number(a.key) - Number(b.key))} labels={(key) => workflowStepLabel(Number(key))} />
        <Breakdown title="Theo độ tuổi" rows={Object.keys(AGE_LABELS).flatMap((key) => (d.by_age ?? []).filter((row) => row.key === key))} labels={AGE_LABELS} />
        <Breakdown title="Kết quả sát hạch lần đầu" rows={d.first_attempt} labels={FIRST_ATTEMPT_LABELS} />
        <Breakdown title="Nguồn hồ sơ" rows={d.by_source} labels={CANDIDATE_SOURCES} />
        <Breakdown title="Hồ sơ online theo trạng thái" rows={d.online_by_status} labels={ONLINE_STATUS_LABELS} />
      </div>
    </div>
  );
}

// ---------------- Tab: Phiếu thí sinh ----------------

function CardTab({
  studentId,
  onPick,
}: {
  studentId: string | undefined;
  onPick: (id: string) => void;
}) {
  const [input, setInput] = useState('');
  const [term, setTerm] = useState('');
  const find = useListCandidates(
    { search: term || undefined, per_page: 8 },
    { query: { enabled: term.length >= 1 } },
  );
  // Chưa chọn ai thì mở sẵn phiếu của thí sinh đầu danh sách.
  const first = useListCandidates({ per_page: 1 }, { query: { enabled: !studentId } });
  const shownId = studentId ?? first.data?.data?.[0]?.student_id;
  const card = useCard(shownId ?? '', { query: { enabled: !!shownId } });

  return (
    <div className="space-y-4">
      <div className={panel}>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setTerm(input.trim());
          }}
        >
          <Field label="Tìm thí sinh" className="w-full sm:w-80">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tên, mã HV, SĐT..."
            />
          </Field>
          <Button type="submit" variant="outline">
            <Search size={15} /> Tìm
          </Button>
        </form>
        {term.length >= 1 && (
          <ul className="mt-3 divide-y rounded-lg border">
            {(find.data?.data ?? []).map((r) => (
              <li key={r.student_id}>
                <button
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted ${
                    r.student_id === shownId ? 'bg-muted' : ''
                  }`}
                  onClick={() => onPick(r.student_id)}
                >
                  <span>
                    <span className="font-medium">{r.student_code}</span>{' '}
                    <span className="text-muted-foreground">{r.full_name}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {r.course_code} · {CANDIDATE_SOURCES[r.source] ?? r.source}
                  </span>
                </button>
              </li>
            ))}
            {find.data && !find.data.data?.length && (
              <li className="px-3 py-3 text-sm text-muted-foreground">
                Không tìm thấy thí sinh.
              </li>
            )}
          </ul>
        )}
      </div>
      {!shownId && first.isPending ? (
        <Loading label="Đang mở phiếu thí sinh..." />
      ) : shownId ? (
        card.isError ? (
          <div role="alert" className={panel}>
            <p>{getErrorMessage(card.error)}</p>
          </div>
        ) : (
          <CandidateCardView card={card.data?.data} isPending={card.isPending} />
        )
      ) : (
        <CandidateCardEmpty />
      )}
    </div>
  );
}

// ---------------- Page shell ----------------

type TabKey = 'list' | 'results' | 'progress' | 'summary' | 'card';

export function CandidateReportPage() {
  const perms = useAuthStore((s) => s.permissions);
  const role = useAuthStore((s) => s.user?.role);
  const aggregate = isAggregateOnlyRole(role);
  const [selectedTab, setTab] = useState<TabKey>();
  const [cardStudent, setCardStudent] = useState<string>();

  const openCard = (id: string) => {
    setCardStudent(id);
    setTab('card');
  };

  const items: { value: TabKey; label: string }[] = [];
  if (!aggregate) {
    if (hasPermission(perms, 'student:read')) items.push({ value: 'card', label: 'Phiếu thí sinh' });
    items.push({ value: 'list', label: 'Danh sách tổng hợp' });
    if (hasPermission(perms, 'exam:read')) items.push({ value: 'results', label: 'Kết quả sát hạch' });
    if (hasPermission(perms, 'enrollment:read')) items.push({ value: 'progress', label: 'Tiến độ đào tạo' });
  }
  items.push({ value: 'summary', label: 'Thống kê' });
  const tab = items.find((item) => item.value === selectedTab)?.value ?? items[0]?.value ?? 'summary';

  return (
    <div className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1>Báo cáo theo thí sinh</h1>
          <p>Hồ sơ, tiến độ đào tạo, tốt nghiệp, sát hạch và lệ phí của từng thí sinh. Lọc theo khoá, hạng, nhà đầu tư, nguồn hồ sơ.</p>
        </div>
      </header>
      {items.length > 1 && (
        <Tabs items={items} value={tab} onChange={setTab} label="Chế độ báo cáo thí sinh" />
      )}
      {tab === 'list' && (
        <CandidateListTab onPickCard={openCard} />
      )}
      {tab === 'results' && <ExamResultsTab onPickCard={openCard} />}
      {tab === 'progress' && <ProgressTab onPickCard={openCard} />}
      {tab === 'summary' && <SummaryTab aggregate={aggregate} />}
      {tab === 'card' && (
        <CardTab studentId={cardStudent} onPick={setCardStudent} />
      )}
    </div>
  );
}
