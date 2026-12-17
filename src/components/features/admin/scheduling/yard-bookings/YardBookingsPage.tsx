import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { useMemo, useState } from 'react';
import { Eye, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/shared/Field';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { useServerList } from '@/hooks/use-server-list';
import { useListYardBookings, useYardFeeSummary } from '@/api/endpoints/finance/finance';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import type { YardBookingView } from '@/api/models';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { panel } from '@/components/features/admin/finance/billing-shared';
import { SHIFTS } from '@/components/features/admin/scheduling/yard-bookings/yard-meta';
import { YardCreateDialog } from '@/components/features/admin/scheduling/yard-bookings/YardCreateDialog';
import { YardDetailDialog } from '@/components/features/admin/scheduling/yard-bookings/YardDetailDialog';

export function YardBookingsPage() {
  const list = useServerList<{ course_id?: string; instructor_id?: string; from?: string; to?: string }>({
    perPage: 10,
  });
  const query = useListYardBookings(list.params);
  const summary = useYardFeeSummary();
  const perms = useAuthStore((s2) => s2.permissions);
  const courses = useListCourses(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'course:read') } },
  );
  const instructors = useListInstructors(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'instructor:read') } },
  );
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<YardBookingView | null>(null);
  const courseName = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of courses.data?.data ?? [])
      if (c.id) m.set(c.id, c.name ? `${c.name} (${c.code})` : (c.code ?? ''));
    return m;
  }, [courses.data]);
  const s = summary.data?.data;

  const columns: ServerColumn<YardBookingView>[] = [
    {
      id: 'date',
      header: 'Ngày / ca',
      cell: (r) => (
        <span>
          {fmtDate(r.start_at)}
          <span className="block text-xs text-muted-foreground">
            {SHIFTS[r.shift ?? ''] ?? r.shift} · {r.hours}h
          </span>
        </span>
      ),
    },
    {
      id: 'course',
      header: 'Khóa',
      cell: (r) => (r.course_id ? courseName.get(r.course_id) : undefined) ?? r.course_code ?? '—',
    },
    { id: 'instructor', header: 'Giáo viên', cell: (r) => r.instructor_name ?? '—' },
    { id: 'count', header: 'HV', cell: (r) => (r.participants ?? []).length },
    {
      id: 'expected',
      header: 'Phải thu',
      cell: (r) => fmtMoney((r.participants ?? []).reduce((n, p) => n + (p.expected ?? 0), 0)),
    },
    {
      id: 'remitted',
      header: 'Đã nộp TT',
      cell: (r) => fmtMoney((r.participants ?? []).reduce((n, p) => n + (p.remitted ?? 0), 0)),
    },
    {
      id: 'act',
      header: 'Thao tác',
      cell: (r) => (
        <Button variant="outline" size="sm" onClick={() => setDetail(r)}>
          <Eye size={14} /> Chi tiết
        </Button>
      ),
    },
  ];

  return (
    <div className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Giờ tập sân sát hạch</h2>
          <p className="text-xs text-muted-foreground">
            Tiền tập sân 3 chặng — chỉ khoản GV nộp trung tâm tính thực thu.
          </p>
        </div>
        <Can permission="finance:write">
          <Button onClick={() => setCreating(true)}>
            <Plus size={14} /> Đăng ký giờ tập
          </Button>
        </Can>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          ['Phải thu', s?.expected],
          ['GV đã thu hộ', s?.collected],
          ['Đã nộp TT (thực thu)', s?.remitted],
          ['Chờ XN nộp', (s?.remitted_declared ?? 0) - (s?.remitted ?? 0)],
          ['HV còn nợ', s?.student_debt],
          ['GV còn giữ', s?.instructor_debt],
        ].map(([label, v]) => (
          <div key={label as string} className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-lg font-semibold">{fmtMoney(v as number | undefined)}</p>
          </div>
        ))}
      </div>
      <ServerTable
        data={query.data?.data ?? []}
        meta={query.data?.meta}
        columns={columns}
        rowKey={(r) => r.schedule_id ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        toolbar={
          <>
            <Select
              value={list.filters.course_id ?? ''}
              onChange={(e) => list.setFilter('course_id', e.target.value || undefined)}
            >
              <option value="">Mọi khóa</option>
              {(courses.data?.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.instructor_id ?? ''}
              onChange={(e) => list.setFilter('instructor_id', e.target.value || undefined)}
            >
              <option value="">Mọi giáo viên</option>
              {(instructors.data?.data ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.code} — {i.full_name}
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
      {creating && <YardCreateDialog onClose={() => setCreating(false)} />}
      {detail && <YardDetailDialog booking={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}