import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { applyServerValidation } from '@/lib/api-validation';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useIfMatchHeader } from '@/lib/if-match';
import { useCreateInvestor, useUpdateInvestor } from '@/api/endpoints/investors/investors';
import type { Investor, InvestorCreateRequest, InvestorUpdateRequest } from '@/api/models';

import { formSchema, type FormValues } from './investor.schema';

export function InvestorFormDialog({
  investor,
  onClose,
}: {
  investor: Investor | null | 'new';
  onClose: () => void;
}) {
  const isNew = investor === 'new';
  const editing = isNew ? null : investor;
  const create = useCreateInvestor();
  const ifMatch = useIfMatchHeader('investors', editing?.id, editing?.version, onClose);
  const update = useUpdateInvestor({ request: { headers: ifMatch.header } });
  const pending = create.isPending || update.isPending;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      code: editing?.code ?? '',
      full_name: editing?.full_name ?? '',
      phone: editing?.phone ?? '',
      email: editing?.email ?? '',
      id_number: editing?.id_number ?? '',
      address: editing?.address ?? '',
      joined_at: editing?.joined_at?.slice(0, 10) ?? '',
      note: editing?.note ?? '',
      is_active: editing?.is_active ?? true,
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (pending) return;
    const onError = (err: unknown) => {
      const apiErr = toApiError(err);
      if (apiErr.code === 'CONFLICT') {
        setError('code', { type: 'server', message: 'Mã nhà đầu tư đã tồn tại.' });
        return;
      }
      const mapped = applyServerValidation(err, setError);
      if (!mapped) setError('root', { type: 'server', message: getErrorMessage(err) });
    };
    if (isNew) {
      const trimmedCode = values.code.trim();
      const data: InvestorCreateRequest = {
        ...(trimmedCode ? { code: trimmedCode } : {}),
        full_name: values.full_name.trim(),
        ...(values.phone ? { phone: values.phone } : {}),
        ...(values.email ? { email: values.email } : {}),
        ...(values.id_number ? { id_number: values.id_number } : {}),
        ...(values.address ? { address: values.address } : {}),
        ...(values.joined_at ? { joined_at: values.joined_at } : {}),
        ...(values.note ? { note: values.note } : {}),
      };
      create.mutate(
        { data },
        {
          onSuccess: (resp) => {
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/investors'] });
            toast.success(`Đã tạo nhà đầu tư ${resp.data?.code || trimmedCode || values.full_name}`);
            onClose();
          },
          onError,
        },
      );
    } else if (editing?.id) {
      const data: InvestorUpdateRequest = {
        full_name: values.full_name.trim(),
        phone: values.phone || null,
        email: values.email || null,
        id_number: values.id_number || null,
        address: values.address || null,
        joined_at: values.joined_at || null,
        note: values.note || null,
        is_active: values.is_active,
      };
      update.mutate(
        { id: editing.id, data },
        {
          onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/investors'] });
            toast.success('Đã cập nhật nhà đầu tư');
            onClose();
          },
          onError,
        },
      );
    }
  });

  return (
    <FormDialog
      open={investor !== null}
      onOpenChange={(open) => !open && onClose()}
      pending={pending}
      title={isNew ? 'Thêm nhà đầu tư' : `Sửa nhà đầu tư ${editing?.code ?? ''}`}
      description="Phần lẻ lưu lượng chuyển khóa sau được tính tự động qua phân hệ Phân bổ lưu lượng."
    >
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Mã nhà đầu tư"
            hint={isNew ? 'Bỏ trống để hệ thống tự động sinh mã NDT-001, NDT-002...' : undefined}
            error={errors.code?.message}
          >
            <Input
              disabled={!isNew}
              placeholder={isNew ? 'Bỏ trống để tự sinh (VD: NDT-001)' : 'NDT-001'}
              {...register('code')}
            />
          </Field>
          <Field label="Họ tên" required error={errors.full_name?.message}>
            <Input {...register('full_name')} />
          </Field>
          <Field label="Điện thoại" error={errors.phone?.message}>
            <Input {...register('phone')} />
          </Field>
          <Field label="Email" error={errors.email?.message}>
            <Input type="email" {...register('email')} />
          </Field>
          <Field label="Số định danh (CCCD)" error={errors.id_number?.message}>
            <Input {...register('id_number')} />
          </Field>
          <Field label="Ngày tham gia" error={errors.joined_at?.message}>
            <Input type="date" {...register('joined_at')} />
          </Field>
          <Field label="Địa chỉ" error={errors.address?.message} className="sm:col-span-2">
            <Input {...register('address')} />
          </Field>
          <Field label="Ghi chú" error={errors.note?.message} className="sm:col-span-2">
            <Input {...register('note')} />
          </Field>
        </div>
        {!isNew && (
          <>
            <p className="text-sm">
              <span className="text-muted-foreground">Phần lẻ chuyển khoá sau: </span>
              <strong>{editing?.carryover_quota ?? 0}</strong>
              <span className="ml-2 text-xs text-muted-foreground">(chỉ xem)</span>
            </p>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" {...register('is_active')} />
              Đang hoạt động
            </label>
          </>
        )}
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
            {pending ? 'Đang lưu...' : isNew ? 'Tạo nhà đầu tư' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
