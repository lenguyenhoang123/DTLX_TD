import { hasPermission, isAggregateOnlyRole, isEntityScopedRole, roleScopeKind } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/shared/Field';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { StatusBadge } from '@/components/features/admin/common';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { useServerList } from '@/hooks/use-server-list';
import { confirmYardBooking, getListYardBookingsQueryKey, payYardVenue, receiveYardFees, useListYardBookings, useYardFeeSummary, yardBookingOptions } from '@/api/endpoints/finance/finance';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import type { YardBookingView, YardOptions } from '@/api/models';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { panel } from '@/components/features/admin/finance/billing-shared';
import { teacherState, yardMoney, yardTime } from '@/components/features/admin/scheduling/yard-bookings/yard-meta';
import { YardCreateDialog } from '@/components/features/admin/scheduling/yard-bookings/YardCreateDialog';
import { YardDetailDialog } from '@/components/features/admin/scheduling/yard-bookings/YardDetailDialog';

export function YardBookingsPage() {
  const list = useServerList<{ course_id?: string; instructor_id?: string; from?: string; to?: string }>({
    perPage: 10,
    sort: 'start_at',
    order: 'asc',
  });
  const query = useListYardBookings(list.params);
  const summary = useYardFeeSummary();
  const perms = useAuthStore((state) => state.permissions);
  const role = useAuthStore((state) => state.user?.role);
  const scoped = isEntityScopedRole(role);
  const staff = !scoped && !isAggregateOnlyRole(role);
  // Theo mẫu: mọi vai trò của trung tâm vào được trang đều dùng được cả ba
  // nút trong dòng; giáo viên chỉ đăng ký, tài khoản chỉ xem thì không có nút.
  const canAct = staff && (hasPermission(perms, 'finance:write') || hasPermission(perms, 'yard:book'));
  const isTeacher = roleScopeKind(role) === 'instructor';
  const canBook = canAct || (isTeacher && hasPermission(perms, 'yard:book'));
  const [busy, setBusy] = useState('');
  const courses = useListCourses(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'course:read') } },
  );
  const instructors = useListInstructors(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'instructor:read') } },
  );
  const [options, setOptions] = useState<YardOptions | null>(null);
  const [detail, setDetail] = useState<YardBookingView | null>(null);
  const s = summary.data?.data;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: getListYardBookingsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/practice-yard/summary'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/transactions'] });
  };
  const run = async (booking: YardBookingView, action: (id: string) => Promise<unknown>, done: string) => {
    if (!booking.schedule_id || busy) return;
    setBusy(booking.schedule_id);
    try {
      await action(booking.schedule_id);
      toast.success(done);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      refresh();
      setBusy('');
    }
  };
  const openForm = async () => {
    if (busy) return;
    setBusy('form');
    try {
      const { data } = await yardBookingOptions();
      if (data?.session) setOptions(data);
      else toast.error('Chưa có kỳ sát hạch sắp tới');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy('');
    }
  };
  const rowButton = (r: YardBookingView, label: string, action: (id: string) => Promise<unknown>, done: string) => (
    <Button variant="outline" size="sm" className="px-2" disabled={!!busy} onClick={() => void run(r, action, done)}>
      {label}
    </Button>
  );
  const paidUp = (r: YardBookingView) => teacherState(yardMoney(r)).tone === 'good';

  const columns: ServerColumn<YardBookingView>[] = [
    { id: 'date', header: 'Ngày', sortKey: 'start_at', cell: (r) => <span className="whitespace-nowrap">{fmtDate(r.start_at)}</span> },
    { id: 'slot', header: 'Ca', cell: (r) => <span className="whitespace-nowrap">{yardTime(r)}</span> },
    { id: 'session', header: 'Kỳ', cell: (r) => <span className="whitespace-nowrap">{r.exam_session_code || '—'}</span> },
    { id: 'instructor', header: 'Giáo viên', cell: (r) => r.instructor_name ?? '—' },
    { id: 'students', header: 'Học viên', cell: (r) => (r.participants ?? []).map((p) => p.full_name).join(', ') || '—' },
    { id: 'hours', header: 'Giờ', cell: (r) => (r.hours ?? 0).toLocaleString('vi-VN') },
    { id: 'fee', header: 'Phí', cell: (r) => <span className="whitespace-nowrap">{fmtMoney(yardMoney(r).expected)}</span> },
    {
      id: 'confirmed',
      header: 'Trạng thái',
      cell: (r) =>
        r.confirmed_at ? <StatusBadge label="Đã xác nhận" tone="good" />
          : canAct ? rowButton(r, 'Xác nhận', confirmYardBooking, 'Đã xác nhận lượt tập')
            : <StatusBadge label="Chờ xác nhận" tone="warn" />,
    },
    {
      id: 'teacher',
      header: 'Giáo viên nộp',
      cell: (r) =>
        canAct && !paidUp(r) ? rowButton(r, 'Đã nhận tiền', receiveYardFees, 'Đã ghi nhận tiền giáo viên nộp')
          : <StatusBadge {...teacherState(yardMoney(r))} />,
    },
    {
      id: 'venue',
      header: 'Nộp TT sát hạch',
      cell: (r) =>
        (r.venue_paid ?? 0) > 0 && (r.venue_outstanding ?? 0) <= 0 ? <StatusBadge label="Đã nộp" tone="good" />
          : canAct && paidUp(r) ? rowButton(r, 'Đã nộp', payYardVenue, 'Đã ghi nhận nộp trung tâm sát hạch')
            : <span className="text-muted-foreground">—</span>,
    },
    // Giáo viên ghi tiền đã thu của từng học viên và khai báo nộp ở đây.
    ...(isTeacher
      ? [{
          id: 'act',
          header: 'Thu tiền',
          cell: (r: YardBookingView) => <Button variant="outline" size="sm" className="px-2" onClick={() => setDetail(r)}>Chi tiết</Button>,
        }]
      : []),
  ];

  return (
    <div className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Giờ tập sân thiết bị sát hạch</h2>
          <p className="text-xs text-muted-foreground">
            Trung tâm đăng ký khung giờ với trung tâm sát hạch; học viên đăng ký qua giáo viên; giáo viên nộp phí cho trung tâm,
            trung tâm nộp lại cho trung tâm sát hạch.
          </p>
        </div>
        {canBook && <Button disabled={!!busy} onClick={() => void openForm()}>Đăng ký giờ tập</Button>}
      </div>
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Lượt đăng ký', (s?.bookings ?? 0).toLocaleString('vi-VN')],
          ['Tổng giờ', (s?.hours ?? 0).toLocaleString('vi-VN')],
          ['Giáo viên chưa nộp', fmtMoney(s?.instructor_unpaid)],
          ...(scoped ? [] : [['Trung tâm chưa nộp trung tâm sát hạch', fmtMoney(s?.venue_outstanding)]]),
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-lg font-semibold">{value}</p>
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
        hideSearch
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
            <Input aria-label="Từ ngày" type="date" className="w-40" value={list.filters.from ?? ''} onChange={(e) => list.setFilter('from', e.target.value || undefined)} />
            <Input aria-label="Đến ngày" type="date" className="w-40" value={list.filters.to ?? ''} onChange={(e) => list.setFilter('to', e.target.value || undefined)} />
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
      {options && <YardCreateDialog options={options} onClose={() => setOptions(null)} onDone={refresh} />}
      {detail && <YardDetailDialog booking={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}