import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { Can } from '@/auth/PermissionGuard';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { useListStudents } from '@/api/endpoints/students/students';
import { useDashboardMe } from '@/api/endpoints/dashboard/dashboard';
import { useListSchedules } from '@/api/endpoints/schedules/schedules';
import { useListDocuments } from '@/api/endpoints/documents/documents';
import { useListEnrollments, downloadEnrollmentDocument } from '@/api/endpoints/enrollments/enrollments';
import { useListYardBookings } from '@/api/endpoints/finance/finance';
import { certPreview } from '@/api/endpoints/report2/report2';
import { printPages, studentCardPageHtml } from '@/lib/print';
import type { CertPrintView, TeacherDashboard } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { PhonePortal, PortalBanner, PortalCard } from '@/components/features/admin/PortalPresentation';
import { ScopedStudents } from '@/components/features/admin/PortalScopedLists';
import { Tile, Section, ScheduleRows, DocRows } from '@/components/features/admin/portals/portal-components';
import { daysUntil } from '@/components/features/admin/portals/portal-format';
import { useVehicleExpiryWarnDays } from '@/hooks/use-vehicle-expiry-warn-days';
import { TeacherYardSection } from '@/components/features/admin/portals/teacher/TeacherYardSection';
import { TeacherStudentRow } from '@/components/features/admin/portals/teacher/TeacherStudentRow';

