import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { queryClient } from '@/lib/query-client';
import {
  getGetVehicleQueryKey,
  getListVehiclesQueryKey,
  moveInspectionStep,
} from '@/api/endpoints/vehicles/vehicles';
import type { Vehicle } from '@/api/models';
import { permitRequest, permitSaveBody, stepErrorMessage } from './inspection-logic';

/**
 * Hộp sau khi bước "Đã cấp giấy phép" đã được lưu: nhập số và hạn giấy
 * phép mới. "Để sau" đóng hộp và giữ nguyên bước 4; "Lưu" ghi số, hạn mới
 * (xe tự tính lại lưu lượng khi đọc lại) và có nhật ký ở máy chủ.
 */
export function PermitDialog({
  vehicle,
  onClose,
}: {
  vehicle: Vehicle;
  onClose: () => void;
}) {
  const [permitNo, setPermitNo] = useState(vehicle.permit_no ?? '');
  const [expiresAt, setExpiresAt] = useState('');
  const [pending, setPending] = useState(false);
  const canSave = permitSaveBody(permitNo, expiresAt) !== null;

  const save = async () => {
    const req = permitRequest(vehicle.id ?? '', 'save', { permitNo, expiresAt });
    if (!req || pending) return;
    setPending(true);
    try {
      await moveInspectionStep(req.id, req.body);
      void queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetVehicleQueryKey(req.id) });
      toast.success(`Đã lưu giấy phép mới cho xe ${vehicle.plate_number ?? ''}`);
      onClose();
    } catch (err) {
      const message = stepErrorMessage(err);
      if (message) toast.error(message);
    } finally {
      setPending(false);
    }
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      pending={pending}
      title={`Giấy phép xe tập lái mới – ${vehicle.plate_number ?? ''}`}
      description="Bước đã lưu là Đã cấp giấy phép. Nhập số và hạn giấy phép mới, hoặc Để sau để bổ sung sau."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Số giấy phép">
            <Input
              value={permitNo}
              maxLength={50}
              onChange={(e) => setPermitNo(e.target.value)}
              disabled={pending}
            />
          </Field>
          <Field label="Ngày hết hạn">
            <Input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              disabled={pending}
            />
          </Field>
        </div>
        <div className="ops-dialog-actions">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Để sau
          </Button>
          <Button onClick={() => void save()} loading={pending} disabled={!canSave}>
            Lưu
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
