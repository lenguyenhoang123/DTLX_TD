import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { StudentInlineDossierSection } from './StudentInlineDossierSection';
import { useRef, useState } from 'react';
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
import { useIfMatchHeader } from '@/lib/if-match';
import { useCreateStudent, useUpdateStudent } from '@/api/endpoints/students/students';
import type { CreateStudentRequest, Student, UpdateStudentRequest } from '@/api/models';
import { studentSchema, type StudentFormValues } from '@/components/features/admin/students/student.schema';
import { GENDER_LABELS, ID_DOCUMENT_TYPE_LABELS } from '@/lib/student-profile-labels';

export function StudentFormDialog({
  student,
  preset,
  onClose,
}: {
  student: Student | null | 'new';
  preset?: Partial<StudentFormValues>;
  onClose: () => void;
}) {
  const isNew = student === 'new';
  const editing = isNew ? null : student;
  const create = useCreateStudent();
  const ifMatch = useIfMatchHeader('students', editing?.id, editing?.version, onClose);
  const update = useUpdateStudent({ request: { headers: ifMatch.header } });
  const pending = create.isPending || update.isPending;
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, dirtyFields },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      code: editing?.code ?? preset?.code ?? '',
      official_code: editing?.official_code ?? '',
      full_name: editing?.full_name ?? preset?.full_name ?? '',
      cccd_number: isNew ? (preset?.cccd_number ?? '') : '',
      gender: editing?.gender === 'Nam' || editing?.gender === 'Nữ' || editing?.gender === 'Khác' ? editing.gender : '',
      id_document_type: editing?.id_document_type ?? 'CCCD',
      cccd_issued_at: editing?.cccd_issued_at ?? '',
      cccd_issued_place: editing?.cccd_issued_place ?? '',
      email: editing?.email ?? '',
      data_consent: !!editing?.data_consent_at,
      birth_year: editing?.birth_year
        ? String(editing.birth_year)
        : (preset?.birth_year ?? ''),
      phone: isNew ? (preset?.phone ?? '') : '',
      address: editing?.address ?? preset?.address ?? '',
    },
  });
  const idDocumentType = watch('id_document_type');
  const [addressChanged, setAddressChanged] = useState(!!editing?.cccd_address_changed);
  // Prefill from QR once mounted
  const applied = useRef(false);
  if (isNew && preset && !applied.current) {
    applied.current = true;
    for (const k of Object.keys(preset) as Array<keyof StudentFormValues>) {
      const v = preset[k];
      if (v) setValue(k, v);
    }
  }

  const onSubmit = handleSubmit((values) => {
    if (pending) return;
    if (values.full_name.trim().length > 50 && (isNew || values.full_name.trim() !== editing?.full_name)) {
      setError('full_name', { type: 'validate', message: 'Tối đa 50 ký tự' });
      return;
    }
    const onError = (err: unknown) => {
      const apiErr = toApiError(err);
      if (apiErr.code === 'CONFLICT') {
        const existingId = (apiErr.details as Record<string, unknown> | undefined)
          ?.existing_student_id;
        if (/mã chính thức/i.test(apiErr.message ?? '')) {
          setError('official_code', { type: 'server', message: apiErr.message });
          return;
        }
        setError('cccd_number', {
          type: 'server',
          message: existingId
            ? `CCCD hoặc mã đã tồn tại (hồ sơ ${String(existingId).slice(0, 8)}…) — mở hồ sơ hiện có thay vì tạo trùng.`
            : 'Mã học viên hoặc giấy tờ đã tồn tại.',
        });
        return;
      }
      const mapped = applyServerValidation(err, setError);
      if (!mapped) setError('root', { type: 'server', message: getErrorMessage(err) });
    };
    if (isNew) {
      const data: CreateStudentRequest = {
        code: values.code.trim(),
        ...(values.official_code.trim() ? { official_code: values.official_code.trim() } : {}),
        full_name: values.full_name.trim(),
        ...(values.cccd_number ? { cccd_number: values.cccd_number.trim() } : {}),
        ...(values.gender ? { gender: values.gender } : {}),
        id_document_type: values.id_document_type,
        ...(values.cccd_issued_at ? { cccd_issued_at: values.cccd_issued_at } : {}),
        ...(values.cccd_issued_place.trim() ? { cccd_issued_place: values.cccd_issued_place.trim() } : {}),
        ...(values.email.trim() ? { email: values.email.trim() } : {}),
        ...(values.data_consent ? { data_consent: true } : {}),
        ...(values.birth_year ? { birth_year: Number(values.birth_year) } : {}),
        ...(values.phone ? { phone: values.phone } : {}),
        ...(values.address ? { address: values.address } : {}),
      };
      create.mutate(
        { data },
        {
          onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/students'] });
            toast.success(`Đã tiếp nhận hồ sơ ${values.full_name}`);
            onClose();
          },
          onError,
        },
      );
    } else if (editing?.id) {
      const data: UpdateStudentRequest = {
        ...(values.full_name.trim() !== editing.full_name && { full_name: values.full_name.trim() }),
        ...(values.official_code.trim() !== (editing.official_code ?? '') && { official_code: values.official_code.trim() }),
        // Ô che số luôn mở ra trống: để trống nghĩa là giữ số đã lưu.
        ...(values.cccd_number.trim() && { cccd_number: values.cccd_number.trim() }),
        ...(values.gender !== (editing.gender ?? '') && { gender: values.gender || '' }),
        ...(dirtyFields.id_document_type && { id_document_type: values.id_document_type }),
        ...(values.cccd_issued_at !== (editing.cccd_issued_at ?? '') && { cccd_issued_at: values.cccd_issued_at || '' }),
        ...(values.cccd_issued_place !== (editing.cccd_issued_place ?? '') && { cccd_issued_place: values.cccd_issued_place.trim() }),
        ...(values.email !== (editing.email ?? '') && { email: values.email.trim() }),
        ...(values.data_consent !== !!editing.data_consent_at && { data_consent: values.data_consent }),
        ...(values.birth_year !== String(editing.birth_year ?? '') && values.birth_year ? { birth_year: Number(values.birth_year) } : {}),
        ...(values.phone.trim() && { phone: values.phone.trim() }),
        ...(values.address !== (editing.address ?? '') && { address: values.address }),
        ...(addressChanged !== !!editing.cccd_address_changed ? { cccd_address_changed: addressChanged } : {}),
      };
      update.mutate(
        { id: editing.id, data },
        {
          onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/students'] });
            void queryClient.invalidateQueries({ queryKey: [`/api/v1/students/${editing.id}`] });
            toast.success('Đã cập nhật hồ sơ');
            onClose();
          },
          onError,
        },
      );
    }
  });

  return (
    <FormDialog
      open={student !== null}
      onOpenChange={(open) => !open && onClose()}
      pending={pending}
      title={isNew ? 'Tạo hồ sơ học viên riêng' : `Sửa hồ sơ ${editing?.code ?? ''}`}
      className={!isNew ? 'max-w-4xl' : undefined}
    >
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mã học viên" error={errors.code?.message}>
            <Input disabled={!isNew} placeholder="Để trống — tự sinh HV-<năm>-<STT>" {...register('code')} />
          </Field>
          <Field label="Mã chính thức" error={errors.official_code?.message} hint="Để trống, tự cấp khi ghi danh">
            <Input {...register('official_code')} />
          </Field>
          <Field label="Họ tên" required error={errors.full_name?.message}>
            <Input {...register('full_name')} />
          </Field>
          <Field
            label={idDocumentType === 'PASSPORT' ? 'Số hộ chiếu' : 'Số căn cước công dân'}
            error={errors.cccd_number?.message}
            hint={idDocumentType === 'PASSPORT' ? 'Gồm 6–20 chữ hoặc số.' : 'Gồm đúng 12 chữ số.'}
          >
            <Input type="password" inputMode={idDocumentType === 'PASSPORT' ? 'text' : 'numeric'} autoComplete="off" placeholder={editing?.cccd_number ? maskStudentIdentity(editing.cccd_number) : undefined} {...register('cccd_number')} />
          </Field>
          <Field label="Giới tính" error={errors.gender?.message}>
            <Select {...register('gender')}><option value="">—</option>{Object.entries(GENDER_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
          </Field>
          <Field label="Loại giấy tờ" error={errors.id_document_type?.message}>
            <Select {...register('id_document_type')}>{Object.entries(ID_DOCUMENT_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
          </Field>
          <Field label="Ngày cấp" error={errors.cccd_issued_at?.message}><Input type="date" {...register('cccd_issued_at')} /></Field>
          <Field label="Nơi cấp" error={errors.cccd_issued_place?.message}><Input {...register('cccd_issued_place')} /></Field>
          <Field label="Email" error={errors.email?.message}><Input type="email" {...register('email')} /></Field>
          <Field label="Năm sinh" error={errors.birth_year?.message}>
            <Input type="number" min={1900} {...register('birth_year')} />
          </Field>
          <Field label="Điện thoại" error={errors.phone?.message}>
            <Input type="password" inputMode="tel" autoComplete="off" placeholder={editing?.phone ? maskStudentIdentity(editing.phone) : undefined} {...register('phone')} />
          </Field>
          <Field label="Địa chỉ" error={errors.address?.message}>
            <Input {...register('address')} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('data_consent')} />Học viên đồng ý cho xử lý dữ liệu cá nhân</label>
        {!isNew && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={addressChanged} onChange={(event) => setAddressChanged(event.target.checked)} />
            Thông tin căn cước khác hiện tại (sáp nhập)
          </label>
        )}
        {isNew && (
          <p className="rounded-md border border-primary/25 bg-primary/5 p-2.5 text-xs text-muted-foreground">
            Mẹo: Nút <b>Tạo hồ sơ riêng</b> chỉ lưu thông tin cá nhân cơ bản. Nếu muốn quét QR CCCD, chọn
            khóa học, gán giáo viên và đánh dấu giấy tờ ngay trong một bước, hãy dùng nút{' '}
            <b>Tiếp nhận hồ sơ</b>. Sau khi ghi danh khóa học, bạn có thể tải lên Ảnh chân dung,
            bản chụp CCCD và giấy khám sức khỏe.
          </p>
        )}
        {errors.root?.message && (
          <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm text-destructive">
            {errors.root.message}
          </p>
        )}
        <div className="ops-dialog-actions">
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Đóng
          </Button>
          <Button type="submit" loading={pending}>
            {pending ? 'Đang lưu...' : isNew ? 'Tạo hồ sơ' : 'Lưu thông tin cá nhân'}
          </Button>
        </div>
      </form>
      {!isNew && editing?.id && (
        <div className="ops-dialog-form mt-2 border-t pt-4">
          <StudentInlineDossierSection studentId={editing.id} />
        </div>
      )}
    </FormDialog>
  );
}

// ---------- Intake dialog: QR CCCD → student + enrollment ----------
