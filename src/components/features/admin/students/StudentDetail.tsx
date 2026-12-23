import { useState } from 'react';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { Select } from '@/components/shared/Field';
import { getErrorMessage } from '@/utils/error';
import { useGetStudent, useListStudentEnrollments } from '@/api/endpoints/students/students';
import { Tabs } from '@/components/ui/premium-controls';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { StudentAlertsCard } from '@/components/features/admin/students/StudentAlertsCard';
import { EkycPanel } from '@/components/features/admin/students/EkycPanel';
import { StudentInlineDossierSection } from './StudentInlineDossierSection';
import { StudentIdentityDetails } from './StudentIdentityDetails';
import { StudentPrintPanel } from './StudentPrintPanel';
import { EnrollmentExamHistory } from '../enrollments/EnrollmentExamHistory';
import { ProgressPanel } from '../enrollments/ProgressPanel';
import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';
import { useAuthStore } from '@/stores/auth';

const tabs = [
  { value: 'info', label: 'Thông tin và cảnh báo' },
  { value: 'docs', label: 'Giấy tờ, ảnh' },
  { value: 'progress', label: 'Tiến độ' },
  { value: 'graduation', label: 'Tốt nghiệp' },
  { value: 'exam', label: 'Sát hạch' },
  { value: 'print', label: 'In mẫu, thẻ học viên' },
  { value: 'history', label: 'Lịch sử' },
] as const;

export function StudentDetail({ studentId }: { studentId: string }) {
  const q = useGetStudent(studentId);
  const [tab, setTab] = useState<(typeof tabs)[number]['value']>('info');
  const [enrollmentId, setEnrollmentId] = useState('');
  const perms = useAuthStore((state) => state.permissions);
  const courseTab = tab !== 'info' && tab !== 'docs' && tab !== 'history';
  const canReadTab = perms.has('enrollment:read') &&
    ((tab !== 'graduation' && tab !== 'exam') || perms.has('exam:read'));
  const enrollments = useListStudentEnrollments(studentId, { per_page: 50 }, {
    query: { enabled: courseTab && canReadTab },
  });
  if (q.isPending) return <Loading label="Đang tải hồ sơ..." />;
  if (q.isError || !q.data?.data)
    return (
      <p role="alert" className="p-3 text-sm text-destructive">
        {getErrorMessage(q.error)}
      </p>
    );
  const s = q.data.data;
  const ekyc = (s.ekyc_info ?? {}) as Record<string, unknown>;
  const rows = enrollments.data?.data ?? [];
  const enrollment = rows.find((row) => row.id === enrollmentId) ?? rows[0];
  return (
    <div className="min-w-0 space-y-4">
      <Tabs label="Hồ sơ học viên" items={tabs} value={tab} onChange={setTab} />
      {tab === 'info' && (
        <div>
          <DetailRow label="Mã học viên">{s.code}</DetailRow>
          <DetailRow label="Họ tên">{s.full_name}</DetailRow>
          <StudentIdentityDetails key={studentId} studentId={studentId} cccd_number={s.cccd_number} phone={s.phone} />
          <DetailRow label="Năm sinh">{s.birth_year ?? '—'}</DetailRow>
          <DetailRow label="Địa chỉ">{s.address ?? '—'}</DetailRow>
          <DetailRow label="Định danh điện tử">
            {Object.keys(ekyc).length ? (
              <StatusBadge label="Đã ghi nhận định danh" tone="good" />
            ) : (
              <StatusBadge label="Chưa xác thực" tone="warn" />
            )}
          </DetailRow>
          <DetailRow label="Vi phạm C08">
            {(s.violations ?? []).length ? `${s.violations!.length} bản ghi` : 'Không'}
          </DetailRow>
          <DetailRow label="Đổi địa chỉ trên CCCD">
            {s.cccd_address_changed ? 'Có' : 'Không'}
          </DetailRow>
          {/* ORM-054 ([D] §11.3 thẻ Thông tin) — cảnh báo của riêng
              HV trong hồ sơ, cùng nguồn với trang Cảnh báo chung. */}
          {perms.has('alert:read') && <StudentAlertsCard studentId={studentId} />}
        </div>
      )}
      {tab === 'docs' && (
        <div className="space-y-3">
          {perms.has('enrollment:read') ? <StudentInlineDossierSection studentId={studentId} />
            : <EmptyState title="Bạn chưa được cấp quyền xem giấy tờ theo khóa học" />}
          <EkycPanel studentId={studentId} ekyc={ekyc} />
        </div>
      )}
      {tab === 'history' && (
        <RecordHistoryTab entityType="students" entityId={studentId} />
      )}
      {courseTab && (
        !canReadTab ? <EmptyState title="Bạn chưa được cấp quyền xem thông tin này" />
          : enrollments.isPending ? <Loading label="Đang tải ghi danh..." />
          : enrollments.isError ? <p role="alert">{getErrorMessage(enrollments.error)}</p>
          : !enrollment?.id ? <EmptyState title="Chưa có dữ liệu ghi danh khóa học" />
          : <div className="space-y-3">
              {rows.length > 1 && (
                <Select aria-label="Chọn khóa ghi danh" value={enrollment.id} onChange={(event) => setEnrollmentId(event.target.value)}>
                  {rows.map((row) => <option key={row.id} value={row.id}>{row.course_code ?? row.course_name ?? 'Khóa học'}</option>)}
                </Select>
              )}
              {tab === 'progress' && <ProgressPanel key={enrollment.id} enrollment={enrollment} />}
              {tab === 'graduation' && <EnrollmentExamHistory key={enrollment.id} enrollmentId={enrollment.id} kind="GRADUATION" />}
              {tab === 'exam' && <EnrollmentExamHistory key={enrollment.id} enrollmentId={enrollment.id} kind="OFFICIAL_EXAM" />}
              {tab === 'print' && <StudentPrintPanel key={enrollment.id} student={s} enrollment={enrollment} />}
            </div>
      )}
    </div>
  );
}

// [Alignment-02 §9/HDSD §11.3+§18.2] Ghi nhận xác thực định danh —
// status/method/verified_at/note. Không tích hợp VNeID/chip reader/
// nhận diện mặt; đọc QR ≠ xác thực.
