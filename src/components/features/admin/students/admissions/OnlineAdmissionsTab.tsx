import { useMemo, useState } from 'react';
import { Eye, SlidersHorizontal } from 'lucide-react';
import {
  useListAdmissionCampuses,
  useListOnlineAdmissions,
  useListTrainingClasses,
  type ApiOnlineAdmission,
} from '@/api/admissions';
import { downloadOnlineAdmissionsExcel } from '@/api/student-exports';
import { StudentExportMenu } from '@/components/shared/StudentExportMenu';
import { StatusBadge } from '@/components/features/admin/common';
import { AdmissionCatalogConfigDialog } from '@/components/features/admin/students/admissions/AdmissionCatalogConfigDialog';
import {
  admissionStatusBadgeTone,
  OnlineAdmissionReviewDrawer,
} from '@/components/features/admin/students/admissions/OnlineAdmissionReviewDrawer';
import { formatVnDate, formatVnDateTime } from '@/components/features/admissions/admissions-domain';
import { Drawer } from '@/components/shared/Drawer';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Button } from '@/components/ui/button';
import { PersonCell, SearchSelect } from '@/components/ui/premium-controls';
import { useServerList } from '@/hooks/use-server-list';
import { useAuthStore } from '@/stores/auth';
import { useOrgModel } from '@/auth/org-meta';

const STATUS_FILTER_CHOICES: ReadonlyArray<[string, string]> = [
  ['', 'Trạng thái: tất cả'],
  ['PENDING', 'Mới nộp'],
  ['REVIEWING', 'Đang xem xét'],
  ['NEED_SUPPLEMENT', 'Cần bổ sung'],
  ['SUPPLEMENTED', 'Đã bổ sung'],
  ['APPROVED', 'Đã duyệt'],
  ['ENROLLED', 'Đã tiếp nhận'],
  ['REJECTED', 'Từ chối'],
];

