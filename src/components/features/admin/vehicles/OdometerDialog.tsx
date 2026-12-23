import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { applyServerValidation } from '@/lib/api-validation';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { getListMaintenanceQueryKey, useUpdateOdometer } from '@/api/endpoints/vehicles/vehicles';
import type { ListMaintenance200DataItemsItem } from '@/api/models';

import { fmtKm } from './maintenance-meta';
import { odometerSchema, type OdometerFormValues } from './maintenance.schema';

// Cập nhật km một xe (CN-F03 §5): không được giảm — giảm cần thao
// tác hiệu chỉnh riêng (CorrectionDialog, quyền vehicle:manage).
export function OdometerDialog({
  row,
  onClose,
}: {
  row: ListMaintenance200DataItemsItem;
  onClose: () => void;
}) {
  const update = useUpdateOdometer();
  const pending = update.isPending;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OdometerFormValues>({
    resolver: zodResolver(odometerSchema),
    defaultValues: {
      km: row.current_km != null ? String(row.current_km) : '',
      recorded_at: new Date().toISOString().slice(0, 10),
      note: '',
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (pending || !row.vehicle_id) return;
    const km = Number(values.km);
    if (row.current_km != null && km < row.current_km) {
      setError('km', {
        type: 'server',
        message: 'Không được giảm số km — dùng thao tác hiệu chỉnh.',
      });
      return;
    }
    update.mutate(
      {
        id: row.vehicle_id,
        data: {
          km,
          ...(values.recorded_at ? { recorded_at: values.recorded_at } : {}),
          ...(values.note.trim() ? { note: values.note.trim() } : {}),
        },
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: getListMaintenanceQueryKey(),
          });
          toast.success(`Đã cập nhật km cho ${row.plate_number}`);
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
      title={`Cập nhật km — ${row.plate_number}`}
      description="Số km mới không được nhỏ hơn số km hiện tại. Trường hợp nhập sai hoặc thay đồng hồ dùng thao tác hiệu chỉnh (quyền quản lý xe)."
    >
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={`Km mới (hiện tại: ${fmtKm(row.current_km)})`}
            required
            error={errors.km?.message}
          >
            <Input
              inputMode="numeric"
              placeholder="VD: 45200"
              {...register('km')}
            />
          </Field>
          <Field label="Ngày ghi nhận" error={errors.recorded_at?.message}>
            <Input type="date" {...register('recorded_at')} />
          </Field>
          <Field
            label="Ghi chú"
            error={errors.note?.message}
            className="sm:col-span-2"
          >
            <Input
              placeholder="Nguồn: tài xế báo, đọc đồng hồ..."
              {...register('note')}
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
            {pending ? 'Đang lưu...' : 'Cập nhật km'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
