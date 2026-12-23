import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/shared/Drawer';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { cn } from '@/lib/utils';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import {
  downloadEnrollmentDossier,
  useGetEnrollment,
} from '@/api/endpoints/enrollments/enrollments';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useGetStudent } from '@/api/endpoints/students/students';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';
import { StageTimeline } from '@/components/features/admin/PortalPresentation';
import { EnrollmentDocumentsPanel } from '@/components/features/admin/EnrollmentDocumentsPanel';
import { EnrollmentExamHistory } from '@/components/features/admin/enrollments/EnrollmentExamHistory';
import { ProgressPanel } from '@/components/features/admin/enrollments/ProgressPanel';
import { StudentAlertsCard } from '@/components/features/admin/students/StudentAlertsCard';
import { StudentIdentityDetails } from '@/components/features/admin/students/StudentIdentityDetails';
import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';

/**
 * CN-C04→C12 — Hồ sơ học viên theo nhóm nội dung (drawer rộng,
 * stepper 9 bước trang 67). Tái dùng toàn bộ panel hiện hữu:
 * giấy tờ/ảnh, tiến độ động theo rule (NOT_APPLICABLE vs
 * INCOMPLETE do BE trả), lịch sử tốt nghiệp/sát hạch, in hồ sơ.
 */
type Group = 'info' | 'docs' | 'progress' | 'grad' | 'exam' | 'print' | 'history';

const GROUPS: Array<[Group, string]> = [
  ['info', 'Thông tin và cảnh báo'],
  ['docs', 'Giấy tờ, ảnh'],
  ['progress', 'Tiến độ'],
  ['grad', 'Tốt nghiệp'],
  ['exam', 'Sát hạch'],
  ['print', 'In mẫu, thẻ học viên'],
  ['history', 'Lịch sử'],
];

