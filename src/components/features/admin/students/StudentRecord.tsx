import { useState } from 'react';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { Select } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { getErrorMessage } from '@/utils/error';
import { useGetEnrollment } from '@/api/endpoints/enrollments/enrollments';
import { useGetStudent, useListStudentEnrollments } from '@/api/endpoints/students/students';
import type { Enrollment, Student } from '@/api/models';
import { isAggregateOnlyRole, isEntityScopedRole } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';
import { EnrollmentDocumentsPanel } from '@/components/features/admin/EnrollmentDocumentsPanel';
import { StageTimeline } from '@/components/features/admin/PortalPresentation';
import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';
import { ContactInfo } from '../enrollments/ContactInfo';
import { EnrollmentEditForm } from '../enrollments/EnrollmentEditDialog';
import { EnrollmentExamHistory } from '../enrollments/EnrollmentExamHistory';
import { ProgressPanel } from '../enrollments/ProgressPanel';
import { useEnrollmentListDetails } from '../enrollments/use-enrollment-list-details';
import { EkycPanel } from './EkycPanel';
import { StudentAlertsCard } from './StudentAlertsCard';
import { StudentFormDialog } from './StudentFormDialog';
import { StudentIdentityDetails } from './StudentIdentityDetails';
import { StudentPrintPanel } from './StudentPrintPanel';
import { stepLabel } from './student-shared';
import { GENDER_LABELS, ID_DOCUMENT_TYPE_LABELS, THEORY_MODE_LABELS } from '@/lib/student-profile-labels';

const tabs = [
  { value: 'info', label: 'Thông tin, cảnh báo' },
  { value: 'docs', label: 'Giấy tờ, ảnh' },
  { value: 'progress', label: 'Tiến độ' },
  { value: 'graduation', label: 'Tốt nghiệp' },
  { value: 'exam', label: 'Sát hạch' },
  { value: 'print', label: 'In mẫu, thẻ học viên' },
  { value: 'history', label: 'Lịch sử' },
] as const;

/**
 * Hồ sơ học viên dùng chung cho mọi lối vào (bảng học viên, hồ sơ gốc, nhật
 * ký). Truyền studentId, enrollmentId hoặc cả hai; người không có quyền xem
 * học viên vẫn xem được phần ghi danh.
 */
