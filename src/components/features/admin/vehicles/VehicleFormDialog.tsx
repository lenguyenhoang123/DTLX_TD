import { useState } from 'react';
import { AssignmentPicker } from '@/components/shared/AssignmentPicker';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { applyServerValidation } from '@/lib/api-validation';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { getListVehiclesQueryKey, getGetVehicleQueryKey, useCreateVehicle, useUpdateVehicle } from '@/api/endpoints/vehicles/vehicles';
import { useIfMatchHeader } from '@/lib/if-match';
import { useListVehicleInvestorOptions } from '@/api/endpoints/vehicles/vehicles';
import { DatStatus } from '@/api/models';
import type { Vehicle, VehicleCreateRequest, VehicleUpdateRequest } from '@/api/models';

import { OWNERSHIP_LABELS, VEHICLE_STATUS_LABELS, LICENSE_CLASSES, DAT_STATUS_LABELS } from './vehicle-meta';

import { formSchema, type FormValues } from './vehicle.schema';
import { formatPlate } from '../format';

function InvestorPicker(props: { value: string; selectedLabel?: string; onChange: (value: string) => void; error?: string; disabled?: boolean }) {
  const [search, setSearch] = useState('');
  const query = useListVehicleInvestorOptions({ search: search.trim(), page: 1, per_page: 25 });
  return <AssignmentPicker {...props} label="Nhà đầu tư" placeholder="Tìm nhà đầu tư" required
    search={search} setSearch={setSearch} loading={query.isFetching} failed={query.isError}
    options={(query.data?.data ?? []).map((option) => ({ id: option.id, label: option.full_name }))} />;
}

