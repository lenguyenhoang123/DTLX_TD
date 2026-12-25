import { useEffect, useMemo } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { applyServerValidation } from '@/lib/api-validation';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useIfMatchHeader } from '@/lib/if-match';
import {
  useCreateCourse,
  useListCourses,
  useUpdateCourse,
} from '@/api/endpoints/courses/courses';
import { PUBLIC_ADMISSION_CATALOG_KEY } from '@/api/admissions';
import type { Course, CreateCourseRequest, UpdateCourseRequest } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { courseDurationLimit } from '@/configs/legal-limits';
import { formSchema, type FormValues } from '@/components/features/admin/courses/course.schema';
import {
  addDaysToIsoDate,
  previewStandardCourseCode,
  useTrainingClassOptions,
  type TrainingClassOption,
} from '@/components/features/admin/courses/useLicenseClasses';

function formatClassOptionLabel(opt: TrainingClassOption): string {
  const title =
    opt.shortLabel && opt.shortLabel.toUpperCase() !== opt.code.toUpperCase()
      ? `${opt.code} — ${opt.shortLabel}`
      : opt.name && opt.name.toUpperCase() !== opt.code.toUpperCase()
        ? `${opt.code} — ${opt.name}`
        : opt.code;
  const daysSuffix = opt.trainingDays > 0 ? ` (${opt.trainingDays} ngày)` : '';
  const preservedSuffix = opt.preservedOnly ? ' [hạng hiện tại của khoá]' : '';
  return `${title}${daysSuffix}${preservedSuffix}`;
}

