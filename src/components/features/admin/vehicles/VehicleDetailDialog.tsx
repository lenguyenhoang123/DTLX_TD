import { useState } from 'react';
import { FormDialog } from '@/components/shared/FormDialog';
import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useGetVehicle } from '@/api/endpoints/vehicles/vehicles';
import { cn } from '@/lib/utils';
import { DetailRow } from '@/components/features/admin/common';
import { fmtDate, formatPlate } from '@/components/features/admin/format';

import { OWNERSHIP_LABELS, datStatusLabel, inspectionStepLabel } from './vehicle-meta';

import { DossierChecklist } from './DossierChecklist';
import { InspectionPanel } from './InspectionPanel';
import { MaintenancePanel } from './MaintenancePanel';
import { VehicleDocuments, VehiclePhoto } from './VehicleDocuments';
import { vehicleStatusBadge } from './vehicle-status';
import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';

// ---------- Detail dialog ----------

export function VehicleDetailDialog({ vehicleId, onClose }: { vehicleId: string; onClose: () => void }) {
  const [tab, setTab] = useState<'info' | 'inspection' | 'documents' | 'maintenance' | 'audit'>('info');
  const detail = useGetVehicle(vehicleId);
  const v = detail.data?.data;
  const tabs = [
    ['info', 'Thông tin'],
    ['inspection', 'Xét xe (5 trạng thái)'],
    ['documents', 'Hồ sơ'],
    ['maintenance', 'Bảo dưỡng'],
    ['audit', 'Lịch sử thay đổi'],
  ] as const;

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Xe ${v?.plate_number ?? ''}`}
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
      {detail.isPending && <Loading label="Đang tải chi tiết xe..." />}
      {detail.isError && (
        <p role="alert" className="p-3 text-sm text-destructive">
          {getErrorMessage(detail.error)}
        </p>
      )}
      {v && tab === 'info' && (
        <div className="space-y-4">
          {v.id && <VehiclePhoto vehicleId={v.id} photo={v.documents?.photo} />}
          <div>
            <DetailRow label="Biển số">{formatPlate(v.plate_number)}</DetailRow>
            <DetailRow label="Hiệu xe">
              {typeof v.compliance?.brand === 'string' && v.compliance.brand
                ? v.compliance.brand
                : 'Chưa cấu hình'}
            </DetailRow>
            <DetailRow label="Hạng đào tạo">{v.license_class || '—'}</DetailRow>
            <DetailRow label="Loại sở hữu">
              {v.ownership_type ? OWNERSHIP_LABELS[v.ownership_type] : '—'}
            </DetailRow>
            <DetailRow label="Nhà đầu tư">
              {[v.investor_code, v.investor_name].filter(Boolean).join(' · ') ||
                v.investor_id ||
                '—'}
            </DetailRow>
            <DetailRow label="Số GPHĐ tập lái">{v.permit_no || '—'}</DetailRow>
            <DetailRow label="Ngày cấp GP">
              {typeof v.compliance?.permit_issued_at === 'string'
                ? fmtDate(v.compliance.permit_issued_at)
                : 'Chưa cấu hình'}
            </DetailRow>
            <DetailRow label="Hạn giấy phép">{fmtDate(v.permit_expires_at)}</DetailRow>
            <DetailRow label="Hạn đăng kiểm">{fmtDate(v.inspection_expires_at)}</DetailRow>
            <DetailRow label="Hạn bảo hiểm">{fmtDate(v.insurance_expires_at)}</DetailRow>
            <DetailRow label="Hạn HĐ thuê">{fmtDate(v.rental_expires_at)}</DetailRow>
            <DetailRow label="DAT IMEI">{v.dat_imei || '—'}</DetailRow>
            <DetailRow label="Trạng thái DAT">{datStatusLabel(v.dat_status)}</DetailRow>
            <DetailRow label="Trạng thái">{vehicleStatusBadge(v.status)}</DetailRow>
            <DetailRow label="Bước xét xe">{inspectionStepLabel(v.inspection_step)}</DetailRow>
            <DetailRow label="Ghi chú">{v.note || '—'}</DetailRow>
          </div>
          <DossierChecklist vehicle={v} />
        </div>
      )}
      {v && tab === 'inspection' && <InspectionPanel vehicle={v} />}
      {v && tab === 'documents' && v.id && (
        <VehicleDocuments vehicleId={v.id} documents={v.documents} />
      )}
      {v && tab === 'maintenance' && v.id && <MaintenancePanel vehicleId={v.id} />}
      {tab === 'audit' && <RecordHistoryTab entityType="vehicles" entityId={vehicleId} />}
    </FormDialog>
  );
}