import { Drawer } from '@/components/shared/Drawer';
import { StudentRecord } from '../students/StudentRecord';

/** Hồ sơ học viên mở từ một ghi danh, cùng nội dung với hồ sơ mở từ học viên. */
export function EnrollmentRecordDrawer({ enrollmentId, studentId, onClose }: {
  enrollmentId: string | null;
  studentId?: string;
  onClose: () => void;
}) {
  return (
    <Drawer open={!!enrollmentId} onOpenChange={(open) => !open && onClose()} title="Hồ sơ học viên">
      {enrollmentId && <StudentRecord key={enrollmentId} enrollmentId={enrollmentId} studentId={studentId} />}
    </Drawer>
  );
}
