import { downloadEnrollmentDocument } from '@/api/endpoints/enrollments/enrollments';
import { certPreview } from '@/api/endpoints/report2/report2';
import type { CertPrintView } from '@/api/models';

/** Dữ liệu in thẻ học viên; chưa có ảnh chân dung thì thẻ để trống ô ảnh. */
export async function loadStudentCard(enrollmentId: string): Promise<{ view: CertPrintView; photo?: string }> {
  const [preview, photo] = await Promise.all([
    certPreview(enrollmentId),
    downloadEnrollmentDocument(enrollmentId, 'portrait').then((res) => res.data?.url, () => undefined),
  ]);
  return { view: preview.data as CertPrintView, photo };
}