export function CourseFormDialog({
  course,
  onClose,
}: {
  course: Course | null | 'new';
  onClose: () => void;
}) {
  const isNew = course === 'new';
  const editing = isNew ? null : course;
  const lockedOfficialCode = editing?.report1_submitted_at ? editing.official_code : undefined;
  const create = useCreateCourse();
  const ifMatch = useIfMatchHeader('courses', editing?.id, editing?.version, onClose);
  const update = useUpdateCourse({ request: { headers: ifMatch.header } });
  const existingCoursesQuery = useListCourses(
    { per_page: 100, sort: 'created_at', order: 'desc' },
    { query: { enabled: isNew } },
  );
  const pending = create.isPending || update.isPending;
  const editingCampusCode =
    editing && typeof editing.campus_code === 'string' ? editing.campus_code : '';

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: editing?.name ?? '',
      license_class: editing?.license_class ?? '',
      campus_code: editingCampusCode,
      official_code: lockedOfficialCode ? '' : editing?.official_code ?? '',
      start_date: editing?.start_date?.slice(0, 10) ?? '',
      end_date: editing?.end_date?.slice(0, 10) ?? '',
      target_students: editing?.target_students ? String(editing.target_students) : '',
      status: editing?.status ?? 'OPEN',
    },
  });

  const watchedCampusCode = watch('campus_code') ?? '';
  const watchedLicenseClass = watch('license_class') ?? '';
  const watchedStartDate = watch('start_date') ?? '';
  const watchedEndDate = watch('end_date') ?? '';

  const preserveCode =
    !isNew &&
    editing?.license_class &&
    watchedCampusCode.trim().toUpperCase() === editingCampusCode.trim().toUpperCase()
      ? editing.license_class
      : undefined;

  const { options, campuses } = useTrainingClassOptions(watchedCampusCode, preserveCode);

  const selectableCampuses = useMemo(
    () =>
      campuses.filter(
        (cp) =>
          cp.is_active ||
          cp.code.trim().toUpperCase() === editingCampusCode.trim().toUpperCase(),
      ),
    [campuses, editingCampusCode],
  );

  // When switching campus, ensure selected license_class belongs to that campus's enabled classes
  useEffect(() => {
    if (!watchedLicenseClass) return;
    if (options.length === 0) return;
    const stillValid = options.some(
      (opt) => opt.code.toUpperCase() === watchedLicenseClass.trim().toUpperCase(),
    );
    if (!stillValid && !editing?.quota_locked) {
      setValue('license_class', options[0]?.code ?? '', { shouldDirty: true });
    }
  }, [watchedCampusCode, watchedLicenseClass, options, editing?.quota_locked, setValue]);

  const selectedOption = useMemo(
    () =>
      options.find(
        (opt) => opt.code.toUpperCase() === watchedLicenseClass.trim().toUpperCase(),
      ) ?? null,
    [options, watchedLicenseClass],
  );

  const existingCodes = useMemo(
    () =>
      (existingCoursesQuery.data?.data ?? [])
        .map((c) => c.code ?? '')
        .filter(Boolean),
    [existingCoursesQuery.data],
  );

  const autoCodePreview = useMemo(
    () =>
      previewStandardCourseCode({
        licenseClass: watchedLicenseClass,
        startDate: watchedStartDate,
        campusCode: watchedCampusCode,
        existingCodes,
      }),
    [watchedLicenseClass, watchedStartDate, watchedCampusCode, existingCodes],
  );

  const suggestedEndDate = useMemo(() => {
    if (!watchedStartDate || !selectedOption || selectedOption.trainingDays <= 0) return '';
    // Số ngày tối đa theo luật tính cả ngày khai giảng.
    const limit = courseDurationLimit(selectedOption.code);
    const days = Math.min(selectedOption.trainingDays, limit ? limit - 1 : Infinity);
    return addDaysToIsoDate(watchedStartDate, days);
  }, [watchedStartDate, selectedOption]);

  const groupedOptions = useMemo(() => {
    if (watchedCampusCode.trim()) {
      return { primary: options, secondary: [] as TrainingClassOption[] };
    }
    return {
      primary: options.filter((o) => o.enabledOnAnyCampus || o.preservedOnly),
      secondary: options.filter((o) => !o.enabledOnAnyCampus && !o.preservedOnly),
    };
  }, [options, watchedCampusCode]);

  const onSubmit = handleSubmit((values) => {
    if (pending) return;
    const onError = (err: unknown) => {
      const mapped = applyServerValidation(err, setError);
      if (!mapped) setError('root', { type: 'server', message: getErrorMessage(err) });
    };
    if (isNew) {
      const data: CreateCourseRequest = {
        name: values.name.trim(),
        license_class: values.license_class.trim(),
        official_code: values.official_code ?? '',
        ...(values.campus_code?.trim() ? { campus_code: values.campus_code.trim() } : {}),
        ...(values.start_date ? { start_date: values.start_date } : {}),
        ...(values.end_date ? { end_date: values.end_date } : {}),
        ...(values.target_students ? { target_students: Number(values.target_students) } : {}),
      };
      create.mutate(
        { data },
        {
          onSuccess: (res) => {
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/courses'] });
            void queryClient.invalidateQueries({ queryKey: PUBLIC_ADMISSION_CATALOG_KEY });
            const assignedCode = res?.data?.code ?? autoCodePreview;
            toast.success(`Đã tạo khoá ${assignedCode}`);
            onClose();
          },
          onError,
        },
      );
    } else if (editing?.id) {
      const data: UpdateCourseRequest = {
        ...(!lockedOfficialCode ? { official_code: values.official_code ?? '' } : {}),
        name: values.name.trim(),
        license_class: values.license_class.trim(),
        campus_code: values.campus_code?.trim() ?? '',
        start_date: values.start_date || null,
        end_date: values.end_date || null,
        ...(values.target_students ? { target_students: Number(values.target_students) } : {}),
        status: values.status,
      };
      update.mutate(
        { id: editing.id, data },
        {
          onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/courses'] });
            void queryClient.invalidateQueries({ queryKey: PUBLIC_ADMISSION_CATALOG_KEY });
            toast.success('Đã cập nhật khoá học');
            onClose();
          },
          onError,
        },
      );
    }
  });

  const classHint = selectedOption
    ? [
        `Cấp GPLX hạng ${selectedOption.gplxClass}`,
        `Đủ ${selectedOption.minAge} tuổi`,
        selectedOption.trainingDays > 0 ? `Chuẩn ${selectedOption.trainingDays} ngày` : '',
        !watchedCampusCode && selectedOption.campusCodes.length > 0
          ? `Đang mở tại: ${selectedOption.campusCodes.join(', ')}`
          : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : watchedCampusCode && options.length === 0
      ? `Cơ sở ${watchedCampusCode} chưa bật hạng đào tạo nào trong Cài đặt → Tuyển sinh & Nơi ghi danh.`
      : 'Danh sách hạng tự động lấy theo danh mục hạng đào tạo của cơ sở đã chọn.';

  return (
    <FormDialog
      open={course !== null}
      onOpenChange={(open) => !open && onClose()}
      pending={pending}
      title={isNew ? 'Thêm khoá học' : `Sửa khoá ${editing?.code ?? ''}`}
      description={
        isNew
          ? 'Mã khoá được hệ thống tự động cấp theo quy chuẩn [Hạng]-[Năm]-K[STT]-[Cơ sở]. Định mức đào tạo sẽ được đóng băng vào khoá tại thời điểm mở khoá.'
          : 'Định mức đào tạo và mã khoá đã được cố định — việc đổi thông tin không ghi đè định mức ban đầu.'
      }
    >
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={isNew ? 'Mã khoá (tự động theo quy chuẩn)' : 'Mã khoá'}
            hint={
              isNew
                ? 'Tự động cấp số thứ tự kế tiếp khi tạo khoá, không cần nhập tay.'
                : 'Mã khoá cố định theo quy chuẩn hệ thống.'
            }
          >
            <div
              aria-readonly="true"
              className="flex h-10 items-center justify-between rounded-md border border-dashed border-primary/40 bg-primary/5 px-3 text-sm font-semibold text-primary"
            >
              <span>{isNew ? autoCodePreview : editing?.code ?? '—'}</span>
              {isNew && (
                <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                  Tự động
                </span>
              )}
            </div>
          </Field>
          <Field label="Tên khoá" required error={errors.name?.message}>
            <Input placeholder="Khoá B số sàn đợt 1 — Cơ sở 1" {...register('name')} />
          </Field>
          <Field
            label="Nơi ghi danh / Cơ sở đào tạo"
            error={errors.campus_code?.message}
            hint="Chọn cơ sở để lọc đúng các hạng xe mở tại cơ sở đó (để trống nếu mở chung toàn trường)"
          >
            <Select {...register('campus_code')}>
              <option value="">Tất cả cơ sở ghi danh</option>
              {selectableCampuses.map((cp) => (
                <option key={cp.code} value={cp.code}>
                  {cp.code} — {cp.short_name} ({cp.name})
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Hạng đào tạo"
            required
            error={errors.license_class?.message}
            hint={classHint}
          >
            {options.length > 0 ? (
              <Select disabled={Boolean(editing?.quota_locked)} {...register('license_class')}>
                <option value="">Chọn hạng đào tạo</option>
                {watchedCampusCode.trim() ? (
                  options.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {formatClassOptionLabel(opt)}
                    </option>
                  ))
                ) : (
                  <>
                    {groupedOptions.primary.length > 0 && (
                      <optgroup label="Hạng đang mở tuyển sinh tại các cơ sở">
                        {groupedOptions.primary.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {formatClassOptionLabel(opt)}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {groupedOptions.secondary.length > 0 && (
                      <optgroup label="Các hạng khác trong danh mục chuẩn">
                        {groupedOptions.secondary.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {formatClassOptionLabel(opt)}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </>
                )}
              </Select>
            ) : (
              <Input
                disabled={Boolean(editing?.quota_locked)}
                placeholder="B"
                {...register('license_class')}
              />
            )}
          </Field>
          <Controller
            name="official_code"
            control={control}
            render={({ field }) => (
              <Field
                label="Mã chính thức"
                error={errors.official_code?.message}
                hint={
                  lockedOfficialCode
                    ? 'Khóa đã nộp Báo cáo 1 nên mã chính thức không thể thay đổi.'
                    : 'Để trống, tự cấp khi cơ sở đã có mã'
                }
              >
                <Input
                  {...field}
                  disabled={!!lockedOfficialCode}
                  placeholder="12345K000001"
                  value={lockedOfficialCode || field.value || ''}
                  onChange={(event) => field.onChange(event.target.value.toUpperCase())}
                />
              </Field>
            )}
          />
          <Field label="Chỉ tiêu học viên" error={errors.target_students?.message}>
            <Input
              type="number"
              min={1}
              disabled={Boolean(editing?.quota_locked)}
              placeholder="120"
              {...register('target_students')}
            />
          </Field>
          <Field label="Ngày khai giảng" error={errors.start_date?.message}>
            <Input type="date" {...register('start_date')} />
          </Field>
          <Field
            label="Ngày bế giảng"
            error={errors.end_date?.message}
            hint={
              suggestedEndDate && !watchedEndDate
                ? 'Để trống thì hệ thống tự tính theo chương trình trong Cài đặt.'
                : undefined
            }
          >
            <div className="space-y-1.5">
              <Input type="date" {...register('end_date')} />
              {suggestedEndDate && watchedEndDate !== suggestedEndDate && (
                <button
                  type="button"
                  onClick={() =>
                    setValue('end_date', suggestedEndDate, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  className="text-xs font-medium text-primary hover:text-primary/80 hover:underline"
                >
                  Điền nhanh theo chuẩn hạng ({fmtDate(suggestedEndDate)})
                </button>
              )}
            </div>
          </Field>
          {!isNew && (
            <Field label="Trạng thái khoá" error={errors.status?.message}>
              <Select {...register('status')}>
                <option value="OPEN">Đang mở</option>
                <option value="CLOSED">Đã đóng</option>
              </Select>
            </Field>
          )}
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
            {pending ? 'Đang lưu...' : isNew ? 'Tạo khoá' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
