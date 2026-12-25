import { useState } from 'react';
import { toast } from 'sonner';
import type { Enrollment, Student } from '@/api/models';
import { useGetCourse } from '@/api/endpoints/courses/courses';
import { downloadEnrollmentDocument } from '@/api/endpoints/enrollments/enrollments';
import { useGetSetting } from '@/api/endpoints/settings/settings';
import { Button } from '@/components/ui/button';
import {
  applicationFormHtml,
  commitmentFormHtml,
  downloadStudentCardPng,
  printPages,
  studentCardPageHtml,
  trainingContractHtml,
} from '@/lib/print';
import {
  completionFormHtml,
  examRequestFormHtml,
  studentProfileFormHtml,
  type StudentFormData,
} from '@/lib/student-forms';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { saveDossierZip } from '../graduation/certificates/certificate-rows';

const FORMS: Array<[string, (data: StudentFormData) => string]> = [
  ['Đơn đề nghị học lái xe', applicationFormHtml],
  ['Bản cam kết', commitmentFormHtml],
  ['Phiếu học viên', studentProfileFormHtml],
  ['Hợp đồng đào tạo', trainingContractHtml],
  ['Đề nghị sát hạch', examRequestFormHtml],
  ['Giấy xác nhận hoàn thành khoá', completionFormHtml],
];

/** In mẫu và thẻ học viên — dùng chung cho mọi lối vào hồ sơ. */
export function StudentPrintPanel({ student, enrollment }: { student: Student; enrollment: Enrollment }) {
  const [busy, setBusy] = useState(false);
  const permissions = useAuthStore((state) => state.permissions);
  const course = useGetCourse(enrollment.course_id ?? '', {
    query: { enabled: !!enrollment.course_id && permissions.has('course:read') },
  }).data?.data;
  const centerInfo = useGetSetting('center.info', {
    query: { enabled: permissions.has('setting:read') },
  }).data?.data?.value as Record<string, string> | undefined;
  const data: StudentFormData = {
    student_code: student.code,
    full_name: student.full_name,
    cccd_number: student.cccd_number,
    gender: student.gender,
    cccd_issued_at: student.cccd_issued_at,
    cccd_issued_place: student.cccd_issued_place,
    phone: student.phone,
    birth_year: student.birth_year,
    address: student.address,
    course_code: enrollment.course_code ?? course?.code,
    course_name: enrollment.course_name ?? course?.name,
    course_start_date: course?.start_date,
    course_end_date: course?.end_date,
    license_class: course?.license_class,
    health_check_date: enrollment.health_check_date,
    existing_license_no: enrollment.existing_license_no,
    existing_license_class: enrollment.existing_license_class,
    center_name: centerInfo?.name,
    center_address: centerInfo?.address,
    center_phone: centerInfo?.phone,
  };
  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await task();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  // Học viên chưa có ảnh chân dung vẫn in được thẻ với ô ảnh trống.
  const portrait = async () => {
    if (!enrollment.documents?.portrait) return undefined;
    return (await downloadEnrollmentDocument(enrollment.id ?? '', 'portrait')).data?.url;
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Mẫu điền sẵn thông tin học viên. In ra, học viên ký tên. Kiểm tra lại mẫu theo văn bản hiện hành trước khi dùng.
      </p>
      <div className="flex flex-wrap gap-2">
        {FORMS.map(([label, html]) => (
          <Button key={label} variant="outline" disabled={busy} onClick={() => void run(() => printPages(html(data)))}>
            {label}
          </Button>
        ))}
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void run(async () => printPages(studentCardPageHtml(data, await portrait())))}
        >
          In thẻ học viên
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void run(async () => downloadStudentCardPng(data, await portrait()))}
        >
          Tải ảnh thẻ học viên
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void run(() => saveDossierZip({ enrollment_id: enrollment.id, student_code: student.code }))}
        >
          Tải toàn bộ giấy tờ (.zip)
        </Button>
      </div>
    </div>
  );
}
