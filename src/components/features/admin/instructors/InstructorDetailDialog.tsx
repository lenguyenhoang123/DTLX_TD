import { useState } from 'react';
import { FormDialog } from '@/components/shared/FormDialog';
import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useGetInstructor } from '@/api/endpoints/instructors/instructors';
import { cn } from '@/lib/utils';
import { DetailRow } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';

import { INSTRUCTOR_TYPE_LABELS, EMPLOYMENT_LABELS } from './instructor-meta';

import { ChecklistTab, InstructorHistory, InstructorDocuments, InstructorPhoto } from './InstructorDetailPanels';
import { instructorStatusBadge } from './instructor-status';
import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';

export function InstructorDetailDialog({
  instructorId,
  onClose,
  initialTab = 'info',
}: {
  instructorId: string;
  onClose: () => void;
  initialTab?: 'info' | 'documents';
}) {
  const [tab, setTab] = useState<'info' | 'history' | 'documents' | 'checklist' | 'audit'>(initialTab);
  const detail = useGetInstructor(instructorId);
  const t = detail.data?.data;
  const tabs = [
    ['info', 'Thông tin'],
    ['checklist', 'Kiểm tra hồ sơ'],
    ['history', 'Lịch sử vào/ra'],
    ['documents', 'Hồ sơ'],
    ['audit', 'Lịch sử thay đổi'],
  ] as const;

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Giáo viên ${t?.code ?? ''}`}
    >
      <div className="mb-4 flex gap-1 border-b">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              'border-b-2 px-3 py-2 text-sm font-medium',
              tab === key
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {detail.isPending && <Loading label="Đang tải chi tiết giáo viên..." />}
      {detail.isError && (
        <p role="alert" className="p-3 text-sm text-destructive">
          {getErrorMessage(detail.error)}
        </p>
      )}
      {t && tab === 'info' && (
        <div className="space-y-4">
          {t.id && <InstructorPhoto instructorId={t.id} photo={t.documents?.photo} />}
          <div>
          <DetailRow label="Mã giáo viên">{t.code}</DetailRow>
          <DetailRow label="Mã nội bộ">
            {String(t.compliance?.internal_code ?? '') || (
              <span className="font-normal text-muted-foreground">
                Chưa cấp — cấu hình "Mã đơn vị" trong Cài đặt để tự sinh
              </span>
            )}
          </DetailRow>
          <DetailRow label="Họ tên">{t.full_name}</DetailRow>
          <DetailRow label="Loại giáo viên">
            {t.instructor_type ? INSTRUCTOR_TYPE_LABELS[t.instructor_type] : '—'}
          </DetailRow>
          <DetailRow label="Hạng đào tạo">{t.license_class || '—'}</DetailRow>
          <DetailRow label="Xe phân công">{t.vehicle_plate || t.vehicle_id || '—'}</DetailRow>
          <DetailRow label="Nhà đầu tư">
            {[t.investor_code, t.investor_name].filter(Boolean).join(' · ') || '—'}
          </DetailRow>
          <DetailRow label="Hạn chứng chỉ">{fmtDate(t.cert_expires_at)}</DetailRow>
          <DetailRow label="Điện thoại">{t.phone || '—'}</DetailRow>
          <DetailRow label="Zalo">{t.has_zalo ? 'Có' : 'Không'}</DetailRow>
          <DetailRow label="Chế độ làm việc">
            {t.employment_type ? EMPLOYMENT_LABELS[t.employment_type] : '—'}
          </DetailRow>
          <DetailRow label="Trạng thái">{instructorStatusBadge(t.status)}</DetailRow>
          <DetailRow label="Ngày vào làm">{fmtDate(t.hired_at)}</DetailRow>
          </div>
        </div>
      )}
      {t && tab === 'checklist' && <ChecklistTab instructor={t} />}
      {t && tab === 'history' && <InstructorHistory history={t.history} />}
      {t && tab === 'documents' && t.id && (
        <InstructorDocuments instructorId={t.id} documents={t.documents} />
      )}
      {tab === 'audit' && (
        <RecordHistoryTab entityType="instructors" entityId={instructorId} />
      )}
    </FormDialog>
  );
}