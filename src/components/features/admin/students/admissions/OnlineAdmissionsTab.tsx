import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { useMemo, useState } from 'react';
import { Eye, SlidersHorizontal, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { canAccessUserPage, isAggregateOnlyRole } from '@/auth/permissions';
import { adminPagePath } from '@/configs/app-routes';
import {
  useListAdmissionCampuses,
  useListOnlineAdmissions,
  useListTrainingClasses,
  usePublicAdmissionCatalog,
  type ApiAdmissionDocSpec,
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

/** URL ?overdue=1 (hoặc =true) → bật lọc "tồn quá 3 ngày". */
export function overdueFilterFromSearch(raw: string | null): boolean | undefined {
  return raw === '1' || raw === 'true' ? true : undefined;
}

/** Bỏ tham số overdue khỏi URL khi người dùng bấm "Bỏ lọc". */
export function clearOverdueSearch(search: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(search);
  next.delete('overdue');
  return next;
}

/** Số ngày tồn tối đa theo quy tắc máy chủ (summary.overdue): chỉ hồ sơ
 * Mới nộp/Đã bổ sung tạo trước hơn 3 ngày mới là tồn quá hạn, đúng 3 ngày
 * thì chưa quá hạn. */
export const ADMISSION_OVERDUE_DAYS = 3;

const ADMISSION_FINAL_STATUSES: ReadonlySet<string> = new Set(['APPROVED', 'ENROLLED', 'REJECTED']);

export interface RequiredAdmissionDoc {
  docType: string;
  label: string;
}

export function isAdmissionOverdue(
  row: Pick<ApiOnlineAdmission, 'status' | 'created_at'>,
  now: Date = new Date(),
): boolean {
  if (row.status !== 'PENDING' && row.status !== 'SUPPLEMENTED') return false;
  const createdAt = new Date(row.created_at).getTime();
  if (Number.isNaN(createdAt)) return false;
  return createdAt < now.getTime() - ADMISSION_OVERDUE_DAYS * 86_400_000;
}

function hasAdmissionDoc(row: ApiOnlineAdmission, docType: string): boolean {
  const entry = row.documents?.[docType];
  return Boolean(entry?.file_key || entry?.files?.length);
}

/** Giấy tờ bắt buộc của hồ sơ theo cấu hình tuyển sinh đang áp dụng:
 * ô luôn bắt buộc, cộng ô bắt buộc riêng cho hồ sơ nâng hạng. */
export function requiredAdmissionDocs(
  specs: readonly ApiAdmissionDocSpec[],
  row: Pick<ApiOnlineAdmission, 'eligibility' | 'existing_license_class'>,
): RequiredAdmissionDoc[] {
  const isUpgrade = Boolean(row.eligibility?.is_upgrade || row.existing_license_class);
  return specs
    .filter((s) => s.always_required || (s.upgrade_required && isUpgrade))
    .map((s) => ({ docType: s.doc_type, label: s.label }));
}

export function admissionDocProgress(
  row: ApiOnlineAdmission,
  specs: readonly ApiAdmissionDocSpec[],
): { present: number; total: number; missingLabels: string[] } {
  const required = requiredAdmissionDocs(specs, row);
  const missingLabels = required.filter((d) => !hasAdmissionDoc(row, d.docType)).map((d) => d.label);
  return { present: required.length - missingLabels.length, total: required.length, missingLabels };
}

export interface AdmissionRowWarning {
  tone: 'bad' | 'warn';
  text: string;
}

/** Nhãn cảnh báo trên từng dòng. Hồ sơ đã xong (đã duyệt/tiếp nhận/từ chối)
 * không mang nhãn nào, đặc biệt không gắn nhãn tồn quá hạn. */
export function admissionWarnings(
  row: ApiOnlineAdmission,
  specs: readonly ApiAdmissionDocSpec[] | undefined,
  now: Date = new Date(),
): AdmissionRowWarning[] {
  if (ADMISSION_FINAL_STATUSES.has(row.status)) return [];
  const warnings: AdmissionRowWarning[] = [];
  const missingLabels = specs?.length ? admissionDocProgress(row, specs).missingLabels : [];
  for (const label of missingLabels) {
    warnings.push({ tone: 'warn', text: `Thiếu ${label}` });
  }
  if (row.eligibility && !row.eligibility.passed) {
    warnings.push({
      tone: 'bad',
      text: row.eligibility.is_upgrade ? 'Chưa đủ điều kiện nâng hạng' : 'Chưa đủ điều kiện tuổi',
    });
  }
  if (isAdmissionOverdue(row, now)) {
    warnings.push({ tone: 'bad', text: 'Tồn quá hạn — cần gọi thí sinh' });
  }
  return warnings;
}

export function OnlineAdmissionsTab() {
  const role = useAuthStore((s) => s.user?.role);
  if (isAggregateOnlyRole(role)) return null;
  return <OnlineAdmissionsList />;
}

function OnlineAdmissionsList() {
  const permissions = useAuthStore((s) => s.permissions);
  const user = useAuthStore((s) => s.user);
  const school = useOrgModel() === 'SCHOOL_ATTACHED';
  // Chưa tải được cấu hình giấy tờ thì không kết luận hồ sơ thiếu gì.
  const docSpecs = usePublicAdmissionCatalog().data?.data.doc_slots;
  const canOpenSettings = canAccessUserPage(user, 'settings', permissions, school ? 'SCHOOL_ATTACHED' : 'INDEPENDENT');
  const [searchParams, setSearchParams] = useSearchParams();
  const canExport = permissions.has('data:export');
  const canReview = school ? permissions.has('admission:write') : permissions.has('student:manage');
  const canConfigureCatalog =
    permissions.has('setting:manage') || permissions.has('course:manage');

  const list = useServerList<{
    status?: string;
    campus_code?: string;
    training_class_code?: string;
    overdue?: boolean;
  }>({
    perPage: 10,
    sort: 'created_at',
    order: 'desc',
    // Deep-link ?overdue=1 (từ ô "Tồn quá 3 ngày") bật sẵn bộ lọc.
    filters: { overdue: overdueFilterFromSearch(searchParams.get('overdue')) },
  });

  const query = useListOnlineAdmissions(list.params);
  const campusesQuery = useListAdmissionCampuses();
  const classes = useListTrainingClasses(undefined, school && permissions.has('setting:read'));

  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(false);

  const summary = query.data?.data.summary;
  const campuses = campusesQuery.data?.data ?? [];

  const clearOverdue = () => {
    list.setFilter('overdue', undefined);
    setSearchParams(clearOverdueSearch(searchParams), { replace: true });
  };

  const columns: ServerColumn<ApiOnlineAdmission>[] = useMemo(
    () => [
      {
        id: 'code',
        header: 'Mã hồ sơ',
        sortKey: 'code',
        cell: (row) => (
          <div>
            <span className="font-mono font-semibold text-slate-800">{row.code}</span>
            <div className="text-xs text-muted-foreground">Gửi {formatVnDateTime(row.created_at)}</div>
          </div>
        ),
      },
      {
        id: 'full_name',
        header: 'Thí sinh',
        sortKey: 'full_name',
        cell: (row) => (
          <div>
            <PersonCell name={row.full_name} />
            <div className="mt-0.5 text-xs text-muted-foreground">
              CCCD {maskStudentIdentity(row.cccd_number)}
              {row.eligibility?.applicant_age != null
                ? ` · ${row.eligibility.applicant_age} tuổi`
                : row.date_of_birth ? ` · ${formatVnDate(row.date_of_birth)}` : ''}
            </div>
          </div>
        ),
      },
      {
        id: 'phone',
        header: 'Điện thoại',
        cell: (row) => maskStudentIdentity(row.phone) || '—',
      },
      {
        id: 'class_course',
        header: 'Cơ sở, hạng, khoá',
        sortKey: 'training_class_code',
        cell: (row) => (
          <div>
            <div className="font-medium text-foreground">
              {[row.campus?.short_name || row.campus_code, `hạng ${row.training_class_code}`].filter(Boolean).join(' · ')}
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
        id: 'docs',
        header: 'Ảnh',
        cell: (row) => {
          if (!docSpecs?.length) {
            return <Button variant="ghost" size="sm" onClick={() => setReviewingId(row.id)}>Xem ảnh</Button>;
          }
          const { present, total } = admissionDocProgress(row, docSpecs);
          if (row.status === 'ENROLLED') {
            return (
              <div className="flex flex-wrap items-center gap-1">
                <StatusBadge label="Đã chuyển" tone="good" />
                {present > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => setReviewingId(row.id)}>Xem ảnh</Button>
                )}
              </div>
            );
          }
          if (present > 0) {
            return (
              <Button variant="ghost" size="sm" onClick={() => setReviewingId(row.id)}>
                Xem ảnh ({present}/{total})
              </Button>
            );
          }
          return (
            <div className="flex flex-wrap items-center gap-1">
              <span className="font-mono text-xs">
                {present}/{total}
              </span>
              <StatusBadge label="Thiếu ảnh" tone="warn" />
            </div>
          );
        },
      },
      {
        id: 'warnings',
        header: 'Cần chú ý',
        cell: (row) => {
          const warnings = admissionWarnings(row, docSpecs);
          return warnings.length ? (
            <ul className="space-y-0.5 text-xs font-medium">
              {warnings.map((w) => (
                <li key={w.text} className={w.tone === 'bad' ? 'text-destructive' : 'text-warning'}>{w.text}</li>
              ))}
            </ul>
          ) : (
            <span className="text-muted-foreground">—</span>
          );
        },
      },
      {
        id: 'transfer',
        header: 'Phần mềm nghiệp vụ',
        cell: (row) => row.status === 'ENROLLED' && row.enrollment_id
          ? <StatusBadge label="Đã tạo ghi danh" tone="good" />
          : <span className="text-muted-foreground">Chưa chuyển</span>,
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
              <div className="mt-0.5 font-mono text-[11px] font-semibold text-primary">
                {row.student_code}
              </div>
            )}
          </div>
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
    [canReview, docSpecs],
  );

  const summaryChips: ReadonlyArray<{ key: string; label: string; count: number }> = summary
    ? [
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
      <div className="flex flex-wrap items-center gap-2">
        {canOpenSettings && (
          <Button asChild variant="outline"><Link to={`${adminPagePath('settings')}?tab=admissions`}>Cấu hình tuyển sinh</Link></Button>
        )}
        <Button asChild variant="outline"><a href="/tuyen-sinh#thong-bao-tuyen-sinh" target="_blank" rel="noreferrer">Thông báo tuyển sinh</a></Button>
        <Button variant="outline" onClick={async () => {
          try {
            await navigator.clipboard.writeText(new URL('/tuyen-sinh', window.location.origin).href);
            toast.success('Đã sao chép đường dẫn nộp hồ sơ');
          } catch {
            toast.error('Không thể sao chép đường dẫn');
          }
        }}>Sao chép link</Button>
        <Button asChild variant="outline"><a href="/tuyen-sinh" target="_blank" rel="noreferrer">Mở trang</a></Button>
        {canExport && <StudentExportMenu onExport={(bundle) => downloadOnlineAdmissionsExcel({
          search: list.searchInput.trim() || undefined,
          status: list.filters.status,
          campus_code: list.filters.campus_code,
          training_class_code: list.filters.training_class_code,
          overdue: list.filters.overdue,
        }, bundle)} />}
      </div>
      {list.filters.overdue && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
          <span>Đang lọc: hồ sơ tồn quá 3 ngày</span>
          <Button variant="ghost" size="sm" onClick={clearOverdue}>
            <X size={14} /> Bỏ lọc
          </Button>
        </div>
      )}
      {summary && (
        <p className="text-sm">
          7 ngày qua: <b>{summary.new_7_days}</b> hồ sơ mới.
        </p>
      )}
      {summaryChips.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-2">
          {summaryChips.map((chip) => {
            const active = (list.filters.status ?? '') === chip.key;
            return (
              <button
                key={chip.key || 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => list.setFilter('status', chip.key || undefined)}
                className={`flex min-h-16 flex-col items-start justify-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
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
          <button
            type="button"
            title="Mới nộp + Đã bổ sung"
            aria-pressed={(list.filters.status ?? '') === 'PENDING,SUPPLEMENTED'}
            onClick={() => list.setFilter('status', 'PENDING,SUPPLEMENTED')}
            className={`flex min-h-16 flex-col items-start justify-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
              (list.filters.status ?? '') === 'PENDING,SUPPLEMENTED'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:border-primary'
            }`}
          >
            <span>Chờ xử lý</span>
            <span
              className={`rounded-full px-1.5 py-0.2 font-mono text-[11px] ${
                (list.filters.status ?? '') === 'PENDING,SUPPLEMENTED'
                  ? 'bg-white/20 text-white'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {(summary?.pending ?? 0) + (summary?.supplemented ?? 0)}
            </span>
          </button>
          <button
            type="button"
            title={`Hơn ${ADMISSION_OVERDUE_DAYS} ngày chưa xử lý`}
            aria-pressed={Boolean(list.filters.overdue)}
            onClick={() => (list.filters.overdue ? clearOverdue() : list.setFilter('overdue', true))}
            className={`flex min-h-16 flex-col items-start justify-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
              list.filters.overdue
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:border-primary'
            }`}
          >
            <span>Tồn quá hạn</span>
            <span
              className={`rounded-full px-1.5 py-0.2 font-mono text-[11px] ${
                list.filters.overdue ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'
              }`}
            >
              {summary?.overdue ?? 0}
            </span>
          </button>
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
                choices={STATUS_FILTER_CHOICES.map(([value, label]) => ({ value, label }))}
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
            {canConfigureCatalog && (
              <Button variant="outline" onClick={() => setConfigOpen(true)}>
                <SlidersHorizontal size={15} />
                Cấu hình hạng &amp; cơ sở tuyển sinh
              </Button>
            )}
          </div>
        }
      />

      <p className="text-sm text-muted-foreground">
        Đặt đường dẫn nộp hồ sơ lên fanpage và Zalo của trung tâm, in mã QR của đường dẫn trên tờ
        rơi và bảng thông báo để người học tự quét mã, mở trang nộp hồ sơ và gửi hồ sơ.
      </p>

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
