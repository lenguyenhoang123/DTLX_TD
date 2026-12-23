import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { applyServerValidation } from '@/lib/api-validation';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { getListMaintenanceQueryKey, getMaintenanceHistoryQueryKey, useCreateMaintenanceRecord } from '@/api/endpoints/vehicles/vehicles';
import type { ListMaintenance200DataItemsItem } from '@/api/models';

import { fmtKm } from './maintenance-meta';
import { recordSchema, type RecordFormValues } from './maintenance.schema';

// Ghi nhận bảo dưỡng hoàn tất (CN-F03 §6): BE cập nhật mốc
// last_service_* trong cùng transaction — không ghi đè bản ghi cũ.
export function MaintenanceRecordDialog({
  row,
  onClose,
}: {
  row: ListMaintenance200DataItemsItem;
  onClose: () => void;
}) {
  const create = useCreateMaintenanceRecord();
  const pending = create.isPending;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RecordFormValues>({
    resolver: zodResolver(recordSchema),
    defaultValues: {
      performed_at: new Date().toISOString().slice(0, 10),
      km_at_service:
        row.current_km != null ? String(row.current_km) : '',
      work_content: '',
      next_interval_km: '',
      location: '',
      cost: '',
      invoice_id: '',
      note: '',
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (pending || !row.vehicle_id) return;
    const km = Number(values.km_at_service);
    if (row.current_km != null && km > row.current_km) {
      setError('km_at_service', {
        type: 'server',
        message: 'Km bảo dưỡng không được lớn hơn số km hiện tại.',
      });
      return;
    }
    create.mutate(
      {
        id: row.vehicle_id,
        data: {
          performed_at: values.performed_at,
          km_at_service: km,
          ...(values.next_interval_km && { next_interval_km: Number(values.next_interval_km) }),
          work_content: values.work_content.trim(),
          ...(values.location.trim()
            ? { location: values.location.trim() }
            : {}),
          ...(values.cost !== '' ? { cost: Number(values.cost) } : {}),
          ...(values.invoice_id.trim()
            ? { invoice_id: values.invoice_id.trim() }
            : {}),
          ...(values.note.trim() ? { note: values.note.trim() } : {}),
        },
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: getListMaintenanceQueryKey(),
          });
          void queryClient.invalidateQueries({
            queryKey: getMaintenanceHistoryQueryKey(row.vehicle_id),
          });
          toast.success(`Đã ghi bảo dưỡng cho ${row.plate_number}`);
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
      title={`Ghi bảo dưỡng — ${row.plate_number}`}
      description={`Km hiện tại: ${fmtKm(row.current_km)} · Mốc bảo dưỡng gần nhất: ${fmtKm(row.last_service_km)}`}
    >
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Ngày bảo dưỡng"
            required
            error={errors.performed_at?.message}
          >
            <Input type="date" {...register('performed_at')} />
          </Field>
          <Field
            label="Km tại thời điểm bảo dưỡng"
            required
            error={errors.km_at_service?.message}
          >
            <Input inputMode="numeric" {...register('km_at_service')} />
          </Field>
          <Field label="Chu kỳ tiếp theo (km)" error={errors.next_interval_km?.message} hint={`Chu kỳ hiện tại: ${fmtKm(row.interval_km)}`}>
            <Input type="number" min={1} max={1000000} placeholder={String(row.interval_km ?? '')} {...register('next_interval_km')} />
          </Field>
          <Field
            label="Nội dung công việc"
            required
            error={errors.work_content?.message}
            className="sm:col-span-2"
          >
            <Input
              placeholder="VD: Thay dầu động cơ, lọc gió, má phanh..."
              {...register('work_content')}
            />
          </Field>
          <Field label="Nơi thực hiện" error={errors.location?.message}>
            <Input
              placeholder="Garage / xưởng..."
              {...register('location')}
            />
          </Field>
          <Field label="Chi phí (đ)" error={errors.cost?.message}>
            <Input
              inputMode="numeric"
              placeholder="VD: 1500000"
              {...register('cost')}
            />
          </Field>
          <Field
            label="Mã hóa đơn liên quan"
            error={errors.invoice_id?.message}
            hint="Mã định danh hóa đơn xe trong sổ tài chính (nếu có)"
            className="sm:col-span-2"
          >
            <Input {...register('invoice_id')} />
          </Field>
          <Field
            label="Ghi chú"
            error={errors.note?.message}
            className="sm:col-span-2"
          >
            <Input {...register('note')} />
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
            {pending ? 'Đang lưu...' : 'Ghi bảo dưỡng'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