export function StudentRecord({ studentId, enrollmentId }: { studentId?: string; enrollmentId?: string }) {
  const [tab, setTab] = useState<(typeof tabs)[number]['value']>('info');
  const [picked, setPicked] = useState('');
  const perms = useAuthStore((s) => s.permissions);
  const canStudent = perms.has('student:read');
  const canEnrollment = perms.has('enrollment:read');
  const single = useGetEnrollment(enrollmentId ?? '', { query: { enabled: canEnrollment && !!enrollmentId } });
  const sid = studentId ?? single.data?.data?.student_id ?? '';
  const studentQ = useGetStudent(sid, { query: { enabled: canStudent && !!sid, retry: false } });
  const list = useListStudentEnrollments(sid, { per_page: 50 }, { query: { enabled: canStudent && canEnrollment && !!sid } });
  const rows = list.data?.data ?? (single.data?.data ? [single.data.data] : []);
  const enrollment = rows.find((row) => row.id === (picked || enrollmentId)) ?? rows[0];
  const student = canStudent ? studentQ.data?.data : undefined;
  const details = useEnrollmentListDetails(enrollment ? [enrollment] : [], perms).get(enrollment?.id ?? '');

  const failed = [enrollmentId ? single : null, canStudent && sid ? studentQ : null, canStudent && canEnrollment && sid ? list : null]
    .find((query) => query?.isError);
  if (failed) return <p role="alert" className="p-3 text-sm text-destructive">{getErrorMessage(failed.error)}</p>;
  if ((enrollmentId && canEnrollment && single.isPending) || (canStudent && sid && studentQ.isPending) || (canStudent && canEnrollment && sid && list.isPending))
    return <Loading label="Đang tải hồ sơ..." />;
  if (!student && !enrollment) return <EmptyState title="Không tìm thấy hồ sơ học viên" />;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{student?.full_name ?? 'Hồ sơ ghi danh'}</h2>
          <p className="text-sm text-muted-foreground">
            {[
              [student?.code, student?.official_code].filter(Boolean).join(' · '),
              enrollment?.course_name || enrollment?.course_code,
              details?.course?.license_class && `hạng ${details.course.license_class}`,
              details?.investor?.full_name ?? details?.investor?.code,
            ].filter(Boolean).join(' · ')}
          </p>
          {enrollment?.workflow_step && (
            <div className="mt-1">
              <StatusBadge label={`Bước ${stepLabel(enrollment.workflow_step)}`} tone={enrollment.workflow_step === 9 ? 'good' : 'muted'} />
            </div>
          )}
        </div>
        {rows.length > 1 && (
          <Select aria-label="Chọn khoá ghi danh" className="w-56" value={enrollment?.id} onChange={(event) => setPicked(event.target.value)}>
            {rows.map((row) => <option key={row.id} value={row.id}>{row.course_code ?? row.course_name ?? 'Khoá học'}</option>)}
          </Select>
        )}
      </div>
      <Tabs label="Hồ sơ học viên" items={tabs} value={tab} onChange={setTab} />
      {tab === 'info' && <InfoTab student={student} enrollment={enrollment} contact={details?.contact} />}
      {tab === 'docs' && (
        <div className="space-y-3">
          {enrollment ? <EnrollmentDocumentsPanel key={enrollment.id} enrollment={enrollment} />
            : <EmptyState title={canEnrollment ? 'Chưa ghi danh khoá nào nên chưa có giấy tờ theo khoá' : 'Bạn chưa được cấp quyền xem giấy tờ theo khoá học'} />}
          {enrollment?.documents?.portrait?.files?.some((file) => file.low_resolution) && <p className="text-sm text-warning">Ảnh nhỏ hơn 400 x 600</p>}
          {student?.id && <EkycPanel studentId={student.id} ekyc={(student.ekyc_info ?? {}) as Record<string, unknown>} />}
        </div>
      )}
      {(tab === 'progress' || tab === 'graduation' || tab === 'exam' || tab === 'print') && (
        !enrollment?.id ? <EmptyState title={canEnrollment ? 'Chưa có dữ liệu ghi danh khoá học' : 'Bạn chưa được cấp quyền xem thông tin này'} />
          : tab === 'progress' ? <ProgressPanel key={enrollment.id} enrollment={enrollment} />
          : tab === 'print' ? (student ? <StudentPrintPanel key={enrollment.id} student={student} enrollment={enrollment} />
            : <EmptyState title="Bạn chưa được cấp quyền xem thông tin học viên để in mẫu" />)
          : !perms.has('exam:read') ? <EmptyState title="Bạn chưa được cấp quyền xem thông tin này" />
          : <EnrollmentExamHistory key={enrollment.id + tab} enrollmentId={enrollment.id} kind={tab === 'graduation' ? 'GRADUATION' : 'OFFICIAL_EXAM'} />
      )}
      {tab === 'history' && (
        <div className="space-y-4">
          {student?.id && <RecordHistoryTab entityType="students" entityId={student.id} />}
          {enrollment?.id && <RecordHistoryTab entityType="enrollments" entityId={enrollment.id} />}
        </div>
      )}
    </div>
  );
}

