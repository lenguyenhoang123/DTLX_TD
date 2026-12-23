import { useState } from 'react';
import type { Enrollment, Student } from '@/api/models';
import { useGetCourse } from '@/api/endpoints/courses/courses';
import { useGetSetting } from '@/api/endpoints/settings/settings';
import { Button } from '@/components/ui/button';
import { CardPrintDialog } from '../graduation/certificates/CardPrintDialog';
import { useAuthStore } from '@/stores/auth';
import { applicationFormHtml, commitmentFormHtml, printPages, trainingContractHtml } from '@/lib/print';

export function StudentPrintPanel({ student, enrollment }: { student: Student; enrollment: Enrollment }) {
  const [cardOpen, setCardOpen] = useState(false);
  const permissions = useAuthStore((state) => state.permissions);
  const canPrintCard = permissions.has('exam:read');
  const course = useGetCourse(enrollment.course_id ?? '', {
    query: { enabled: !!enrollment.course_id && permissions.has('course:read') },
  }).data?.data;
  const centerInfo = useGetSetting('center.info', {
    query: { enabled: permissions.has('setting:read') },
  }).data?.data?.value as Record<string, string> | undefined;
  const data = {
    student_code: student.code,
    full_name: student.full_name,
    cccd_number: student.cccd_number,
    phone: student.phone,
    birth_year: student.birth_year,
    address: student.address,
    course_code: enrollment.course_code ?? course?.code,
    course_name: enrollment.course_name ?? course?.name,
    license_class: course?.license_class,
    health_check_date: enrollment.health_check_date,
    center_name: centerInfo?.name,
    center_address: centerInfo?.address,
    center_phone: centerInfo?.phone,
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void printPages(applicationFormHtml(data))}>In đơn đề nghị</Button>
        <Button variant="outline" onClick={() => void printPages(commitmentFormHtml(data))}>In bản cam kết</Button>
        <Button variant="outline" onClick={() => void printPages(trainingContractHtml(data))}>In hợp đồng đào tạo</Button>
        {canPrintCard && enrollment.id && enrollment.report2_sent && (
          <Button variant="outline" onClick={() => setCardOpen(true)}>In thẻ học viên</Button>
        )}
      </div>
      {canPrintCard && !enrollment.report2_sent && (
        <p className="text-sm text-muted-foreground">Chưa có dữ liệu thẻ học viên.</p>
      )}
      {cardOpen && enrollment.id && (
        <CardPrintDialog certs={[{ enrollment_id: enrollment.id }]} onClose={() => setCardOpen(false)} />
      )}
    </div>
  );
}