export function VehicleFormDialog({
  vehicle,
  onClose,
}: {
  vehicle: Vehicle | null | 'new';
  onClose: () => void;
}) {
  const isNew = vehicle === 'new';
  const editing = isNew ? null : vehicle;
  const create = useCreateVehicle();
  const ifMatch = useIfMatchHeader('vehicles', editing?.id, editing?.version, onClose);
  const update = useUpdateVehicle({ request: { headers: ifMatch.header } });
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
      plate_number: editing?.plate_number ?? '',
      license_class: editing?.license_class ?? '',
      ownership_type: editing?.ownership_type ?? '',
      investor_id: editing?.investor_id ?? '',
      permit_no: editing?.permit_no ?? '',
      permit_expires_at: editing?.permit_expires_at?.slice(0, 10) ?? '',
      inspection_expires_at: editing?.inspection_expires_at?.slice(0, 10) ?? '',
      insurance_expires_at: editing?.insurance_expires_at?.slice(0, 10) ?? '',
      rental_expires_at: editing?.rental_expires_at?.slice(0, 10) ?? '',
      dat_imei: editing?.dat_imei ?? '',
      dat_status: editing?.dat_status ?? '',
      brand:
        editing?.compliance && typeof editing.compliance.brand === 'string'
          ? editing.compliance.brand
          : '',
      permit_issued_at:
        editing?.compliance && typeof editing.compliance.permit_issued_at === 'string'
          ? editing.compliance.permit_issued_at.slice(0, 10)
          : '',
      status: editing?.status ?? 'ACTIVE',
      note: editing?.note ?? '',
    },
  });
  const ownership = watch('ownership_type');

  const onSubmit = handleSubmit((values) => {
    if (pending) return;
    if (values.ownership_type === 'INVESTOR' && !values.investor_id.trim()) {
      setError('investor_id', {
        type: 'server',
        message: 'Xe nhà đầu tư bắt buộc chọn nhà đầu tư.',
      });
      return;
    }
    const dateOr = (v: string) => (v ? v : undefined);
    const strOr = (v: string) => (v.trim() ? v.trim() : undefined);
    const onError = (err: unknown) => {
      const apiErr = toApiError(err);
      if (apiErr.code === 'CONFLICT') {
        setError('plate_number', { type: 'server', message: 'Biển số đã tồn tại.' });
        return;
      }
      const mapped = applyServerValidation(err, setError);
      if (!mapped) setError('root', { type: 'server', message: getErrorMessage(err) });
    };
    const done = (msg: string) => () => {
      void queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
      if (editing?.id)
        void queryClient.invalidateQueries({ queryKey: getGetVehicleQueryKey(editing.id) });
      toast.success(msg);
      onClose();
    };
    if (isNew) {
      const data: VehicleCreateRequest = {
        plate_number: formatPlate(values.plate_number),
        license_class: values.license_class,
        ownership_type: values.ownership_type as VehicleCreateRequest['ownership_type'],
        ...(values.investor_id ? { investor_id: values.investor_id } : {}),
        ...(strOr(values.permit_no) ? { permit_no: values.permit_no } : {}),
        ...(dateOr(values.permit_expires_at)
          ? { permit_expires_at: values.permit_expires_at }
          : {}),
        ...(dateOr(values.inspection_expires_at)
          ? { inspection_expires_at: values.inspection_expires_at }
          : {}),
        ...(dateOr(values.insurance_expires_at)
          ? { insurance_expires_at: values.insurance_expires_at }
          : {}),
        ...(dateOr(values.rental_expires_at)
          ? { rental_expires_at: values.rental_expires_at }
          : {}),
        ...(strOr(values.dat_imei) ? { dat_imei: values.dat_imei } : {}),
        ...(strOr(values.dat_status) ? { dat_status: values.dat_status as DatStatus } : {}),
        ...(strOr(values.brand) ? { brand: values.brand } : {}),
        ...(dateOr(values.permit_issued_at) ? { permit_issued_at: values.permit_issued_at } : {}),
        ...(values.status ? { status: values.status as VehicleCreateRequest['status'] } : {}),
        ...(strOr(values.note) ? { note: values.note } : {}),
      };
      create.mutate({ data }, { onSuccess: done(`Đã tạo xe ${values.plate_number}`), onError });
    } else if (editing?.id) {
      const data: VehicleUpdateRequest = {
        plate_number: formatPlate(values.plate_number),
        license_class: values.license_class,
        ownership_type: values.ownership_type as VehicleUpdateRequest['ownership_type'],
        ...(values.ownership_type === 'INVESTOR' && values.investor_id
          ? { investor_id: values.investor_id }
          : { clear_investor: true }),
        permit_no: values.permit_no || null,
        ...(values.permit_expires_at ? { permit_expires_at: values.permit_expires_at } : {}),
        ...(values.inspection_expires_at
          ? { inspection_expires_at: values.inspection_expires_at }
          : {}),
        ...(values.insurance_expires_at
          ? { insurance_expires_at: values.insurance_expires_at }
          : {}),
        ...(values.rental_expires_at ? { rental_expires_at: values.rental_expires_at } : {}),
        dat_imei: values.dat_imei || null,
        dat_status: (values.dat_status || null) as DatStatus,
        brand: values.brand || null,
        ...(values.permit_issued_at ? { permit_issued_at: values.permit_issued_at } : {}),
        status: values.status as VehicleUpdateRequest['status'],
        note: values.note || null,
      };
      update.mutate({ id: editing.id, data }, { onSuccess: done('Đã cập nhật xe'), onError });
    }
  });

  return (
    <FormDialog
      open={vehicle !== null}
      onOpenChange={(open) => !open && onClose()}
      pending={pending}
      title={isNew ? 'Thêm xe tập lái' : `Sửa xe ${editing?.plate_number ?? ''}`}
      description="Bước xét xe định kỳ được cập nhật tại phân hệ Xét xe – giấy phép xe tập lái."
    >
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Biển số" required error={errors.plate_number?.message}>
            <Input
              placeholder="51H-123.45"
              {...register('plate_number', {
                onBlur: (e) => setValue('plate_number', formatPlate(e.target.value)),
              })}
            />
          </Field>
          <Field label="Hạng đào tạo" required error={errors.license_class?.message}>
            <Select {...register('license_class')}>
              <option value="">-- Hạng --</option>
              {editing?.license_class && !LICENSE_CLASSES.includes(editing.license_class) && (
                  <option value={editing.license_class}>{editing.license_class}</option>
                )}
                {LICENSE_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Loại sở hữu" required error={errors.ownership_type?.message}>
            <Select {...register('ownership_type')}>
              <option value="">-- Loại sở hữu --</option>
              {Object.entries(OWNERSHIP_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          {ownership === 'INVESTOR' && (
            <InvestorPicker
            selectedLabel={editing?.investor_name}
              value={watch('investor_id')}
              onChange={(v) => setValue('investor_id', v, { shouldValidate: true })}
              error={errors.investor_id?.message}
            />
          )}
          <Field label="Trạng thái" error={errors.status?.message}>
            <Select {...register('status')}>
              {Object.entries(VEHICLE_STATUS_LABELS).map(([v, m]) => (
                <option key={v} value={v}>
                  {m.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Hiệu xe" error={errors.brand?.message}>
            <Input placeholder="KIA Morning..." {...register('brand')} />
          </Field>
          <Field label="Số giấy phép tập lái" error={errors.permit_no?.message}>
            <Input {...register('permit_no')} />
          </Field>
          <Field label="Ngày cấp giấy phép" error={errors.permit_issued_at?.message}>
            <Input type="date" {...register('permit_issued_at')} />
          </Field>
          <Field label="Hạn giấy phép" error={errors.permit_expires_at?.message}>
            <Input type="date" {...register('permit_expires_at')} />
          </Field>
          <Field label="Hạn đăng kiểm" error={errors.inspection_expires_at?.message}>
            <Input type="date" {...register('inspection_expires_at')} />
          </Field>
          <Field label="Hạn bảo hiểm" error={errors.insurance_expires_at?.message}>
            <Input type="date" {...register('insurance_expires_at')} />
          </Field>
          {ownership === 'RENTED' && (
            <Field label="Hạn hợp đồng thuê" error={errors.rental_expires_at?.message}>
              <Input type="date" {...register('rental_expires_at')} />
            </Field>
          )}
          <Field label="DAT IMEI" error={errors.dat_imei?.message}>
            <Input {...register('dat_imei')} />
          </Field>
          <Field label="Trạng thái DAT" error={errors.dat_status?.message}>
            <Select {...register('dat_status')}>
              <option value="">Chưa rõ</option>
              {Object.entries(DAT_STATUS_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ghi chú" error={errors.note?.message} className="sm:col-span-3">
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
            {pending ? 'Đang lưu...' : isNew ? 'Tạo xe' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
