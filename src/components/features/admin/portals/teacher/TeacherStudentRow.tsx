import { useState } from 'react';
import { toast } from 'sonner';
import { Can } from '@/auth/PermissionGuard';
import { Button } from '@/components/ui/button';
import { useGetEnrollmentProgress } from '@/api/endpoints/enrollments/enrollments';
import type { Enrollment, ProgressView } from '@/api/models';
import { downloadStudentCardPng } from '@/lib/print';
import { getErrorMessage } from '@/utils/error';
import { StatusBadge } from '@/components/features/admin/common';
import { stepLabel } from '@/components/features/admin/students/student-shared';
import { PortalLine } from '../portal-schedule';
import { practiceText } from '../portal-progress';
import { loadStudentCard } from './student-card';

/** Một học viên phụ trách: lịch sắp tới, mở hồ sơ, tải ảnh thẻ, bước và tiến độ. */
export function TeacherStudentRow({ enrollment, name, slot, onOpen }: {
  enrollment: Enrollment;
  name: string;
  slot?: { dat?: string; cabin?: string };
  onOpen: () => void;
}) {
  const id = enrollment.id ?? '';
  const progress = useGetEnrollmentProgress(id, { query: { enabled: !!id } });
  const [busy, setBusy] = useState(false);
  const downloadCard = async () => {
    setBusy(true);
    try {
      const { view, photo } = await loadStudentCard(id);
      await downloadStudentCardPng(view, photo);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <PortalLine title={name}>
      {slot?.dat && <div>{slot.dat}</div>}
      {slot?.cabin && <div>{slot.cabin}</div>}
      <div className="my-1.5 flex flex-wrap gap-1.5">
        <Button variant="outline" size="sm" onClick={onOpen}>Hồ sơ – chụp giấy tờ</Button>
        <Can permission="exam:read">
          <Button variant="outline" size="sm" loading={busy} onClick={() => void downloadCard()}>Tải ảnh thẻ</Button>
        </Can>
      </div>
      <StatusBadge label={stepLabel(enrollment.workflow_step)} tone="muted" />
      <div className="mt-1">
        {progress.isError ? <span role="alert" className="text-destructive">{getErrorMessage(progress.error)}</span>
          : progress.isPending ? 'Đang tải tiến độ…'
          : practiceText(progress.data.data as ProgressView | undefined) || 'Chưa có định mức thực hành cho khoá này.'}
      </div>
    </PortalLine>
  );
}