export function OnlineAdmissionsTab() {
  const permissions = useAuthStore((s) => s.permissions);
  const school = useOrgModel() === 'SCHOOL_ATTACHED';
  const canExport = permissions.has('data:export');
  const canReview = school ? permissions.has('admission:write') : permissions.has('student:manage');
  const canConfigureCatalog =
    permissions.has('setting:manage') || permissions.has('course:manage');

  const list = useServerList<{ status?: string; campus_code?: string; training_class_code?: string }>({
    perPage: 10,
    sort: 'created_at',
    order: 'desc',
  });

  const query = useListOnlineAdmissions(list.params);
  const campusesQuery = useListAdmissionCampuses();
  const classes = useListTrainingClasses(undefined, school && permissions.has('setting:read'));

  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(false);

  const summary = query.data?.data.summary;
  const campuses = campusesQuery.data?.data ?? [];

  const columns: ServerColumn<ApiOnlineAdmission>[] = useMemo(
    () => [
      {
        id: 'code',
        header: 'Mã hồ sơ',
        sortKey: 'code',
        cell: (row) => <span className="font-mono font-semibold text-slate-800">{row.code}</span>,
      },
      {
        id: 'full_name',
        header: 'Thí sinh',
        sortKey: 'full_name',
        cell: (row) => (
          <div>
            <PersonCell name={row.full_name} />
            <div className="mt-0.5 text-xs text-muted-foreground">
              {row.phone} · CCCD …{row.cccd_number.slice(-4)}
            </div>
          </div>
        ),
      },
      {
        id: 'campus',
        header: 'Cơ sở',
        sortKey: 'campus_code',
        cell: (row) => row.campus?.short_name || row.campus_code || '—',
      },
      {
        id: 'class_course',
        header: 'Hạng & Khoá đăng ký',
        sortKey: 'training_class_code',
        cell: (row) => (
          <div>
            <div className="font-medium text-foreground">
              Hạng {row.training_class_code}
            </div>
            <div className="text-xs text-muted-foreground">
              {row.course_code || row.intake_code
                ? `Khoá ${row.course_code || row.intake_code}`
                : 'Khoá kế tiếp'}
            </div>
          </div>
        ),
      },
      {
        id: 'eligibility',
        header: 'Điều kiện độ tuổi',
        cell: (row) =>
          row.eligibility ? (
            <StatusBadge
              label={
                row.eligibility.passed
                  ? `Đủ ĐK (${row.eligibility.applicant_age}t)`
                  : `Chưa đủ (${row.eligibility.applicant_age}/${row.eligibility.min_age}t)`
              }
              tone={row.eligibility.passed ? 'good' : 'bad'}
            />
          ) : (
            formatVnDate(row.date_of_birth)
          ),
      },
      {
        id: 'docs',
        header: 'Giấy tờ',
        cell: (row) => {
          const count = Object.keys(row.documents ?? {}).length;
          return <span className="text-xs font-medium">{count} mục tệp</span>;
        },
      },
      {
        id: 'status',
        header: 'Trạng thái',
        sortKey: 'status',
        cell: (row) => (
          <div>
            <StatusBadge
              label={row.status_label}
              tone={admissionStatusBadgeTone(row.status)}
            />
            {row.student_code && (
              <div className="mt-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                {row.student_code}
              </div>
            )}
          </div>
        ),
      },
      {
        id: 'created_at',
        header: 'Ngày gửi',
        sortKey: 'created_at',
        cell: (row) => (
          <span className="text-xs text-muted-foreground">
            {formatVnDateTime(row.created_at)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Thao tác',
        cell: (row) => (
          <div className="ui-row-actions">
            <Button
              variant="ghost"
              size="sm"
              className="ops-row-action"
              onClick={() => setReviewingId(row.id)}
            >
              <Eye className="h-4 w-4" />
              {canReview ? 'Xem & Duyệt' : 'Xem'}
            </Button>
          </div>
        ),
      },
    ],
    [canReview],
  );

  const summaryChips: ReadonlyArray<{ key: string; label: string; count: number }> = summary
    ? school ? [
        { key: 'PENDING,SUPPLEMENTED', label: 'Chờ xử lý', count: summary.pending + summary.supplemented },
        { key: 'REVIEWING', label: 'Đang xem xét', count: summary.reviewing },
        { key: 'NEED_SUPPLEMENT', label: 'Chờ thí sinh bổ sung', count: summary.need_supplement },
        { key: 'APPROVED', label: 'Đã duyệt', count: summary.approved },
        { key: 'ENROLLED', label: 'Đã tiếp nhận', count: summary.enrolled },
        { key: 'REJECTED', label: 'Từ chối', count: summary.rejected },
      ] : [
        { key: '', label: 'Tất cả', count: summary.total },
        { key: 'PENDING', label: 'Mới nộp', count: summary.pending },
        { key: 'REVIEWING', label: 'Đang xem xét', count: summary.reviewing },
        { key: 'NEED_SUPPLEMENT', label: 'Cần bổ sung', count: summary.need_supplement },
        { key: 'SUPPLEMENTED', label: 'Đã bổ sung', count: summary.supplemented },
        { key: 'APPROVED', label: 'Đã duyệt', count: summary.approved },
        { key: 'ENROLLED', label: 'Đã tiếp nhận', count: summary.enrolled },
        { key: 'REJECTED', label: 'Từ chối', count: summary.rejected },
      ]
    : [];

  return (
    <div className="space-y-4">
      {summaryChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {summaryChips.map((chip) => {
            const active = (list.filters.status ?? '') === chip.key;
            return (
              <button
                key={chip.key || 'all'}
                type="button"
                onClick={() => list.setFilter('status', chip.key || undefined)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:border-primary'
                }`}
              >
                <span>{chip.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[11px] ${
                    active ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <ServerTable
        data={query.data?.data.items}
        meta={query.data?.data.meta}
        columns={columns}
        preferenceKey="online-admissions-list"
        onResetFilters={list.resetFilters}
        filterKey={JSON.stringify(list.filters)}
        contextActions={(row) => (
          <Button variant="outline" onClick={() => setReviewingId(row.id)}>
            <Eye size={16} />
            {canReview ? 'Xem & Xét duyệt' : 'Xem hồ sơ'}
          </Button>
        )}
        rowKey={(row) => row.id}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm mã OL-xxxx, họ tên, SĐT, CCCD..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48 max-w-full">
              <SearchSelect
                label="Lọc trạng thái"
                value={list.filters.status ?? ''}
                onChange={(v) => list.setFilter('status', v || undefined)}
                choices={(school ? [STATUS_FILTER_CHOICES[0], ['PENDING,SUPPLEMENTED', 'Chờ xử lý'] as const, ...STATUS_FILTER_CHOICES.slice(1)] : STATUS_FILTER_CHOICES).map(([value, label]) => ({ value, label }))}
              />
            </div>
            <div className="w-48 max-w-full">
              <SearchSelect
                label="Lọc cơ sở ghi danh"
                value={list.filters.campus_code ?? ''}
                onChange={(v) => list.setFilter('campus_code', v || undefined)}
                choices={[
                  { value: '', label: 'Cơ sở: tất cả' },
                  ...campuses.map((c) => ({
                    value: c.code,
                    label: `${c.code} — ${c.short_name}`,
                  })),
                ]}
              />
            </div>
            {school && <div className="w-48 max-w-full">
              <SearchSelect label="Lọc hạng" value={list.filters.training_class_code ?? ''}
                onChange={(v) => list.setFilter('training_class_code', v || undefined)}
                choices={[{value:'',label:'Hạng: tất cả'},...(classes.data?.data??[]).map(c=>({value:c.code,label:c.short_label||c.name}))]} />
            </div>}
            {canExport && <StudentExportMenu
              onExport={async (bundle) => {
                await downloadOnlineAdmissionsExcel(
                  {
                    search: list.searchInput.trim() || undefined,
                    status: list.filters.status,
                    campus_code: list.filters.campus_code,
                    training_class_code: list.filters.training_class_code,
                  },
                  bundle,
                );
              }}
            />}
            {canConfigureCatalog && (
              <Button variant="outline" onClick={() => setConfigOpen(true)}>
                <SlidersHorizontal size={15} />
                Cấu hình hạng &amp; cơ sở tuyển sinh
              </Button>
            )}
          </div>
        }
      />

      <Drawer
        open={Boolean(reviewingId)}
        onOpenChange={(open) => !open && setReviewingId(null)}
        title="Chi tiết & Xét duyệt hồ sơ tuyển sinh trực tuyến"
      >
        {reviewingId && <OnlineAdmissionReviewDrawer admissionId={reviewingId} />}
      </Drawer>

      {configOpen && <AdmissionCatalogConfigDialog onClose={() => setConfigOpen(false)} />}
    </div>
  );
}
