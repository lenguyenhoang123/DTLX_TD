import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { applyServerValidation } from '@/lib/api-validation';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { getListMaintenanceQueryKey, useCorrectOdometer } from '@/api/endpoints/vehicles/vehicles';
import type { ListMaintenance200DataItemsItem } from '@/api/models';

import { fmtKm } from './maintenance-meta';
import { correctionSchema, type CorrectionFormValues } from './maintenance.schema';

// Hiệu chỉnh km (CN-F03 §5): được GIẢM — dành cho nhập sai / thay
// đồng hồ công-tơ-mét. Quyền vehicle:manage + lý do bắt buộc + audit.
export function CorrectionDialog({
  row,
  onClose,
}: {
  row: ListMaintenance200DataItemsItem;
  onClose: () => void;
}) {
  const correct = useCorrectOdometer();
  const pending = correct.isPending;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CorrectionFormValues>({
    resolver: zodResolver(correctionSchema),
    defaultValues: {
      km: row.current_km != null ? String(row.current_km) : '',
      reason: '',
      recorded_at: new Date().toISOString().slice(0, 10),
      note: '',
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (pending || !row.vehicle_id) return;
    correct.mutate(
      {
        id: row.vehicle_id,
        data: {
          km: Number(values.km),
          reason: values.reason.trim(),
          ...(values.recorded_at ? { recorded_at: values.recorded_at } : {}),
          ...(values.note.trim() ? { note: values.note.trim() } : {}),
        },
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: getListMaintenanceQueryKey(),
          });
          toast.success(`Đã hiệu chỉnh km cho ${row.plate_number}`);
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
      title={`Hiệu chỉnh km — ${row.plate_number}`}
      description="Thao tác được phép giảm số km (nhập sai, thay đồng hồ công-tơ-mét) — lý do bắt buộc và được ghi vào nhật ký kiểm toán."
    >
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={`Km sau hiệu chỉnh (hiện tại: ${fmtKm(row.current_km)})`}
            required
            error={errors.km?.message}
          >
            <Input inputMode="numeric" {...register('km')} />
          </Field>
          <Field label="Ngày ghi nhận" error={errors.recorded_at?.message}>
            <Input type="date" {...register('recorded_at')} />
          </Field>
          <Field
            label="Lý do hiệu chỉnh"
            required
            error={errors.reason?.message}
            className="sm:col-span-2"
          >
            <Input
              placeholder="VD: Nhập sai ở lần ghi trước / đã thay đồng hồ"
              {...register('reason')}
            />
          </Field>
          <Field
            label="Ghi chú thêm"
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
            {pending ? 'Đang lưu...' : 'Hiệu chỉnh km'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
