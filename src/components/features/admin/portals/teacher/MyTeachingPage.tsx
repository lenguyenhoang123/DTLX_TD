import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Loading } from '@/components/shared/Feedback';
import { Can } from '@/auth/PermissionGuard';
import { getErrorMessage } from '@/utils/error';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { useAuthStore } from '@/stores/auth';
import { getListStudentsQueryKey, listStudents } from '@/api/endpoints/students/students';
import { useDashboardMe } from '@/api/endpoints/dashboard/dashboard';
import { getListSchedulesQueryKey, listSchedules } from '@/api/endpoints/schedules/schedules';
import { useListDocuments } from '@/api/endpoints/documents/documents';
import { getListEnrollmentsQueryKey, listEnrollments } from '@/api/endpoints/enrollments/enrollments';
import { getListYardBookingsQueryKey, yardBookingOptions } from '@/api/endpoints/finance/finance';
import { printPages, studentCardPageHtml } from '@/lib/print';
import type { Enrollment, TeacherDashboard, UpcomingExam, YardOptions } from '@/api/models';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { EnrollmentRecordDrawer } from '@/components/features/admin/enrollments/EnrollmentRecordDrawer';
import { PhonePortal, PortalBanner, PortalCard } from '@/components/features/admin/PortalPresentation';
import { DocRows } from '@/components/features/admin/portals/portal-components';
import { fmtExamParts } from '@/components/features/admin/portals/portal-format';
import { PortalLine, WeekSchedule } from '@/components/features/admin/portals/portal-schedule';
import { weekRange } from '@/components/features/admin/portals/portal-schedule-text';
import { addDays, vnDay } from '@/components/features/admin/scheduling/schedule-meta';
import { YardCreateDialog } from '@/components/features/admin/scheduling/yard-bookings/YardCreateDialog';
import { daysRemaining, fmtVnDate, vnToday } from '@/components/features/admin/vehicles/vehicle-meta';
import { TeacherStudentRow } from './TeacherStudentRow';
import { TeacherYardSection } from './TeacherYardSection';
import { loadStudentCard } from './student-card';
import { studentSlots } from './teacher-slots';

/** Lịch cabin, DAT lấy xa hơn tuần này để học viên nào cũng thấy lượt sắp tới. */
const SLOT_DAYS = 60;

export function MyTeachingPage() {
  const user = useAuthStore((s) => s.user);
  const me = useDashboardMe();
  const dash = me.data?.data as TeacherDashboard | undefined;
  const today = vnToday();
  const until = addDays(today, SLOT_DAYS);
  const schedules = useQuery({
    queryKey: [...getListSchedulesQueryKey(), 'my-teaching', today],
    queryFn: () => fetchAllFiltered((page) => listSchedules({ ...page, sort: 'start_at', from: addDays(today, -1), to: until })),
  });
  const enrollments = useQuery({
    queryKey: [...getListEnrollmentsQueryKey(), 'my-teaching'],
    queryFn: () => fetchAllFiltered((page) => listEnrollments(page)),
  });
  const students = useQuery({
    queryKey: [...getListStudentsQueryKey(), 'my-teaching'],
    queryFn: () => fetchAllFiltered((page) => listStudents(page)),
  });
  const docs = useListDocuments({ per_page: 10, sort: 'updated_at', order: 'desc' });
  const [opened, setOpened] = useState<Enrollment | null>(null);

  const names = new Map((students.data?.rows ?? []).map((s) => [s.id, s.full_name]));
  // Bước 9 là đã đạt sát hạch, không còn phải dạy.
  const mine = (enrollments.data?.rows ?? []).filter((e) => e.workflow_step !== 9);
  const slots = studentSlots(schedules.data?.rows ?? [], today);
  const week = weekRange();
  const lessons = (schedules.data?.rows ?? []).filter((s) => {
    const day = s.start_at ? vnDay(s.start_at) : '';
    return !s.plan_id && !(s.meta && 'yard' in s.meta) && day >= week.from && day <= week.to;
  });
  const vehicle = dash?.vehicle;
  const permitDays = daysRemaining(vehicle?.permit_expires_at);
  const permitValid = permitDays !== null && permitDays >= 0;

  return (
    <PhonePortal>
      <PortalBanner
        title={user?.full_name ?? user?.username ?? 'Giáo viên'}
        subtitle={fmtVnDate(today)}
        note={vehicle
          ? `Xe ${vehicle.plate_number} · hạng ${vehicle.license_class} · giấy phép xe ${permitValid ? 'còn hạn' : 'đã hết hạn'}`
          : me.isPending ? undefined : 'Xe —'}
      />
      {me.isError && <p role="alert" className="text-sm text-destructive">{getErrorMessage(me.error)}</p>}
      {vehicle && !permitValid && (
        <p role="alert" className="rounded-md border border-warning/30 bg-warning-soft p-3 text-sm text-warning">
          Xe {vehicle.plate_number} đã hết hạn giấy phép xe tập lái. Không dạy trên đường cho đến khi được cấp lại.
        </p>
      )}
      {dash?.upcoming_exam && <ExamCard exam={dash.upcoming_exam} />}
      <TeacherYardSection />
      <PortalCard title={`Học viên được phân công (${mine.length})`}>
        <PrintCards enrollments={mine} />
        {enrollments.isPending || students.isPending ? <Loading />
          : enrollments.isError ? <p role="alert" className="text-sm text-destructive">{getErrorMessage(enrollments.error)}</p>
          : (
            <div>
              {mine.map((e) => (
                <TeacherStudentRow key={e.id} enrollment={e} name={names.get(e.student_id) ?? '—'}
                  slot={slots.get(e.id ?? '')} onOpen={() => setOpened(e)} />
              ))}
            </div>
          )}
      </PortalCard>
      <WeekSchedule title="Lịch dạy 7 ngày tới" items={lessons} isPending={schedules.isPending} error={schedules.error} />
      <PortalCard title="Ghi chú">
        <p className="text-sm text-muted-foreground">
          Bắt đầu và kết thúc phiên học, ảnh xác thực khuôn mặt thực hiện trên thiết bị DAT (BA GPS). Ứng dụng này chỉ hiển thị lại số liệu.
        </p>
      </PortalCard>
      {!!docs.data?.data?.length && <PortalCard title="Tài liệu đào tạo"><DocRows docs={docs.data.data} /></PortalCard>}
      {opened?.id && <EnrollmentRecordDrawer key={opened.id} enrollmentId={opened.id} studentId={opened.student_id} onClose={() => setOpened(null)} />}
    </PhonePortal>
  );
}