function InfoTab({ student, enrollment, contact }: {
  student?: Student;
  enrollment?: Enrollment;
  contact?: Parameters<typeof ContactInfo>[0]['contact'];
}) {
  const [editing, setEditing] = useState<'student' | 'enrollment' | null>(null);
  const perms = useAuthStore((s) => s.permissions);
  const role = useAuthStore((s) => s.user?.role);
  const staff = !isEntityScopedRole(role) && !isAggregateOnlyRole(role);
  return (
    <div className="space-y-4">
      {student?.id && perms.has('alert:read') && <StudentAlertsCard studentId={student.id} />}
      <div className="grid gap-4 lg:grid-cols-[1fr_240px]">
        <div>
          {student?.id && (
            <>
              <DetailRow label="Họ tên">{student.full_name ?? '—'}</DetailRow>
              <DetailRow label="Mã chính thức">{student.official_code || '—'}</DetailRow>
              <DetailRow label="Giới tính">{student.gender ? GENDER_LABELS[student.gender] ?? student.gender : '—'}</DetailRow>
              <DetailRow label="Loại giấy tờ">{student.id_document_type ? ID_DOCUMENT_TYPE_LABELS[student.id_document_type] ?? student.id_document_type : '—'}</DetailRow>
              <DetailRow label="Ngày cấp">{student.cccd_issued_at ? fmtDate(student.cccd_issued_at) : '—'}</DetailRow>
              <DetailRow label="Nơi cấp">{student.cccd_issued_place || '—'}</DetailRow>
              <DetailRow label="Email">{student.email || '—'}</DetailRow>
              <DetailRow label="Đồng ý xử lý dữ liệu">{student.data_consent_at ? fmtDate(student.data_consent_at) : '—'}</DetailRow>
              <StudentIdentityDetails key={student.id} studentId={student.id} cccd_number={student.cccd_number} phone={student.phone} />
              <DetailRow label="Ngày sinh">{student.date_of_birth ? fmtDate(student.date_of_birth) : (student.birth_year ?? '—')}</DetailRow>
              <DetailRow label="Địa chỉ">{student.address ?? '—'}</DetailRow>
              <DetailRow label="Thông tin căn cước khác hiện tại (sáp nhập)">{student.cccd_address_changed ? 'Có' : 'Không'}</DetailRow>
              <DetailRow label="Vi phạm giao thông">{student.violations?.length ? `${student.violations.length} bản ghi` : 'Không'}</DetailRow>
            </>
          )}
          {enrollment && (
            <>
              <DetailRow label="Khoá học">{enrollment.course_name || enrollment.course_code || '—'}</DetailRow>
              <DetailRow label="Đầu mối nộp hồ sơ"><ContactInfo contact={contact} /></DetailRow>
              <DetailRow label="Ngày khám sức khoẻ">{fmtDate(enrollment.health_check_date)}</DetailRow>
              <DetailRow label="Giấy phép lái xe đã có">{[enrollment.existing_license_class, enrollment.existing_license_no].filter(Boolean).join(' · ') || 'Không'}</DetailRow>
              <DetailRow label="Nơi cấp giấy phép">{enrollment.existing_license_issued_place || '—'}</DetailRow>
              <DetailRow label="Số năm lái xe an toàn">{enrollment.safe_driving_years ?? '—'}</DetailRow>
              <DetailRow label="Đã từng bị tước giấy phép">{enrollment.license_revoked === undefined || enrollment.license_revoked === null ? '—' : enrollment.license_revoked ? 'Có' : 'Không'}</DetailRow>
              <DetailRow label="Hình thức học lý thuyết">{enrollment.theory_mode ? THEORY_MODE_LABELS[enrollment.theory_mode] ?? enrollment.theory_mode : '—'}</DetailRow>
            </>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {student && staff && perms.has('student:manage') && (
              <Button variant="outline" onClick={() => setEditing('student')}>Sửa thông tin cá nhân</Button>
            )}
            {enrollment && staff && perms.has('enrollment:write') && editing !== 'enrollment' && (
              <Button variant="outline" onClick={() => setEditing('enrollment')}>Sửa giáo viên, đầu mối, ngày khám</Button>
            )}
          </div>
        </div>
        {enrollment && <StageTimeline step={enrollment.workflow_step} />}
      </div>
      {editing === 'enrollment' && enrollment && (
        <div className="rounded-md border p-4">
          <EnrollmentEditForm key={`${enrollment.id}:${enrollment.version}`} enrollment={enrollment} onClose={() => setEditing(null)} />
        </div>
      )}
      {editing === 'student' && student && <StudentFormDialog student={student} onClose={() => setEditing(null)} />}
    </div>
  );
}
