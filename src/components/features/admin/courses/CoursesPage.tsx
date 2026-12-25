import { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { useServerList } from '@/hooks/use-server-list';
import { useDeepLinkParam } from '@/hooks/use-deep-link';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useDeleteCourse, useListCourses } from '@/api/endpoints/courses/courses';
import { useSummary } from '@/api/endpoints/reports/reports';
import type { Course } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';
import { courseStage, planLines, report1State } from '@/components/features/admin/courses/course-progress';
import { useTrainingClassOptions } from '@/components/features/admin/courses/useLicenseClasses';
import { CourseFormDialog } from '@/components/features/admin/courses/CourseFormDialog';
import { CourseDetail, type CourseTab } from '@/components/features/admin/courses/CourseDetail';
import { PassRateByCourse } from '@/components/features/admin/reports/candidates/PassRateByCourse';
import { useAuthStore } from '@/stores/auth';
import { hasPermission } from '@/auth/permissions';

export default function CoursesPage({ mode = 'courses' }: { mode?: 'courses' | 'report1' }) {
  const list = useServerList<{
    status?: string;
    license_class?: string;
    campus_code?: string;
    quota_locked?: string;
  }>({ perPage: 10, sort: 'code' });
  const query = useListCourses(list.params);
  const { options: classOptions, campuses } = useTrainingClassOptions(list.filters.campus_code);
  const campusByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const cp of campuses) {
      map.set(cp.code.toUpperCase(), `${cp.code} — ${cp.short_name}`);
    }
    return map;
  }, [campuses]);
  const classLabelByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const opt of classOptions) {
      map.set(
        opt.code.toUpperCase(),
        opt.shortLabel && opt.shortLabel.toUpperCase() !== opt.code.toUpperCase()
          ? `${opt.code} (${opt.shortLabel})`
          : opt.code,
      );
    }
    return map;
  }, [classOptions]);
  const [form, setForm] = useState<Course | 'new' | null>(null);
  const [viewing, setViewing] = useState<{ id: string; tab: CourseTab } | null>(null);
  const defaultTab: CourseTab = mode === 'report1' ? 'report1' : 'info';
  useDeepLinkParam('course', (id) => setViewing(id ? { id, tab: defaultTab } : null));
  const [deleting, setDeleting] = useState<Course | null>(null);
  const del = useDeleteCourse();
  const perms = useAuthStore((s) => s.permissions);
  const canReport = hasPermission(perms, 'report:read');
  const summary = useSummary(undefined, { query: { enabled: canReport } });

  const columns: ServerColumn<Course>[] = useMemo(() => {
    const open = (c: Course, tab: CourseTab) => c.id && setViewing({ id: c.id, tab });
    return [
      {
        id: 'code',
        header: 'Khoá',
        sortKey: 'code',
        cell: (c) => (
          <div>
            <b>{c.name || c.code}</b>
            {c.name && c.name !== c.code && <div className="text-xs text-muted-foreground">{c.code}</div>}
            {c.official_code && (
              <div className="text-xs text-muted-foreground">{c.official_code}</div>
            )}
          </div>
        ),
      },
      {
        id: 'class',
        header: 'Hạng',
        sortKey: 'license_class',
        cell: (c) => (
          <div>
            {c.license_class
              ? classLabelByCode.get(c.license_class.toUpperCase()) ?? c.license_class
              : '—'}
            <div className="text-xs text-muted-foreground">
              {c.campus_code
                ? campusByCode.get(c.campus_code.toUpperCase()) ?? c.campus_code
                : 'Mọi cơ sở'}
            </div>
          </div>
        ),
      },
      {
        id: 'dates',
        header: 'Khai giảng – bế giảng',
        cell: (c) => (
          <div>
            <span className="whitespace-nowrap">
              {fmtDate(c.start_date)} –<br />
              {fmtDate(c.end_date)}
            </span>
            {c.duration_exceeds_limit && c.max_days != null && (
              <div className="mt-1 text-xs text-destructive">Dài hơn {c.max_days} ngày cho phép</div>
            )}
          </div>
        ),
      },
      {
        id: 'target',
        header: 'Học viên',
        sortKey: 'target_students',
        cell: (c) => (
          <div>
            <span className="whitespace-nowrap font-medium">
              {c.enrolled_total ?? '—'} / {c.target_students ?? '—'}
            </span>
            <div className="text-xs text-muted-foreground">
              {c.quota_locked ? 'Đã chốt lưu lượng' : 'Chưa chốt lưu lượng'}
            </div>
          </div>
        ),
      },
      {
        id: 'plan',
        header: 'Kế hoạch đào tạo',
        cell: (c) => {
          const lines = planLines(c.training_plan?.stages);
          return lines.length ? (
            <div className="whitespace-nowrap text-xs leading-5">
              {lines.map((line) => <div key={line}>{line}</div>)}
            </div>
          ) : (
            <StatusBadge label="Chưa lập" tone="warn" />
          );
        },
      },
      {
        id: 'report1',
        header: 'Báo cáo 1',
        cell: (c) => {
          const { note, ...badge } = report1State(c);
          return (
            <div>
              <StatusBadge {...badge} />
              {note && <div className="mt-1 text-xs text-muted-foreground">{note}</div>}
            </div>
          );
        },
      },
      { id: 'status', header: 'Trạng thái', cell: (c) => <StatusBadge {...courseStage(c)} /> },
      {
        id: 'course-tabs',
        header: 'Mở',
        cell: (c) => (
          <div className="flex flex-col items-stretch gap-1">
            <Button variant="outline" size="sm" className="px-2" disabled={!c.id} onClick={() => open(c, 'plan')}>
              Kế hoạch
            </Button>
            {canReport && (
              <Button variant="outline" size="sm" className="px-2" disabled={!c.id} onClick={() => open(c, 'report1')}>
                Báo cáo 1
              </Button>
            )}
          </div>
        ),
      },
      {
        id: 'actions',
        header: 'Thao tác',
        cell: (c) => (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Chi tiết"
              aria-label="Chi tiết"
              onClick={() => open(c, defaultTab)}
            >
              <Eye className="h-4 w-4" />
            </Button>
            <Can permission="course:manage">
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Chỉnh sửa"
                aria-label="Chỉnh sửa"
                onClick={() => setForm(c)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Xoá"
                aria-label="Xoá"
                onClick={() => setDeleting(c)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </Can>
          </div>
        ),
      },
    ];
  }, [campusByCode, classLabelByCode, canReport, defaultTab]);

  return (
    <section>
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">
            {mode === 'report1' ? 'Báo cáo 1' : 'Khoá học – báo cáo 1'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === 'report1'
              ? 'Rà soát danh sách học viên và lập Báo cáo 1. Xem hạn của từng khóa ở cột Báo cáo 1.'
              : 'Theo dõi kế hoạch đào tạo và lập Báo cáo 1 gửi Sở Xây dựng. Xem hạn của từng khóa ở cột Báo cáo 1.'}
          </p>
        </div>
        {mode !== 'report1' && (
          <Can permission="course:manage">
            <Button onClick={() => setForm('new')}>
              <Plus className="h-4 w-4" />
              Thêm khoá học
            </Button>
          </Can>
        )}
      </header>
      <ServerTable
        data={query.data?.data}
        meta={query.data?.meta}
        columns={columns}
        rowKey={(c) => c.id ?? c.code ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo mã, mã chính thức, tên khoá..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        toolbar={
          <div className="flex flex-wrap gap-2">
            {campuses.length > 0 && (
              <Select
                value={list.filters.campus_code ?? ''}
                onChange={(e) => {
                  const nextCampus = e.target.value || undefined;
                  list.setFilter('campus_code', nextCampus);
                  if (nextCampus && list.filters.license_class) {
                    const cp = campuses.find(
                      (item) => item.code.toUpperCase() === nextCampus.toUpperCase(),
                    );
                    if (
                      cp?.class_codes &&
                      !cp.class_codes.some(
                        (cls) =>
                          cls.toUpperCase() === (list.filters.license_class ?? '').toUpperCase(),
                      )
                    ) {
                      list.setFilter('license_class', undefined);
                    }
                  }
                }}
                aria-label="Lọc cơ sở đào tạo"
                className="w-48"
              >
                <option value="">Mọi cơ sở</option>
                {campuses.map((cp) => (
                  <option key={cp.code} value={cp.code}>
                    {cp.code} — {cp.short_name}
                  </option>
                ))}
              </Select>
            )}
            <Select
              value={list.filters.license_class ?? ''}
              onChange={(e) => list.setFilter('license_class', e.target.value || undefined)}
              aria-label="Lọc hạng đào tạo"
              className="w-44"
            >
              <option value="">Mọi hạng</option>
              {classOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.shortLabel && opt.shortLabel.toUpperCase() !== opt.code.toUpperCase()
                    ? `${opt.code} — ${opt.shortLabel}`
                    : opt.code}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || undefined)}
              aria-label="Lọc trạng thái"
              className="w-36"
            >
              <option value="">Mọi trạng thái</option>
              <option value="OPEN">Đang mở</option>
              <option value="CLOSED">Đã đóng</option>
            </Select>
            <Select
              value={list.filters.quota_locked ?? ''}
              onChange={(e) =>
                list.setFilter('quota_locked', e.target.value || undefined)
              }
              aria-label="Lọc chốt lưu lượng"
              className="w-40"
            >
              <option value="">Lưu lượng: tất cả</option>
              <option value="true">Đã chốt</option>
              <option value="false">Chưa chốt</option>
            </Select>
          </div>
        }
      />

      <p className="mt-3 text-xs text-muted-foreground">
        Báo cáo 1 lập theo mẫu báo cáo đăng ký khoá đào tạo (Mẫu số 1, 2 Phụ lục II, VBHN 27/VBHN-BXD). Đối chiếu mẫu
        hiện hành trước khi gửi.
      </p>

      {canReport && summary.data?.data ? (
        <div className="mt-4">
          <PassRateByCourse
            rows={summary.data.data.pass_by_course}
            total={summary.data.data.pass_total}
          />
        </div>
      ) : null}

      {form !== null && <CourseFormDialog course={form} onClose={() => setForm(null)} />}

      <FormDialog
        open={!!viewing}
        onOpenChange={(open) => !open && setViewing(null)}
        title="Chi tiết khoá học"
        className="max-w-5xl"
      >
        {viewing && <CourseDetail courseId={viewing.id} initialTab={viewing.tab} />}
      </FormDialog>

      <ConfirmDialog
        confirmLabel="Xóa khóa học"
        tone="destructive"
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Xoá khoá ${deleting?.code ?? ''}?`}
        description="Không thể xoá khi khoá học đã có học viên ghi danh, đã chốt lưu lượng hoặc đã nộp Báo cáo 1."
        pending={del.isPending}
        onConfirm={async () => {
          if (!deleting?.id) return;
          try {
            await del.mutateAsync({ id: deleting.id });
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/courses'] });
            setDeleting(null);
            toast.success('Đã xoá khoá');
          } catch (err) {
            setDeleting(null);
            toast.error(getErrorMessage(err));
          }
        }}
      />
    </section>
  );
}