function ExamCard({ exam }: { exam: UpcomingExam }) {
  const client = useQueryClient();
  const [options, setOptions] = useState<YardOptions | null>(null);
  const [busy, setBusy] = useState(false);
  const register = async () => {
    setBusy(true);
    try {
      const { data } = await yardBookingOptions();
      if (data?.candidates.length) setOptions(data);
      else toast.error('Kỳ này chưa có học viên nào do bạn phụ trách.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <PortalCard title={`Kỳ sát hạch ${fmtDate(exam.exam_date)}`}>
      {exam.candidates.length ? (
        <div>
          {exam.candidates.map((c) => (
            <PortalLine key={c.enrollment_id} title={`${c.full_name} · SBD ${c.sbd || '—'}`}>
              {[fmtExamParts(c.exam_parts), c.fee_due ? `còn nộp ${fmtMoney(c.fee_due)}` : 'đã nộp lệ phí'].filter(Boolean).join(' · ')}
            </PortalLine>
          ))}
        </div>
      ) : <p className="text-sm text-muted-foreground">Không có học viên dự kỳ này.</p>}
      <Can permission="yard:book">
        <Button className="w-full" loading={busy} onClick={() => void register()}>Đăng ký giờ tập sân cho học viên</Button>
      </Can>
      {options && (
        <YardCreateDialog options={options} onClose={() => setOptions(null)}
          onDone={() => void client.invalidateQueries({ queryKey: getListYardBookingsQueryKey() })} />
      )}
    </PortalCard>
  );
}

function PrintCards({ enrollments }: { enrollments: readonly Enrollment[] }) {
  const [busy, setBusy] = useState(false);
  if (!enrollments.length) return null;
  const print = async () => {
    setBusy(true);
    try {
      const cards = await Promise.allSettled(enrollments.map((e) => loadStudentCard(e.id ?? '')));
      const pages = cards.flatMap((card) => (card.status === 'fulfilled' ? [studentCardPageHtml(card.value.view, card.value.photo)] : []));
      if (!pages.length) throw new Error('Không tải được dữ liệu thẻ học viên');
      if (pages.length < cards.length) toast.warning(`${cards.length - pages.length} học viên chưa tải được dữ liệu thẻ`);
      await printPages(pages.join('\n'));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Can permission="exam:read">
      <Button variant="outline" className="w-full" loading={busy} onClick={() => void print()}>In thẻ học viên của tôi</Button>
    </Can>
  );
}