export function EnrollmentRecordDrawer({
  enrollmentId,
  studentId,
  onClose,
}: {
  enrollmentId: string | null;
  studentId?: string;
  onClose: () => void;
}) {
  const [group, setGroup] = useState<Group>('info');
  const [downloading, setDownloading] = useState(false);
  const permissions = useAuthStore((s) => s.permissions);
  const q = useGetEnrollment(enrollmentId ?? '', {
    query: { enabled: !!enrollmentId },
  });
  const e = q.data?.data;
  const canStudent = hasPermission(permissions, 'student:read');
  const identity = useGetStudent(e?.student_id ?? '', {query:{enabled:canStudent && !!e?.student_id && group==='info',retry:false}});
  const student = canStudent && identity.isSuccess ? identity.data?.data : undefined;
  const canCourse = hasPermission(permissions, 'course:read');
  const canInstructor = hasPermission(permissions, 'instructor:read');
  const courses = useListCourses({ per_page: 100 }, { query: { enabled: canCourse } });
  const instructors = useListInstructors(
    { per_page: 100 },
    { query: { enabled: canInstructor } },
  );
  const courseName = (id?: string) =>
    (courses.data?.data ?? []).find((c) => c.id === id)?.code ?? id ?? '—';
  const instructorName = (id?: string | null) => {
    if (!id) return '—';
    const i = (instructors.data?.data ?? []).find((x) => x.id === id);
    return i ? `${i.code ?? ''} ${i.full_name ?? ''}`.trim() : id;
  };

  const onDownloadDossier = async () => {
    if (!e?.id || downloading) return;
    setDownloading(true);
    try {
      const blob = await downloadEnrollmentDossier(e.id);
      const url = URL.createObjectURL(
        new Blob([blob as unknown as BlobPart], { type: 'application/zip' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `ho-so-${e.id.slice(0, 8)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Đã tải hồ sơ học viên');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Drawer
      open={!!enrollmentId}
      onOpenChange={(o) => !o && onClose()}
      title={`Hồ sơ học viên — ${e ? (e.course_code || courseName(e.course_id)) : ''}`}
      description="Hồ sơ ghi danh theo nhóm nội dung; tiến độ & điều kiện do quy tắc nghiệp vụ đã pin quyết định."
    >
      {q.isPending && <Loading label="Đang tải hồ sơ ghi danh..." />}
      {q.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(q.error)}
        </p>
      )}
      {e && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
            <StageTimeline step={e.workflow_step} />
            <div className="space-y-1">
              <div className="flex flex-wrap gap-1 border-b" role="tablist" aria-label="Hồ sơ học viên">
                {GROUPS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={group === key}
                    onClick={() => setGroup(key)}
                    className={cn(
                      'border-b-2 px-3 py-2 text-sm font-medium',
                      group === key
                        ? 'border-primary text-primary'
                        : 'border-transparent text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {group === 'info' && (
            <div>
              {canStudent && identity.isPending && <Loading label="Đang tải thông tin học viên..." />}
              {canStudent && identity.isError && <p role="alert">{getErrorMessage(identity.error)}</p>}
              {student && <>
                <DetailRow label="Mã học viên">{student.code ?? '—'}</DetailRow>
                <DetailRow label="Họ tên">{student.full_name ?? '—'}</DetailRow>
                {e.student_id && <StudentIdentityDetails key={e.student_id} studentId={e.student_id} cccd_number={student.cccd_number} phone={student.phone} />}
                <DetailRow label="Ngày sinh">{fmtDate(student.date_of_birth)}</DetailRow>
              </>}
              <DetailRow label="Khoá học">{e.course_code || courseName(e.course_id)}</DetailRow>
              <DetailRow label="Bước quy trình">
                <StatusBadge
                  label={`Bước ${e.workflow_step ?? '—'}/9`}
                  tone={e.workflow_step === 9 ? 'good' : 'muted'}
                />
              </DetailRow>
              <DetailRow label="Giáo viên phụ trách">
                {instructorName(e.instructor_id)}
              </DetailRow>
              <DetailRow label="Giáo viên liên hệ">
                {instructorName(e.contact_instructor_id)}
              </DetailRow>
              <DetailRow label="Ngày khám sức khoẻ">
                {fmtDate(e.health_check_date)}
              </DetailRow>
              {permissions.has('alert:read') && (studentId || e.student_id) && (
                <div className="mt-3">
                  <StudentAlertsCard studentId={studentId || e.student_id || ''} />
                </div>
              )}
            </div>
          )}

          {group === 'docs' && e.id && <EnrollmentDocumentsPanel enrollment={e} />}

          {group === 'progress' && e.id && <ProgressPanel enrollment={e} />}

          {group === 'grad' && e.id && (
            <EnrollmentExamHistory enrollmentId={e.id} kind="GRADUATION" />
          )}

          {group === 'exam' && e.id && (
            <EnrollmentExamHistory enrollmentId={e.id} kind="OFFICIAL_EXAM" />
          )}

          {group === 'history' && e.id && (
            <RecordHistoryTab entityType="enrollments" entityId={e.id} />
          )}

          {group === 'print' && e.id && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Tải toàn bộ hồ sơ (ảnh & giấy tờ đã nộp) hoặc dùng chức năng in
                thẻ/chứng chỉ tại trang Chứng chỉ khi học viên đủ điều kiện.
              </p>
              <Button onClick={onDownloadDossier} disabled={downloading}>
                {downloading ? 'Đang tải...' : 'Tải hồ sơ đầy đủ (.zip)'}
              </Button>
              <p className="text-xs text-muted-foreground">
                Mẫu in thẻ học viên đi đường trường & chứng chỉ được tạo tại mục
                "Chứng chỉ" sau khi có báo cáo 2.
              </p>
            </div>
          )}
        </div>
      )}
      {enrollmentId && !q.isPending && !e && !q.isError && (
        <EmptyState title="Không tìm thấy ghi danh" />
      )}
    </Drawer>
  );
}
