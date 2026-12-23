import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Loading } from '@/components/shared/Feedback';
import { DetailRow } from '@/components/features/admin/common';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { useIfMatchHeader } from '@/lib/if-match';
import { queryClient } from '@/lib/query-client';
import {
  getGetVehicleQueryKey,
  getListVehiclesQueryKey,
  updateVehicle,
  useGetVehicle,
} from '@/api/endpoints/vehicles/vehicles';
import type { Vehicle, VehicleUpdateRequest } from '@/api/models';
import { VehicleDocuments } from '@/components/features/admin/vehicles/VehicleDocuments';
import { fmtVnDate, OWNERSHIP_LABELS } from '@/components/features/admin/vehicles/vehicle-meta';
import { investorOf } from './inspection-logic';

/**
 * Hộp "Giấy tờ" của một dòng xét xe: chủ xe, nguồn gốc, số GPXTL, bốn ô
 * hạn, nút Lưu và ảnh giấy tờ (dùng lại thành phần hồ sơ xe).
 */
export function VehiclePapersDialog({
  vehicleId,
  onClose,
}: {
  vehicleId: string;
  onClose: () => void;
}) {
  const detail = useGetVehicle(vehicleId);
  const v = detail.data?.data;
  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={v ? `Giấy tờ xe ${v.plate_number ?? ''}` : 'Giấy tờ xe'}
      className="max-w-4xl"
    >
      {detail.isPending && <Loading label="Đang tải hồ sơ xe..." />}
      {detail.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(detail.error)}
        </p>
      )}
      {v && <PapersForm key={v.id} vehicle={v} onClose={onClose} />}
    </FormDialog>
  );
}

const DATE_FIELDS = [
  ['inspection_expires_at', 'Hạn đăng kiểm'],
  ['insurance_expires_at', 'Hạn bảo hiểm'],
  ['rental_expires_at', 'Hạn hợp đồng thuê'],
  ['permit_expires_at', 'Hạn giấy phép tập lái'],
] as const;

function PapersForm({ vehicle, onClose }: { vehicle: Vehicle; onClose: () => void }) {
  const permissions = useAuthStore((s) => s.permissions);
  const canManage = hasPermission(permissions, 'vehicle:manage');
  // Biểu mẫu giữ ô nhập riêng: bấm Tải lại ở hộp xung đột thì đóng biểu
  // mẫu (tham số thứ 4) để không ghi đè thay đổi của người khác.
  const ifMatch = useIfMatchHeader('vehicles', vehicle.id, vehicle.version, onClose);
  const [form, setForm] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      DATE_FIELDS.map(([key]) => [key, (vehicle[key] ?? '').slice(0, 10)]),
    ),
  );
  const [pending, setPending] = useState(false);

  const save = async () => {
    if (!vehicle.id || pending) return;
    const data: VehicleUpdateRequest = {};
    for (const [key] of DATE_FIELDS) {
      const value = form[key];
      if (value) data[key] = value;
    }
    setPending(true);
    try {
      const res = await updateVehicle(vehicle.id, data, { headers: ifMatch.header });
      ifMatch.adopt(res.data?.version);
      void queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetVehicleQueryKey(vehicle.id) });
      toast.success('Đã lưu hạn giấy tờ xe');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <DetailRow label="Chủ xe">{investorOf(vehicle)}</DetailRow>
        <DetailRow label="Nguồn gốc">
          {vehicle.ownership_type
            ? (OWNERSHIP_LABELS[vehicle.ownership_type] ?? vehicle.ownership_type)
            : '—'}
        </DetailRow>
        <DetailRow label="Số GPXTL">{vehicle.permit_no || '—'}</DetailRow>
        <DetailRow label="Hạn GPXTL hiện tại">{fmtVnDate(vehicle.permit_expires_at)}</DetailRow>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {DATE_FIELDS.map(([key, label]) => (
          <Field key={key} label={label}>
            <Input
              type="date"
              value={form[key] ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
              disabled={!canManage || pending}
            />
          </Field>
        ))}
      </div>
      {canManage && (
        <div className="ops-dialog-actions">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Đóng
          </Button>
          <Button onClick={() => void save()} loading={pending}>
            Lưu
          </Button>
        </div>
      )}
      {vehicle.id && (
        <div className="border-t pt-3">
          <VehicleDocuments vehicleId={vehicle.id} documents={vehicle.documents} />
        </div>
      )}
    </div>
  );
}
