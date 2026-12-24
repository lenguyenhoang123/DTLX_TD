import { useQuery } from '@tanstack/react-query';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { useDashboardMe } from '@/api/endpoints/dashboard/dashboard';
import { getListSchedulesQueryKey, listSchedules } from '@/api/endpoints/schedules/schedules';
import { useListEnrollments } from '@/api/endpoints/enrollments/enrollments';
import type { StudentDashboard } from '@/api/models';
import { PhonePortal, PortalCard } from '@/components/features/admin/PortalPresentation';
import { WeekSchedule } from '@/components/features/admin/portals/portal-schedule';
import { weekRange } from '@/components/features/admin/portals/portal-schedule-text';
import { addDays, vnDay } from '@/components/features/admin/scheduling/schedule-meta';
import { vnToday } from '@/components/features/admin/vehicles/vehicle-meta';
import { EnrollmentCard } from './EnrollmentCard';

export function MyLearningPage() {
  const me = useDashboardMe();
  const dash = me.data?.data as StudentDashboard | undefined;
  const enrollments = useListEnrollments({ per_page: 20, sort: 'created_at', order: 'desc' });
  const today = vnToday();
  const schedules = useQuery({
    queryKey: [...getListSchedulesQueryKey(), 'my-learning', today],
    queryFn: () => fetchAllFiltered((page) => listSchedules({ ...page, sort: 'start_at', from: addDays(today, -1), to: addDays(today, 60) })),
  });
  const items = schedules.data?.rows ?? [];
  const week = weekRange();
  // Đợt chạy DAT kéo dài nhiều ngày nên đứng ở thẻ riêng, không vào lịch tuần.
  const lessons = items.filter((s) => {
    const day = s.start_at ? vnDay(s.start_at) : '';
    return !(s.schedule_type === 'DAT' && s.plan_id) && day >= week.from && day <= week.to;
  });
  const rows = enrollments.data?.data ?? [];

  return (
    <PhonePortal>
      {enrollments.isPending ? <Loading />
        : enrollments.isError ? <p role="alert" className="text-sm text-destructive">{getErrorMessage(enrollments.error)}</p>
        : !rows.length ? <EmptyState title="Chưa có khoá học" />
        : rows.map((e) => (
          <EnrollmentCard key={e.id} e={e} datSlots={items.filter((s) => s.schedule_type === 'DAT' && s.plan_id &&
            vnDay(s.end_at ?? s.start_at ?? 0) >= today && s.participants?.some((p) => p.enrollment_id === e.id))} />
        ))}
      <PortalCard title="Liên hệ trung tâm">
        <p className="text-sm">
          {dash?.center_name || 'Trung tâm'}
          {dash?.center_phone && <><br />Điện thoại: <a className="text-primary hover:underline" href={`tel:${dash.center_phone}`}>{dash.center_phone}</a></>}
          {dash?.instructor_name && <><br />Giáo viên: {dash.instructor_name}{dash.instructor_phone && <> · <a className="text-primary hover:underline" href={`tel:${dash.instructor_phone}`}>{dash.instructor_phone}</a></>}</>}
        </p>
      </PortalCard>
      <WeekSchedule title="Lịch học 7 ngày tới" items={lessons} isPending={schedules.isPending} error={schedules.error} />
    </PhonePortal>
  );
}
