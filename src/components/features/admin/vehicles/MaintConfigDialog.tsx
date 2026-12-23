import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { applyServerValidation } from '@/lib/api-validation';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { getListMaintenanceQueryKey, useUpdateMaintenanceConfig } from '@/api/endpoints/vehicles/vehicles';
import type { ListMaintenance200DataItemsItem } from '@/api/models';

import { maintConfigSchema, type MaintConfigFormValues } from './maintenance.schema';

// Chu kỳ bảo dưỡng riêng của xe (CN-F03 §4): để trống = xoá override,
// về giá trị mặc định từ Cài đặt (vehicle.maintenance).
export function MaintConfigDialog({
  row,
  onClose,
}: {
  row: ListMaintenance200DataItemsItem;
  onClose: () => void;
}) {
  const update = useUpdateMaintenanceConfig();
  const pending = update.isPending;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<MaintConfigFormValues>({
    resolver: zodResolver(maintConfigSchema),
    defaultValues: {
      interval_km: row.interval_custom ? String(row.interval_km) : '',
      warn_km: row.warn_custom ? String(row.warn_km) : '',
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (pending || !row.vehicle_id) return;
    update.mutate(
      {
        id: row.vehicle_id,
        data: {
          maintenance_interval_km:
            values.interval_km === '' ? null : Number(values.interval_km),
          maintenance_warn_km:
            values.warn_km === '' ? null : Number(values.warn_km),
        },
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: getListMaintenanceQueryKey(),
          });
          toast.success(`Đã lưu chu kỳ bảo dưỡng cho ${row.plate_number}`);
          onClose();
        },
        onError: (err) => {
          if (!applyServerValidation(err, setError)) {
            setError('root', {
              type: 'server',
              message: getErrorMessage(err),
            });
          }
        },
      },
    );
  });

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      pending={pending}
      title={`Chu kỳ bảo dưỡng — ${row.plate_number}`}
      description="Để trống để dùng cấu hình mặc định trong Cài đặt. Ngưỡng cảnh báo phải nhỏ hơn chu kỳ; thay đổi không ảnh hưởng lịch sử bảo dưỡng đã ghi."
    >
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={`Chu kỳ riêng, km (mặc định: ${row.interval_custom ? '—' : row.interval_km.toLocaleString('vi-VN')})`}
            error={errors.interval_km?.message}
            hint={row.interval_custom ? `Đang dùng ${row.interval_km.toLocaleString('vi-VN')} km` : 'Đang dùng giá trị mặc định'}
          >
            <Input
              inputMode="numeric"
              placeholder="VD: 8000 — trống = mặc định"
              {...register('interval_km')}
            />
          </Field>
          <Field
            label={`Ngưỡng cảnh báo, km (mặc định: ${row.warn_custom ? '—' : row.warn_km.toLocaleString('vi-VN')})`}
            error={errors.warn_km?.message}
            hint={row.warn_custom ? `Đang dùng ${row.warn_km.toLocaleString('vi-VN')} km` : 'Đang dùng giá trị mặc định'}
          >
            <Input
              inputMode="numeric"
              placeholder="VD: 800 — trống = mặc định"
              {...register('warn_km')}
            />
          </Field>
        </div>
        {errors.root?.message && (
          <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm text-destructive">
            {errors.root.message}
          </p>
        )}
        <div className="ops-dialog-actions">
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Huỷ
          </Button>
          <Button type="submit" loading={pending}>
            {pending ? 'Đang lưu...' : 'Lưu cấu hình'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
