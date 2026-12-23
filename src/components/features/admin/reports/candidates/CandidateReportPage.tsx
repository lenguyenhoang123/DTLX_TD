import { maskStudentIdentity } from '@/lib/mask-student-identity';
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
import { fmtDate } from '@/components/features/admin/format';
import { workflowStepLabel } from '@/lib/workflow-steps';
import { downloadBlob } from '@/components/features/admin/download';
import { useCourseOptions } from '@/components/features/admin/documents/useCourseOptions';
import { LICENSE_CLASSES } from '@/components/features/admin/documents/document-helpers';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import {
  exportCandidates,
  useCard,
  useExamResults,
  useListCandidates,
  useProgress,
  useSummary,
} from '@/api/endpoints/reports/reports';
import type {
  ExamResults200DataItem,
  ExamResultsParams,
  ListCandidates200DataItem,
  ListCandidatesParams,
  Progress200DataItem,
  ProgressParams,
} from '@/api/models';
import { CandidateCardEmpty, CandidateCardView } from './CandidateCard';
import { PassRateByCourse } from './PassRateByCourse';
import {
  CANDIDATE_SOURCES,
  RESULT_STATUS,
  SESSION_TYPES,
  panel,
  partLabel,
} from './report-meta';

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
    session_type: Object.entries(SESSION_TYPES).map(([value, label]) => ({ value, label })),
    investor: (investors.data?.data ?? []).map((i) => ({
      value: i.id!,
      label: i.full_name ?? i.code ?? i.id!,
    })),
    workflow_step: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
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

  const columns: ServerColumn<ListCandidates200DataItem>[] = [
    {
      id: 'student',
      header: 'Học viên',
      sortKey: 's.full_name',
      cell: (r) => (
        <button
          className="text-left"
          onClick={() => canCard && onPickCard(r.student_id)}
          title={canCard ? 'Xem phiếu thí sinh' : undefined}
        >
          <p className="font-medium hover:underline">{r.student_code ?? '—'}</p>
          <p className="text-xs text-muted-foreground">{r.full_name ?? '—'}</p>
        </button>
      ),
    },
    { id: 'phone', header: 'Liên hệ', cell: (r) => maskStudentIdentity(r.phone) },
    { id: 'cccd', header: 'CCCD', cell: (r) => r.cccd_masked ?? '—' },
    {
      id: 'source',
      header: 'Nguồn',
      cell: (r) => CANDIDATE_SOURCES[r.source] ?? r.source,
    },
    {
      id: 'course',
      header: 'Khoá học',
      sortKey: 'co.code',
      cell: (r) => (
        <div>
          <p className="font-medium">{r.course_code}</p>
          <p className="text-xs text-muted-foreground">{r.course_name}</p>
        </div>
      ),
    },
    { id: 'cls', header: 'Hạng', cell: (r) => r.license_class ?? '—' },
    { id: 'campus', header: 'Cơ sở', cell: (r) => r.campus_code ?? '—' },
    { id: 'inv', header: 'Đối tác', cell: (r) => r.investor_name ?? '—' },
    {
      id: 'step',
      header: 'Bước',
      sortKey: 'e.workflow_step',
      cell: (r) => <StatusBadge label={workflowStepLabel(r.workflow_step)} tone="muted" />,
    },
    {
      id: 'enrolled',
      header: 'Nhập học',
      cell: (r) => <span className="whitespace-nowrap">{fmtDate(r.enrolled_at)}</span>,
    },
    {
      id: 'xc',
      header: 'ĐK thi',
      cell: (r) => (r.exam_candidates === null || r.exam_candidates === undefined ? '—' : r.exam_candidates),
    },
  ];

  return (
    <div className="space-y-3">
      <FilterBar
        list={list}
        specs={[
          { key: 'course_id', label: 'Khoá học', kind: 'select', options: options.course },
          { key: 'license_class', label: 'Hạng', kind: 'select', options: options.license_class },
          { key: 'campus_code', label: 'Cơ sở', kind: 'text', placeholder: 'Mã cơ sở' },
          { key: 'source', label: 'Nguồn hồ sơ', kind: 'select', options: options.source },
          { key: 'investor_id', label: 'Đối tác xe', kind: 'select', options: options.investor },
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
          headers={['Mã HV', 'Họ tên', 'Nguồn', 'Khoá', 'Hạng', 'Bước', 'Nhập học']}
          rows={() =>
            (q.data?.data ?? []).map((r) => [
              r.student_code ?? '',
              r.full_name ?? '',
              CANDIDATE_SOURCES[r.source] ?? r.source,
              r.course_code ?? '',
              r.license_class ?? '',
              workflowStepLabel(r.workflow_step),
              fmtDate(r.enrolled_at),
            ])
          }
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

function ExamResultsTab() {
  const list = useServerList<Record<string, string | undefined>>({
    perPage: 10,
    sort: 'xs.exam_date',
    order: 'desc',
    preferenceKey: 'candidate-results',
  });
  const options = useCommonOptions();
  const q = useExamResults(list.params as ExamResultsParams);
  const perms = useAuthStore((s) => s.permissions);
  const canCard = hasPermission(perms, 'student:read');

  const columns: ServerColumn<ExamResults200DataItem>[] = [
    {
      id: 'student',
      header: 'Thí sinh',
      sortKey: 's.code',
      cell: (r) => (
        <div>
          <p className="font-medium">{r.student_code ?? '—'}</p>
          <p className="text-xs text-muted-foreground">{r.full_name ?? '—'}</p>
        </div>
      ),
    },
    { id: 'sbd', header: 'SBD', cell: (r) => <span className="font-mono text-xs">{r.sbd ?? '—'}</span> },
    {
      id: 'session',
      header: 'Kỳ thi',
      cell: (r) => (
        <div>
          <p className="font-medium">{r.session_code}</p>
          <p className="text-xs text-muted-foreground">
            {SESSION_TYPES[r.session_type] ?? r.session_type}
          </p>
        </div>
      ),
    },
    {
      id: 'date',
      header: 'Ngày thi',
      sortKey: 'xs.exam_date',
      cell: (r) => <span className="whitespace-nowrap">{r.exam_date ? fmtDate(r.exam_date) : '—'}</span>,
    },
    {
      id: 'parts',
      header: 'Phần thi',
      cell: (r) => (
        <span className="text-xs">{(r.exam_parts ?? []).map(partLabel).join(', ') || '—'}</span>
      ),
    },
    {
      id: 'result',
      header: 'Kết quả',
      cell: (r) => (
        <StatusBadge
          label={RESULT_STATUS[r.result_status ?? '']?.label ?? r.result_status ?? '—'}
          tone={RESULT_STATUS[r.result_status ?? '']?.tone ?? 'muted'}
        />
      ),
    },
    { id: 'course', header: 'Khoá', cell: (r) => r.course_code ?? '—' },
    { id: 'cls', header: 'Hạng', cell: (r) => r.license_class ?? '—' },
  ];

  return (
    <div className="space-y-3">
      <FilterBar
        list={list}
        specs={[
          { key: 'course_id', label: 'Khoá học', kind: 'select', options: options.course },
          { key: 'license_class', label: 'Hạng', kind: 'select', options: options.license_class },
          {
            key: 'session_type',
            label: 'Loại kỳ thi',
            kind: 'select',
            options: options.session_type,
          },
          {
            key: 'result_status',
            label: 'Kết quả',
            kind: 'select',
            options: options.result_status,
          },
          { key: 'session_id', label: 'Mã kỳ thi', kind: 'text', placeholder: 'Nhập mã định danh kỳ thi' },
          {
            key: 'student_id',
            label: 'Thí sinh (ID)',
            kind: 'text',
            placeholder: canCard ? 'Nhập mã định danh học viên' : '—',
          },
        ]}
      />
      <ServerTable
        data={q.data?.data}
        meta={q.data?.meta}
        columns={columns}
        rowKey={(r) => r.candidate_id}
        isPending={q.isPending}
        isError={q.isError}
        error={q.error}
        onRetry={() => q.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo tên, mã HV, SBD..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        onResetFilters={list.resetFilters}
        preferenceKey="candidate-results"
      />
    </div>
  );
}

// ---------------- Tab: Tiến độ đào tạo ----------------

function ProgressTab() {
  const list = useServerList<Record<string, string | undefined>>({
    perPage: 10,
    sort: 'e.updated_at',
    order: 'desc',
    preferenceKey: 'candidate-progress',
  });
  const options = useCommonOptions();
  const q = useProgress(list.params as ProgressParams);

  const columns: ServerColumn<Progress200DataItem>[] = [
    {
      id: 'student',
      header: 'Học viên',
      sortKey: 's.code',
      cell: (r) => (
        <div>
          <p className="font-medium">{r.student_code ?? '—'}</p>
          <p className="text-xs text-muted-foreground">{r.full_name ?? '—'}</p>
        </div>
      ),
    },
    {
      id: 'course',
      header: 'Khoá học',
      sortKey: 'co.code',
      cell: (r) => (
        <div>
          <p className="font-medium">{r.course_code}</p>
          <p className="text-xs text-muted-foreground">{r.course_name}</p>
        </div>
      ),
    },
    { id: 'cls', header: 'Hạng', cell: (r) => r.license_class ?? '—' },
    { id: 'campus', header: 'Cơ sở', cell: (r) => r.campus_code ?? '—' },
    {
      id: 'step',
      header: 'Bước',
      sortKey: 'e.workflow_step',
      cell: (r) => <StatusBadge label={workflowStepLabel(r.workflow_step)} tone="muted" />,
    },
    { id: 'cert', header: 'Số CC', cell: (r) => <span className="font-mono text-xs">{r.cert_no ?? '—'}</span> },
    {
      id: 'enrolled',
      header: 'Nhập học',
      cell: (r) => <span className="whitespace-nowrap">{fmtDate(r.enrolled_at)}</span>,
    },
    {
      id: 'updated',
      header: 'Cập nhật',
      cell: (r) => <span className="whitespace-nowrap">{fmtDate(r.updated_at)}</span>,
    },
  ];

  return (
    <div className="space-y-3">
      <FilterBar
        list={list}
        specs={[
          { key: 'course_id', label: 'Khoá học', kind: 'select', options: options.course },
          { key: 'license_class', label: 'Hạng', kind: 'select', options: options.license_class },
          { key: 'campus_code', label: 'Cơ sở', kind: 'text', placeholder: 'Mã cơ sở' },
          { key: 'source', label: 'Nguồn hồ sơ', kind: 'select', options: options.source },
          {
            key: 'workflow_step',
            label: 'Bước quy trình',
            kind: 'select',
            options: options.workflow_step,
          },
        ]}
      />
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
        searchPlaceholder="Tìm theo tên, mã HV..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        onResetFilters={list.resetFilters}
        preferenceKey="candidate-progress"
      />
    </div>
  );
}

// ---------------- Tab: Thống kê ----------------

function BreakdownTable({
  title,
  rows,
}: {
  title: string;
  rows: { key: string; label?: string; count: number }[];
}) {
  return (
    <div className={panel}>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {rows.length ? (
        <table className="w-full text-left text-sm">
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t first:border-0">
                <td className="py-1.5">{r.label ?? r.key}</td>
                <td className="py-1.5 text-right font-semibold">{r.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-sm text-muted-foreground">Chưa có dữ liệu.</p>
      )}
    </div>
  );
}

function SummaryTab() {
  const q = useSummary();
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
      <div className={panel}>
        <div className="flex flex-wrap gap-2">
          {kpis.map((k) => (
            <StatusBadge key={k.label} label={`${k.label}: ${k.value}`} tone={k.tone} />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Mẫu số tỷ lệ đạt = số thí sinh thực tế dự thi (kỳ sát hạch đã diễn ra). Số liệu do
          Số liệu tổng hợp theo điều kiện đã chọn.
        </p>
      </div>
      <PassRateByCourse rows={d.pass_by_course} total={d.pass_total} />
      <div className="grid gap-4 lg:grid-cols-2">
        <BreakdownTable title="Theo khoá học" rows={d.by_course ?? []} />
        <BreakdownTable title="Theo hạng đào tạo" rows={d.by_class ?? []} />
        <BreakdownTable title="Theo bước quy trình" rows={d.by_step ?? []} />
        <BreakdownTable title="Theo nguồn hồ sơ" rows={d.by_source ?? []} />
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
  const card = useCard(studentId ?? '', { query: { enabled: !!studentId } });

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
                    r.student_id === studentId ? 'bg-muted' : ''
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
      {studentId ? (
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
          <h1>Báo cáo thí sinh</h1>
          <p>Tổng hợp thí sinh theo khoá, hạng, cơ sở và nguồn hồ sơ.</p>
        </div>
      </header>
      {items.length > 1 && (
        <Tabs items={items} value={tab} onChange={setTab} label="Chế độ báo cáo thí sinh" />
      )}
      {tab === 'list' && (
        <CandidateListTab
          onPickCard={(id) => {
            setCardStudent(id);
            setTab('card');
          }}
        />
      )}
      {tab === 'results' && <ExamResultsTab />}
      {tab === 'progress' && <ProgressTab />}
      {tab === 'summary' && <SummaryTab />}
      {tab === 'card' && (
        <CardTab studentId={cardStudent} onPick={setCardStudent} />
      )}
    </div>
  );
}