export function MyTeachingPage() {
  const user = useAuthStore((s) => s.user);
  const instructorId = user?.linked_entity_id ?? '';
  const me = useDashboardMe();
  const dash = me.data?.data as TeacherDashboard | undefined;
  const today = new Date().toISOString().slice(0, 10);
  const weekEnd = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  const schedules = useListSchedules({
    per_page: 50,
    sort: 'start_at',
    from: today,
    to: weekEnd,
  });
  const docs = useListDocuments({ per_page: 10, sort: 'updated_at', order: 'desc' });
  const enrollments = useListEnrollments({ per_page: 50 });
  const students = useListStudents({ per_page: 200 });
  const studentName = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of students.data?.data ?? [])
      if (s.id) m.set(s.id, `${s.code ?? ''} ${s.full_name ?? ''}`.trim());
    return m;
  }, [students.data]);
  const yardBookingsForCourses = useListYardBookings({ per_page: 20 });
  const courseLabelMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of enrollments.data?.data ?? []) {
      // Tên khoá trước (dễ đọc hơn mã), code đi kèm để phân biệt khoá trùng tên.
      if (e.course_id && e.course_code)
        m.set(
          e.course_id,
          e.course_name ? `${e.course_name} (${e.course_code})` : e.course_code,
        );
    }
    for (const d of docs.data?.data ?? []) {
      if (d.course_id && d.course_code) m.set(d.course_id, d.course_code);
    }
    for (const b of yardBookingsForCourses.data?.data ?? []) {
      if (b.course_id && b.course_code) m.set(b.course_id, b.course_code);
    }
    return m;
  }, [enrollments.data, docs.data, yardBookingsForCourses.data]);
  const v = dash?.vehicle;
  const exam = dash?.upcoming_exam;
  const { days: permitWarnDays } = useVehicleExpiryWarnDays();
  const permitDays = daysUntil(v?.permit_expires_at);
  const vehicleWarning =
    permitDays !== null && permitDays < 0
      ? 'Giấy phép tập lái đã hết hạn'
      : permitDays !== null && permitDays <= permitWarnDays
        ? `Giấy phép tập lái còn ${permitDays} ngày`
        : null;

  const [batchPrinting, setBatchPrinting] = useState(false);
  const [tab, setTab] = useState<'progress' | 'schedule' | 'students' | 'yard' | 'docs'>('progress');
  const printAllCards = async () => {
    const list = enrollments.data?.data ?? [];
    if (!list.length || batchPrinting) return;
    setBatchPrinting(true);
    try {
      const htmlPages: string[] = [];
      for (const item of list) {
        if (!item.id) continue;
        try {
          const pv = await certPreview(item.id);
          let photo: string | undefined;
          try {
            photo = (await downloadEnrollmentDocument(item.id, 'portrait')).data?.url;
          } catch {
            photo = undefined;
          }
          if (pv.data) htmlPages.push(studentCardPageHtml(pv.data as CertPrintView, photo));
        } catch {
          // Bỏ qua hồ sơ lỗi lẻ
        }
      }
      if (!htmlPages.length) {
        toast.error('Không tải được dữ liệu thẻ học viên');
        return;
      }
      await printPages(htmlPages.join('\n'));
    } finally {
      setBatchPrinting(false);
    }
  };

  return (
    <PhonePortal>
      <PortalBanner title={user?.full_name ?? user?.username ?? 'Giáo viên'} subtitle="Cổng điều hành giảng dạy" />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="HV được phân công" value={String(dash?.assigned_students ?? 0)} />
        <Tile label="Buổi dạy 7 ngày tới" value={String(dash?.upcoming_sessions_7d ?? 0)} />
        <Tile
          label="Xe được phân công"
          value={v?.plate_number ?? '—'}
          sub={
            v
              ? `Hạn GP tập lái ${fmtDate(v.permit_expires_at)}${vehicleWarning ? ` · ${vehicleWarning}` : ''}`
              : 'Chưa phân công xe'
          }
        />
        <Tile
          label="Kỳ sát hạch sắp tới"
          value={exam ? fmtDate(exam.exam_date) : '—'}
          sub={exam ? `${exam.code ?? exam.name ?? ''}${exam.location ? ` · ${exam.location}` : ''}` : 'Chưa có lịch'}
        />
      </div>

      {vehicleWarning && (
        <p role="alert" className="rounded-md border border-warning/30 bg-warning-soft p-2.5 text-sm text-warning">
          Xe {v?.plate_number}: {vehicleWarning} — báo quản lý trước khi dạy đường trường.
        </p>
      )}

      <Tabs
        label="Phân hệ giảng dạy"
        value={tab}
        onChange={setTab}
        items={[
          {
            value: 'progress',
            label: `Tiến độ & Thẻ HV${(enrollments.data?.data ?? []).length ? ` (${(enrollments.data?.data ?? []).length})` : ''}`,
          },
          {
            value: 'schedule',
            label: `Lịch dạy sắp tới${(schedules.data?.data ?? []).length ? ` (${(schedules.data?.data ?? []).length})` : ''}`,
          },
          { value: 'students', label: 'Danh sách học viên' },
          { value: 'yard', label: 'Giờ tập sân' },
          { value: 'docs', label: 'Tài liệu đào tạo' },
        ]}
      />

      {tab === 'progress' && (
        <Section title="Học viên phụ trách">
          {(enrollments.data?.data ?? []).length > 0 && (
            <div className="flex justify-end">
              <Can permission="exam:read">
                <Button
                  variant="outline"
                  disabled={batchPrinting}
                  onClick={() => void printAllCards()}
                >
                  <Printer className="h-4 w-4" />
                  {batchPrinting
                    ? 'Đang tạo bộ thẻ…'
                    : `In thẻ hàng loạt (${(enrollments.data?.data ?? []).length} HV)`}
                </Button>
              </Can>
            </div>
          )}
          {enrollments.isPending ? (
            <Loading />
          ) : enrollments.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {getErrorMessage(enrollments.error)}
            </p>
          ) : (enrollments.data?.data ?? []).length === 0 ? (
            <EmptyState title="Chưa có học viên phụ trách" />
          ) : (
            <div className="space-y-2">
              {(enrollments.data?.data ?? []).map((e) => (
                <TeacherStudentRow
                  key={e.id}
                  e={e}
                  studentName={studentName.get(e.student_id ?? '') ?? '—'}
                  courseLabel={
                    e.course_code ??
                    (e.course_id ? courseLabelMap.get(e.course_id) : undefined) ??
                    (e.course_id ? `Khoá #${e.course_id.slice(0, 8)}` : '—')
                  }
                />
              ))}
            </div>
          )}
        </Section>
      )}

      {tab === 'schedule' && (
        <div className="space-y-4">
          <Section title="Lịch dạy 7 ngày tới">
            {schedules.isPending ? (
              <Loading />
            ) : schedules.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {getErrorMessage(schedules.error)}
              </p>
            ) : (
              <ScheduleRows items={schedules.data?.data ?? []} />
            )}
          </Section>
          <PortalCard title="Xe tập lái và kỳ sát hạch">
            <p className="text-sm text-muted-foreground">
              Thông tin xe, giấy phép và danh sách dự sát hạch của học viên được đồng bộ theo phạm vi phân công của giáo viên.
            </p>
          </PortalCard>
        </div>
      )}

      {tab === 'students' && (
        <Section title="Học viên được phân công">
          <ScopedStudents key={instructorId} scope={{ role: 'TEACHER', entityId: instructorId }} />
        </Section>
      )}

      {tab === 'yard' && <TeacherYardSection studentName={studentName} courseLabelMap={courseLabelMap} />}

      {tab === 'docs' && (
        <Section title="Tài liệu đào tạo">
          {docs.isPending ? (
            <Loading />
          ) : docs.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {getErrorMessage(docs.error)}
            </p>
          ) : (
            <DocRows docs={docs.data?.data ?? []} />
          )}
        </Section>
      )}
    </PhonePortal>
  );
}

/* ================= STUDENT — Cổng học viên ================= */
