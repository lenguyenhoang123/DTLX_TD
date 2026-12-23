import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { hasPermission } from '@/auth/permissions';
import { applyServerValidation } from '@/lib/api-validation';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useIfMatchHeader } from '@/lib/if-match';
import { useAuthStore } from '@/stores/auth';
import { getListInstructorsQueryKey, getGetInstructorQueryKey, useCreateInstructor, useUpdateInstructor } from '@/api/endpoints/instructors/instructors';
import { useListVehicles } from '@/api/endpoints/vehicles/vehicles';
import type { Instructor, InstructorCreateRequest, InstructorUpdateRequest } from '@/api/models';

import { INSTRUCTOR_TYPE_LABELS, EMPLOYMENT_LABELS, INSTRUCTOR_STATUS_LABELS, LICENSE_CLASSES } from './instructor-meta';

import { formSchema, type FormValues } from './instructor.schema';

function VehiclePicker({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  const canRead = hasPermission(
    useAuthStore((s) => s.permissions),
    'vehicle:read',
  );
  const vehicles = useListVehicles(
    { per_page: 100, status: 'ACTIVE', sort: 'plate_number' },
    { query: { enabled: canRead } },
  );
  if (!canRead) {
    return (
      <Field
        label="Mã xe phân công"
        error={error}
        hint="Không tải được danh sách xe — nhập trực tiếp mã định danh xe"
      >
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Mã định danh tài khoản (để trống nếu chưa phân công)"
        />
      </Field>
    );
  }
  return (
    <Field label="Xe phân công" error={error}>
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">-- Không phân công --</option>
        {(vehicles.data?.data ?? []).map((v) => (
          <option key={v.id} value={v.id}>
            {v.plate_number} {v.license_class ? `(${v.license_class})` : ''}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function InstructorFormDialog({
  instructor,
  onClose,
}: {
  instructor: Instructor | null | 'new';
  onClose: () => void;
}) {
  const isNew = instructor === 'new';
  const editing = isNew ? null : instructor;
  const create = useCreateInstructor();
  const ifMatch = useIfMatchHeader('instructors', editing?.id, editing?.version, onClose);
  const update = useUpdateInstructor({ request: { headers: ifMatch.header } });
  const pending = create.isPending || update.isPending;
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      code: editing?.code ?? '',
      full_name: editing?.full_name ?? '',
      instructor_type: editing?.instructor_type ?? '',
      license_class: editing?.license_class ?? '',
      vehicle_id: editing?.vehicle_id ?? '',
      cert_expires_at: editing?.cert_expires_at?.slice(0, 10) ?? '',
      phone: editing?.phone ?? '',
      has_zalo: editing?.has_zalo ?? false,
      employment_type: editing?.employment_type ?? '',
      status: editing?.status ?? 'ACTIVE',
      hired_at: editing?.hired_at?.slice(0, 10) ?? '',
      history_note: '',
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (pending) return;
    const onError = (err: unknown) => {
      const apiErr = toApiError(err);
      if (apiErr.code === 'CONFLICT') {
        setError('code', { type: 'server', message: 'Mã giáo viên đã tồn tại.' });
        return;
      }
      const mapped = applyServerValidation(err, setError);
      if (!mapped) setError('root', { type: 'server', message: getErrorMessage(err) });
    };
    const done = (msg: string) => () => {
      void queryClient.invalidateQueries({ queryKey: getListInstructorsQueryKey() });
      if (editing?.id)
        void queryClient.invalidateQueries({ queryKey: getGetInstructorQueryKey(editing.id) });
      toast.success(msg);
      onClose();
    };
    if (isNew) {
      const data: InstructorCreateRequest = {
        code: values.code.trim(),
        full_name: values.full_name.trim(),
        instructor_type: values.instructor_type as InstructorCreateRequest['instructor_type'],
        ...(values.license_class ? { license_class: values.license_class } : {}),
        ...(values.vehicle_id ? { vehicle_id: values.vehicle_id } : {}),
        ...(values.cert_expires_at ? { cert_expires_at: values.cert_expires_at } : {}),
        ...(values.phone ? { phone: values.phone } : {}),
        has_zalo: values.has_zalo,
        ...(values.employment_type
          ? {
              employment_type: values.employment_type as InstructorCreateRequest['employment_type'],
            }
          : {}),
        ...(values.hired_at ? { hired_at: values.hired_at } : {}),
      };
      create.mutate({ data }, { onSuccess: done(`Đã tạo giáo viên ${values.code}`), onError });
    } else if (editing?.id) {
      const data: InstructorUpdateRequest = {
        full_name: values.full_name.trim(),
        instructor_type: values.instructor_type as InstructorUpdateRequest['instructor_type'],
        license_class: values.license_class || null,
        ...(values.vehicle_id ? { vehicle_id: values.vehicle_id } : { clear_vehicle: true }),
        ...(values.cert_expires_at ? { cert_expires_at: values.cert_expires_at } : {}),
        phone: values.phone || null,
        has_zalo: values.has_zalo,
        employment_type: (values.employment_type ||
          null) as InstructorUpdateRequest['employment_type'],
        status: values.status as InstructorUpdateRequest['status'],
        ...(values.hired_at ? { hired_at: values.hired_at } : {}),
        ...(values.history_note ? { history_note: values.history_note } : {}),
      };
      update.mutate(
        { id: editing.id, data },
        { onSuccess: done('Đã cập nhật giáo viên'), onError },
      );
    }
  });

  return (
    <FormDialog
      open={instructor !== null}
      onOpenChange={(open) => !open && onClose()}
      pending={pending}
      title={isNew ? 'Thêm giáo viên' : `Sửa giáo viên ${editing?.code ?? ''}`}
      description="Lịch sử vào/ra được hệ thống tự động ghi nhận khi thay đổi trạng thái hoặc xe phân công."
    >
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Mã giáo viên (Sở cấp)" required={isNew} error={errors.code?.message}>
            <Input disabled={!isNew} placeholder="GV-001" {...register('code')} />
          </Field>
          <Field label="Họ tên" required error={errors.full_name?.message}>
            <Input {...register('full_name')} />
          </Field>
          <Field label="Loại giáo viên" required error={errors.instructor_type?.message}>
            <Select {...register('instructor_type')}>
              <option value="">-- Loại --</option>
              {Object.entries(INSTRUCTOR_TYPE_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Hạng đào tạo" error={errors.license_class?.message}>
            <Select {...register('license_class')}>
              <option value="">-- Hạng --</option>
              {LICENSE_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <VehiclePicker
            value={watch('vehicle_id')}
            onChange={(v) => setValue('vehicle_id', v)}
            error={errors.vehicle_id?.message}
          />
          <Field label="Hạn chứng chỉ" error={errors.cert_expires_at?.message}>
            <Input type="date" {...register('cert_expires_at')} />
          </Field>
          <Field label="Điện thoại" error={errors.phone?.message}>
            <Input {...register('phone')} />
          </Field>
          <Field label="Loại hợp đồng" error={errors.employment_type?.message}>
            <Select {...register('employment_type')}>
              <option value="">-- Loại hợp đồng --</option>
              {Object.entries(EMPLOYMENT_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ngày vào làm" error={errors.hired_at?.message}>
            <Input type="date" {...register('hired_at')} />
          </Field>
          {!isNew && (
            <>
              <Field label="Trạng thái" error={errors.status?.message}>
                <Select {...register('status')}>
                  {Object.entries(INSTRUCTOR_STATUS_LABELS).map(([v, m]) => (
                    <option key={v} value={v}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Ghi chú lịch sử"
                error={errors.history_note?.message}
                hint="Lưu kèm vào lịch sử khi thay đổi trạng thái hoặc xe phân công"
                className="sm:col-span-2"
              >
                <Input maxLength={500} {...register('history_note')} />
              </Field>
            </>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" {...register('has_zalo')} />
          Có Zalo
        </label>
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
            {pending ? 'Đang lưu...' : isNew ? 'Tạo giáo viên' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
